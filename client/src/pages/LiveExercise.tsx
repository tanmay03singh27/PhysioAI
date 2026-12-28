import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExerciseEngine, type EngineFrameResult } from '../exercises/exerciseEngine'
import { getExerciseById } from '../exercises/library'
import { exerciseForSide } from '../exercises/poseUtils'
import { useAuth } from '../context/authContextValue'
import { useCamera, type CameraError } from '../hooks/useCamera'
import { useElementSize } from '../hooks/useElementSize'
import { usePoseDetection } from '../hooks/usePoseDetection'
import { useSessionSave } from '../hooks/useSessionSave'
import { useSpeech } from '../hooks/useSpeech'
import SkeletonOverlay from '../components/SkeletonOverlay'
import FeedbackToast from '../components/FeedbackToast'
import SessionSummary from '../components/SessionSummary'
import SideChoice from '../components/SideChoice'
import { toSavedReps, type SaveSessionPayload } from '../services/sessions'
import { POSE_LANDMARKS } from '../types/pose'
import type { BodySide, ExerciseDefinition, MovementPhase, RepEvent, SessionFeedback } from '../types/exercise'
import { formatDuration, SessionClock } from '../utils/sessionClock'
import NotFound from './NotFound'

type SessionState = 'setup' | 'running' | 'paused' | 'resting' | 'finished'

const FEEDBACK_VISIBLE_MS = 4000

const CAMERA_ERRORS: Record<NonNullable<CameraError>, string> = {
  'permission-denied': 'Camera permission is required to start the exercise. Please allow camera access and try again.',
  'not-found': 'No camera was found on this device.',
  unavailable: 'Your camera is currently unavailable. Close other apps using it and try again.',
}

const PHASE_LABELS: Record<MovementPhase, string> = {
  idle: 'Move to the start position',
  start: 'Ready',
  moving: 'Keep going',
  end: 'Return to the start',
  rest: 'Rest',
}

const averageScore = (reps: readonly RepEvent[]) =>
  reps.length ? Math.round(reps.reduce((sum, rep) => sum + rep.formScore, 0) / reps.length) : null

export default function LiveExercise() {
  const { id } = useParams()
  const exercise = id ? getExerciseById(id) : undefined
  return exercise ? <LiveSession key={exercise.id} exercise={exercise} /> : <NotFound />
}

