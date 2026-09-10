import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { getExerciseById } from '../exercises'
import { ExerciseEngine } from '../exercises'
import { useCamera } from '../hooks/useCamera'
import { usePoseDetection } from '../hooks/usePoseDetection'
import { useSpeech } from '../hooks/useSpeech'
import SkeletonOverlay from '../components/SkeletonOverlay'
import FeedbackToast from '../components/FeedbackToast'
import { saveSession } from '../services/auth'
import type { PoseLandmarks } from '../types/pose'
import { POSE_LANDMARKS } from '../types/pose'
import type { RepEvent, SessionFeedback } from '../types/exercise'
import type { ExerciseAnalysisFrame } from '../types/exerciseAnalysis'

type SessionState = 'setup' | 'running' | 'paused' | 'finished'

export default function LiveExercise() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exercise = id ? getExerciseById(id) : undefined

  const { videoRef, attachVideo, ready: cameraReady, error: cameraError, start: startCamera, stop: stopCamera } = useCamera()
  const { detect, modelReady, loadError, multiplePeople } = usePoseDetection()
  const { enabled: voiceEnabled, setEnabled: setVoiceEnabled, speak } = useSpeech()

  const engineRef = useRef<ExerciseEngine | null>(null)
  const rafRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)

  const [state, setState] = useState<SessionState>('setup')
  const [reps, setReps] = useState(0)
  const [phase, setPhase] = useState('idle')
  const [feedback, setFeedback] = useState<SessionFeedback | null>(null)
  const [repHistory, setRepHistory] = useState<RepEvent[]>([])
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0)
  const [poseUsable, setPoseUsable] = useState(false)
  const [containerSize, setContainerSize] = useState({ width: 640, height: 480 })
  const [landmarks, setLandmarks] = useState<PoseLandmarks | null>(null)
  const [savingSession, setSavingSession] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [tracking, setTracking] = useState<'stable' | 'adjust' | 'lost'>('lost')
  const [trackingMessage, setTrackingMessage] = useState('Waiting for camera tracking')
  const [confidence, setConfidence] = useState(0)
  const [angles, setAngles] = useState<Record<string, number>>({})
  const [inferenceMs, setInferenceMs] = useState(0)
  const [analysisFrame, setAnalysisFrame] = useState<ExerciseAnalysisFrame | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const finishingRef = useRef(false)

  useEffect(() => {
    if (exercise) engineRef.current = new ExerciseEngine(exercise)
  }, [exercise])

  useEffect(() => {
    const resize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({ width: rect.width, height: rect.height })
      }
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const currentFormScore = repHistory.length
    ? Math.round(repHistory.reduce((s, r) => s + r.formScore, 0) / repHistory.length)
    : 100

  const loop = useCallback(() => {
    const video = videoRef.current
    const engine = engineRef.current
    if (!video || !engine) return
    const now = performance.now()
    const lm = detect(video, now)
    const result = engine.processFrame(lm, now)
    setLandmarks(result.stabilizedLandmarks)
    setPoseUsable(result.poseUsable)
    setTracking(result.tracking)
    setTrackingMessage(result.trackingMessage)
    setConfidence(result.confidence)
    setAngles(result.angles)
    setInferenceMs(result.inferenceMs)
    setAnalysisFrame(result.analysis)
    setPhase(result.phase)
    setReps(result.reps)
    if (result.repJustCompleted) {
      setRepHistory((prev) => [...prev, result.repJustCompleted as RepEvent])
    }
    if (result.feedback) {
      setFeedback(result.feedback)
      speak(result.feedback.message)
    }
    const elapsedSeconds = Math.floor((now - startTimeRef.current) / 1000)
    elapsedRef.current = elapsedSeconds
    setElapsed(elapsedSeconds)

    if (exercise && result.reps >= exercise.targetReps) {
      finishSession()
      return
    }

    rafRef.current = requestAnimationFrame(loop)
  }, [detect, exercise, speak])

  const startSession = async () => {
    const started = await startCamera()
    if (!started) return
    startTimeRef.current = performance.now()
    setState('running')
  }

  useEffect(() => {
    if (state === 'running' && cameraReady && modelReady) {
      rafRef.current = requestAnimationFrame(loop)
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [state, cameraReady, modelReady, loop])

  const togglePause = () => {
    setState((s) => {
      if (s === 'running') {
        if (rafRef.current) cancelAnimationFrame(rafRef.current)
        return 'paused'
      }
      return 'running'
    })
  }

  const angleLabels = exercise?.angles.flatMap((definition) => {
    const landmark = landmarks?.[POSE_LANDMARKS[definition.points[1]]]
    const value = angles[definition.id]
    return landmark && value !== undefined
      ? [{ x: landmark.x, y: landmark.y, label: `${definition.label}: ${Math.round(value)}°` }]
      : []
  }) ?? []

  const finishSession = async () => {
    if (finishingRef.current) return
    finishingRef.current = true
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setState('finished')
    stopCamera()
    if (exercise) {
      // The engine is the authoritative source of completed reps. Reading it
      // here avoids losing the most recent rep to React's asynchronous state
      // update when End is pressed immediately after a completion.
      const completedReps = engineRef.current?.allReps ?? repHistory
      const averageFormScore = completedReps.length
        ? Math.round(completedReps.reduce((sum, rep) => sum + rep.formScore, 0) / completedReps.length)
        : 0
      const bestFormScore = completedReps.length
        ? Math.max(...completedReps.map((rep) => rep.formScore))
        : 0
      setSavingSession(true)
      setSaveError(null)
      try {
        await saveSession({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          reps: completedReps,
          targetReps: exercise.targetReps,
          averageFormScore,
          bestFormScore,
          durationSeconds: elapsedRef.current,
          completedAt: new Date().toISOString(),
        })
        // Dashboard instances already mounted elsewhere can refresh without
        // relying on stale in-memory state; route navigation also fetches anew.
        window.dispatchEvent(new Event('physio-session-saved'))
      } catch (error) {
        console.error('Failed to save session', error)
        setSaveError('Your session could not be saved. Please check your connection and try again.')
      } finally {
        setSavingSession(false)
        finishingRef.current = false
      }
    }
  }

  if (!exercise) return <Navigate to="/exercises" replace />

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {state === 'setup' && (
        <div className="mx-auto max-w-xl text-center">
          <h1 className="text-2xl font-extrabold text-ink-900">{exercise.name}</h1>
          <p className="mt-2 text-ink-500">{exercise.cameraPositioning}</p>
          {loadError && <p className="mt-4 text-sm text-red-600">{loadError}</p>}
          {cameraError === 'permission-denied' && (
            <p className="mt-4 text-sm text-red-600">Camera permission is required to start the exercise. Please allow camera access and try again.</p>
          )}
          {cameraError === 'not-found' && (
            <p className="mt-4 text-sm text-red-600">No camera was found on this device.</p>
          )}
          {cameraError === 'unavailable' && (
            <p className="mt-4 text-sm text-red-600">Your camera is currently unavailable. Close other apps using it and try again.</p>
          )}
          <button onClick={startSession} disabled={!modelReady} className="btn-primary mt-6 px-6 py-3 text-base">
            {modelReady ? 'Turn on camera & begin' : 'Loading AI model…'}
          </button>
        </div>
      )}

      {(state === 'running' || state === 'paused') && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div ref={containerRef} className="relative aspect-video overflow-hidden rounded-xl2 bg-ink-900">
            <video ref={attachVideo} className="h-full w-full -scale-x-100 object-cover" autoPlay playsInline muted />
            <SkeletonOverlay
              width={containerSize.width}
              height={containerSize.height}
              landmarks={landmarks}
              goodForm={poseUsable}
              sourceWidth={videoRef.current?.videoWidth}
              sourceHeight={videoRef.current?.videoHeight}
              angleLabels={import.meta.env.DEV ? angleLabels : []}
            />
            {!poseUsable && (
              <div className={`absolute inset-x-0 top-4 mx-auto w-fit rounded-full px-4 py-2 text-sm text-white ${tracking === 'lost' ? 'bg-red-700/90' : 'bg-amber-600/90'}`}>
                {trackingMessage}
              </div>
            )}
            {multiplePeople && (
              <div className="absolute inset-x-0 top-14 mx-auto w-fit rounded-full bg-amber-600/90 px-4 py-2 text-sm text-white">
                Multiple people detected — please exercise alone in view of the camera.
              </div>
            )}
            <div className="absolute bottom-4 left-4">
              <FeedbackToast message={feedback?.message ?? null} tone={feedback?.tone ?? 'neutral'} />
            </div>
            <div className="absolute right-4 top-4 rounded-lg bg-black/70 px-3 py-2 text-xs text-white">
              <span className={tracking === 'stable' ? 'text-emerald-300' : tracking === 'adjust' ? 'text-amber-300' : 'text-red-300'}>
                {tracking === 'stable' ? '● Tracking' : tracking === 'adjust' ? '● Adjust position' : '● Tracking lost'}
              </span>
            </div>
          </div>

          <div className="card flex flex-col">
            <h2 className="text-xl font-bold text-ink-900">{exercise.name}</h2>
            <p className="text-xs text-ink-500">Phase: <span className="font-semibold uppercase tracking-wide">{analysisFrame?.phase ?? phase}</span></p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-brand-50 p-4 text-center">
                <p className="text-3xl font-extrabold text-brand-700">REP {String(reps).padStart(2, '0')}</p>
                <p className="text-xs text-brand-700">Reps</p>
              </div>
              <div className="rounded-xl bg-ink-900/5 p-4 text-center">
                <p className="text-3xl font-extrabold text-ink-900">{analysisFrame?.quality.score ?? currentFormScore}</p>
                <p className="text-xs text-ink-500">Movement quality — prototype metric</p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-ink-900/10 p-3 text-sm">
              <p className="font-semibold text-ink-900">Measurements</p>
              <div className="mt-2 grid grid-cols-2 gap-y-1 text-ink-500">
                <span>Left knee</span><span className="text-right text-ink-900">{analysisFrame?.features.symmetry.leftKneeAngle ? `${Math.round(analysisFrame.features.symmetry.leftKneeAngle)}°` : '—'}</span>
                <span>Right knee</span><span className="text-right text-ink-900">{analysisFrame?.features.symmetry.rightKneeAngle ? `${Math.round(analysisFrame.features.symmetry.rightKneeAngle)}°` : '—'}</span>
                <span>Trunk</span><span className="text-right text-ink-900">{analysisFrame?.features.orientations.trunk ? `${Math.round(analysisFrame.features.orientations.trunk)}°` : '—'}</span>
                <span>Rep progress</span><span className="text-right text-ink-900">{analysisFrame?.repProgress ?? 0}%</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-500">
              <span>Tracking {analysisFrame?.quality.tracking ?? Math.round(confidence * 100)}%</span>
              <span className="text-right">Smoothness {analysisFrame?.quality.smoothness ?? 0}</span>
              <span>Symmetry {analysisFrame?.quality.symmetry ?? 0}</span>
              <span className="text-right">Consistency {analysisFrame?.quality.consistency ?? 0}</span>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm text-ink-500">
              <span>⏱ {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>
              <label className="flex items-center gap-2 text-xs">
                Voice
                <input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />
              </label>
            </div>

            {import.meta.env.DEV && (
              <div className="mt-4 rounded-lg border border-ink-900/10 bg-ink-900/5 p-3 text-xs text-ink-700">
                <div className="flex justify-between font-semibold text-ink-900"><span>Debug diagnostics</span><span>{inferenceMs.toFixed(1)} ms</span></div>
                <div className="mt-2 grid grid-cols-2 gap-1">
                  <span>Tracking confidence</span><span className="text-right">{Math.round(confidence * 100)}%</span>
                  <span>Landmarks</span><span className="text-right">{landmarks?.length ?? 0}/33</span>
                  <span>Current issue</span><span className="text-right">{feedback?.analysis?.issue ?? 'none'}</span>
                  <span>Angle velocity</span><span className="text-right">{Math.round(analysisFrame?.features.angleVelocity[exercise.primaryAngleId] ?? 0)}°/s</span>
                  <span>Trajectory points</span><span className="text-right">{analysisFrame ? Object.values(analysisFrame.trajectory).reduce((sum, item) => sum + item.points, 0) : 0}</span>
                  <span>Observation confidence</span><span className="text-right">{feedback?.analysis ? `${Math.round(feedback.analysis.confidence * 100)}%` : 'none'}</span>
                  <span>Movement</span><span className="text-right capitalize">{phase}</span>
                </div>
              </div>
            )}

            <div className="mt-4 max-h-40 flex-1 overflow-y-auto rounded-lg bg-ink-900/5 p-3 text-xs text-ink-700">
              {repHistory.length === 0 && <p className="text-ink-500">Rep-by-rep results will appear here.</p>}
              {repHistory.map((r) => (
                <div key={r.repNumber} className="flex justify-between border-b border-ink-900/5 py-1 last:border-0">
                  <span>Rep {r.repNumber}</span>
                  <span className="font-medium">{r.formScore}%</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <button onClick={togglePause} className="btn-secondary flex-1">
                {state === 'running' ? 'Pause' : 'Resume'}
              </button>
              <button onClick={finishSession} className="btn-primary flex-1">End</button>
            </div>
          </div>
        </div>
      )}

      {state === 'finished' && (
        <div className="mx-auto max-w-lg text-center">
          <h1 className="text-2xl font-extrabold text-ink-900">Session complete 🎉</h1>
          <div className="card mt-6 grid grid-cols-3 gap-3">
            <div>
              <p className="text-2xl font-extrabold text-ink-900">{reps}</p>
              <p className="text-xs text-ink-500">Reps completed</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-ink-900">{currentFormScore}%</p>
              <p className="text-xs text-ink-500">Avg. form score</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-ink-900">{Math.floor(elapsed / 60)}m {elapsed % 60}s</p>
              <p className="text-xs text-ink-500">Duration</p>
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <button onClick={() => navigate('/dashboard')} disabled={savingSession} className="btn-primary flex-1">{savingSession ? 'Saving session…' : 'View Dashboard'}</button>
            <button onClick={() => navigate('/exercises')} className="btn-secondary flex-1">More Exercises</button>
          </div>
          {saveError && <p className="mt-4 text-sm text-red-600">{saveError}</p>}
        </div>
      )}
    </div>
  )
}