function LiveSession({ exercise }: { exercise: ExerciseDefinition }) {
  const { user } = useAuth()
  const {
    videoRef, attachVideo, ready: cameraReady, error: cameraError, cameras, cameraId,
    start: startCamera, selectCamera, stop: stopCamera,
  } = useCamera()
  const { detect, modelReady, loadError, multiplePeople } = usePoseDetection()
  const { enabled: voiceEnabled, setEnabled: setVoiceEnabled, speak } = useSpeech()
  const { ref: containerRef, size: containerSize } = useElementSize<HTMLDivElement>()
  const { status: saveStatus, error: saveError, save } = useSessionSave(user?.id ?? 'anonymous')

  const [side, setSide] = useState<BodySide>('left')
  const [state, setState] = useState<SessionState>('setup')
  const [frame, setFrame] = useState<EngineFrameResult | null>(null)
  const [feedback, setFeedback] = useState<SessionFeedback | null>(null)
  const [reps, setReps] = useState<RepEvent[]>([])
  const [setNumber, setSetNumber] = useState(1)
  const [elapsed, setElapsed] = useState(0)
  const [restLeft, setRestLeft] = useState(0)
  const [videoSize, setVideoSize] = useState({ width: 1280, height: 720 })
  const [completed, setCompleted] = useState<SaveSessionPayload | null>(null)

  const engineRef = useRef<ExerciseEngine | null>(null)
  const clockRef = useRef(new SessionClock())
  const trackedAngles = useMemo(() => exerciseForSide(exercise, side).angles, [exercise, side])

  const begin = async () => {
    if (!(await startCamera())) return
    engineRef.current = new ExerciseEngine(exercise, side)
    clockRef.current.start(performance.now())
    setState('running')
  }

  const finish = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    engineRef.current = null // makes a second call a no-op

    const now = performance.now()
    clockRef.current.pause(now)
    const durationSeconds = Math.floor(clockRef.current.elapsedMs(now) / 1000)
    setElapsed(durationSeconds)
    stopCamera()
    setState('finished')

    // Read the reps from the engine, not from React state, which may be one frame behind.
    if (engine.allReps.length === 0) return
    const session: SaveSessionPayload = {
      id: crypto.randomUUID(),
      exerciseId: exercise.id,
      side: exercise.sideChoice === 'none' ? null : side,
      targetReps: exercise.targetReps,
      targetSets: exercise.targetSets,
      reps: toSavedReps(engine.allReps),
      durationSeconds,
      completedAt: new Date().toISOString(),
    }
    setCompleted(session)
    void save(session)
  }, [exercise, save, side, stopCamera])

  const startNextSet = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.startNextSet()
    setSetNumber(engine.currentSet)
    setFrame(null)
    setFeedback(null)
    setState('running')
    speak(`Set ${engine.currentSet}`)
  }, [speak])

  // The tracking loop: one pass per new video frame while the session is running.
  useEffect(() => {
    if (state !== 'running' || !cameraReady || !modelReady) return
    let frameId = 0
    let lastVideoTime = -1

    const tick = () => {
      frameId = requestAnimationFrame(tick)
      const video = videoRef.current
      const engine = engineRef.current
      if (!video || !engine) return

      const now = performance.now()
      setElapsed(Math.floor(clockRef.current.elapsedMs(now) / 1000))
      // Screens refresh faster than cameras. Analysing the same picture twice
      // would make the user look frozen every other frame.
      if (!video.videoWidth || video.currentTime === lastVideoTime) return
      lastVideoTime = video.currentTime

      const result = engine.processFrame(detect(video, now), now, video.videoWidth / video.videoHeight)
      setFrame(result)
      if (result.repJustCompleted) setReps([...engine.allReps])
      if (result.feedback) {
        setFeedback(result.feedback)
        speak(result.feedback.message)
      }
      if (result.reps >= exercise.targetReps) {
        cancelAnimationFrame(frameId)
        if (engine.currentSet < exercise.targetSets) {
          setRestLeft(exercise.restSeconds)
          setState('resting')
          speak(`Set ${engine.currentSet} complete. Rest.`)
        } else {
          finish()
        }
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [state, cameraReady, modelReady, videoRef, detect, exercise, finish, speak])

  // Rest between sets, then carry on automatically.
  useEffect(() => {
    if (state !== 'resting') return
    const endsAt = performance.now() + exercise.restSeconds * 1000
    const timer = setInterval(() => {
      const now = performance.now()
      setElapsed(Math.floor(clockRef.current.elapsedMs(now) / 1000))
      if (now < endsAt) {
        setRestLeft(Math.ceil((endsAt - now) / 1000))
      } else {
        // Stop here, not in the cleanup: a second tick before React re-renders would skip a set.
        clearInterval(timer)
        startNextSet()
      }
    }, 250)
    return () => clearInterval(timer)
  }, [state, exercise, startNextSet])

  const togglePause = () => {
    const now = performance.now()
    if (state === 'running') {
      clockRef.current.pause(now)
      engineRef.current?.interrupt()
      setState('paused')
    } else {
      clockRef.current.resume(now)
      setState('running')
    }
  }

  const changeCamera = async (deviceId: string) => {
    // The new camera sees the user from another angle, so a half-finished rep cannot continue.
    if (await selectCamera(deviceId)) engineRef.current?.interrupt()
  }

  if (state === 'setup') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center sm:px-6">
        <h1 className="text-2xl font-extrabold text-ink-900">{exercise.name}</h1>
        <p className="mt-2 text-ink-500">{exercise.cameraPositioning}</p>
        <SideChoice exercise={exercise} value={side} onChange={setSide} />
        {(loadError || cameraError) && (
          <p role="alert" className="mt-4 text-sm text-red-600">{loadError ?? CAMERA_ERRORS[cameraError!]}</p>
        )}
        <button type="button" onClick={begin} disabled={!modelReady} className="btn-primary mt-6 px-6 py-3 text-base">
          {modelReady ? 'Turn on camera & begin' : loadError ? 'Pose model unavailable' : 'Loading AI model…'}
        </button>
        {!modelReady && !loadError && <p className="mt-3 text-sm text-ink-500">The first download can take a minute on a slow connection.</p>}
        <p className="mt-4 text-xs text-ink-500">Stop immediately if you feel pain. Video stays on this device.</p>
      </div>
    )
  }

  if (state === 'finished') {
    return (
      <div className="px-4 py-12 sm:px-6">
        <SessionSummary
          reps={completed?.reps.length ?? 0}
          sets={setNumber}
          averageFormScore={averageScore(reps)}
          durationSeconds={elapsed}
          status={saveStatus}
          error={saveError}
          onRetry={() => completed && void save(completed)}
        />
      </div>
    )
  }

  const aspectRatio = videoSize.width / videoSize.height
  const tracking = frame?.tracking ?? 'lost'
  const showFeedback = feedback && performance.now() - feedback.timestampMs < FEEDBACK_VISIBLE_MS
  const repsThisSet = state === 'resting' ? exercise.targetReps : frame?.reps ?? 0
  const angleLabels = trackedAngles.flatMap((definition) => {
    const value = frame?.angles[definition.id]
    const joint = definition.kind === 'joint' ? frame?.stabilizedLandmarks?.[POSE_LANDMARKS[definition.points[1]]] : undefined
    return joint && value !== undefined ? [{ x: joint.x, y: joint.y, label: `${Math.round(value)}°` }] : []
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div
          ref={containerRef}
          // Follows the camera's own shape, so portrait phone video is not cropped, and fits the screen height.
          style={{ aspectRatio, width: `min(100%, calc(70vh * ${aspectRatio}))` }}
          className="relative mx-auto self-start overflow-hidden rounded-xl2 bg-ink-900"
        >
          <video
            ref={attachVideo}
            onLoadedMetadata={(event) => {
              const { videoWidth, videoHeight } = event.currentTarget
              if (videoWidth && videoHeight) setVideoSize({ width: videoWidth, height: videoHeight })
            }}
            className="h-full w-full -scale-x-100 object-cover"
            autoPlay
            playsInline
            muted
          />
          <SkeletonOverlay
            width={containerSize.width}
            height={containerSize.height}
            landmarks={frame?.stabilizedLandmarks ?? null}
            goodForm={Boolean(frame?.poseUsable) && frame?.analyses.length === 0}
            sourceWidth={videoSize.width}
            sourceHeight={videoSize.height}
            angleLabels={angleLabels}
          />
          {state === 'running' && (
            <div role="status" className="absolute inset-x-2 top-2 flex flex-col items-center gap-2 text-center text-sm text-white">
              {frame && !frame.poseUsable && (
                <span className={`rounded-full px-4 py-2 ${tracking === 'lost' ? 'bg-red-700/90' : 'bg-amber-700/90'}`}>{frame.trackingMessage}</span>
              )}
              {multiplePeople && (
                <span className="rounded-full bg-amber-700/90 px-4 py-2">Multiple people detected — please exercise alone in view of the camera.</span>
              )}
            </div>
          )}
          {state === 'resting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-900/80 p-4 text-center text-white">
              <p className="text-lg font-semibold">Set {setNumber} of {exercise.targetSets} complete. Rest.</p>
              <p role="timer" className="text-6xl font-extrabold">{restLeft}</p>
              <button type="button" onClick={startNextSet} className="btn-primary">Start set {setNumber + 1} now</button>
            </div>
          )}
          {state === 'paused' && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink-900/70 text-2xl font-bold text-white">Paused</div>
          )}
          <div className="absolute bottom-4 left-4 right-4" role="status">
            <FeedbackToast message={showFeedback ? feedback.message : null} tone={feedback?.tone ?? 'neutral'} />
          </div>
        </div>

        <div className="card flex flex-col">
          <h1 className="text-xl font-bold text-ink-900">{exercise.name}</h1>
          <p className="text-sm text-ink-500">
            Set {setNumber} of {exercise.targetSets}
            {exercise.sideChoice === 'limb' && ` · ${side} side`}
            {state === 'running' && ` · ${PHASE_LABELS[frame?.phase ?? 'idle']}`}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-brand-50 p-4 text-center">
              <p className="text-3xl font-extrabold text-brand-700">{repsThisSet} / {exercise.targetReps}</p>
              <p className="text-xs text-brand-700">Reps this set</p>
            </div>
            <div className="rounded-xl bg-ink-900/5 p-4 text-center">
              <p className="text-3xl font-extrabold text-ink-900">{averageScore(reps) ?? '—'}</p>
              <p className="text-xs text-ink-500">Average form score</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-ink-500"><span>Range of this rep</span><span>{frame?.progress ?? 0}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-900/10">
              <div className="h-full bg-brand-500" style={{ width: `${frame?.progress ?? 0}%` }} />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-ink-500">
            <span>⏱ {formatDuration(elapsed)}</span>
            <label className="flex items-center gap-2">
              Voice
              <input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />
            </label>
          </div>

          {cameras.length > 1 && (
            <label className="mt-4 block text-sm text-ink-500">
              Camera
              <select
                value={cameraId ?? ''}
                onChange={(e) => void changeCamera(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink-900/10 bg-white px-3 py-2 text-ink-900"
              >
                {cameras.map((camera) => <option key={camera.deviceId} value={camera.deviceId}>{camera.label}</option>)}
              </select>
            </label>
          )}
          {cameraError && <p role="alert" className="mt-2 text-sm text-red-600">{CAMERA_ERRORS[cameraError]}</p>}

          {import.meta.env.DEV && frame && <Diagnostics frame={frame} definitions={trackedAngles} />}

          <div className="mt-4 max-h-40 flex-1 overflow-y-auto rounded-lg bg-ink-900/5 p-3 text-xs text-ink-700">
            {reps.length === 0 && <p className="text-ink-500">Rep-by-rep results will appear here.</p>}
            {[...reps].reverse().map((rep) => (
              <div key={`${rep.setNumber}-${rep.repNumber}`} className="flex justify-between border-b border-ink-900/5 py-1 last:border-0">
                <span>Set {rep.setNumber}, rep {rep.repNumber}</span>
                <span className="font-medium">{rep.formScore}%</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            {state !== 'resting' && (
              <button type="button" onClick={togglePause} className="btn-secondary flex-1">{state === 'running' ? 'Pause' : 'Resume'}</button>
            )}
            <button type="button" onClick={finish} className="btn-primary flex-1">End</button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Development only. */
function Diagnostics({ frame, definitions }: { frame: EngineFrameResult; definitions: ExerciseDefinition['angles'] }) {
  const rows: [string, string][] = [
    ...definitions.map((d): [string, string] => [d.label, frame.angles[d.id]?.toFixed(d.kind === 'distanceRatio' ? 2 : 0) ?? '—']),
    ['Tracking confidence', `${Math.round(frame.confidence * 100)}%`],
    ['Prototype quality metric', String(frame.analysis?.quality.score ?? '—')],
    ['Current issue', frame.analyses[0]?.issue ?? 'none'],
    ['Engine time', `${frame.inferenceMs.toFixed(1)} ms`],
  ]
  return (
    <dl className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-ink-900/10 bg-ink-900/5 p-3 text-xs text-ink-700">
      {rows.map(([label, value]) => (
        <div key={label} className="contents"><dt>{label}</dt><dd className="text-right">{value}</dd></div>
      ))}
    </dl>
  )
}
