import { useCallback, useEffect, useRef, useState } from 'react'
import type { PoseLandmarks } from '../types/pose'

// The WASM runtime must be the same version as the npm package, which is pinned in package.json.
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'

/**
 * Wraps MediaPipe Tasks Vision PoseLandmarker. Loads the WASM runtime + model
 * once, then exposes a `detect(videoEl, timestampMs)` function you call from
 * a requestAnimationFrame loop. All processing happens locally in the
 * browser — no video frames are ever sent to a server.
 */
export function usePoseDetection() {
  const landmarkerRef = useRef<any>(null)
  const lastDetectionStateRef = useRef<string | null>(null)
  const [modelReady, setModelReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [multiplePeople, setMultiplePeople] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const vision = await import('@mediapipe/tasks-vision')
        const { FilesetResolver, PoseLandmarker } = vision
        const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL)
        const options = {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 2, // allow detecting a second person so we can warn the user
        } as const

        // GPU is faster, but it is not available in every browser or remote
        // desktop setup. Keep MediaPipe as the detector and fall back to its
        // CPU delegate rather than failing silently before a session starts.
        let landmarker: any
        try {
          landmarker = await PoseLandmarker.createFromOptions(filesetResolver, options)
          console.debug('[Pose] Model loaded with the GPU delegate.')
        } catch (gpuError) {
          console.warn('[Pose] GPU delegate unavailable; retrying with the CPU delegate.', gpuError)
          landmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
            ...options,
            baseOptions: { ...options.baseOptions, delegate: 'CPU' },
          })
          console.debug('[Pose] Model loaded with the CPU delegate.')
        }
        if (!cancelled) {
          landmarkerRef.current = landmarker
          setModelReady(true)
        } else {
          landmarker.close?.()
        }
      } catch (err) {
        console.error('Pose model failed to load', err)
        if (!cancelled) setLoadError('Could not load the pose detection model. Check your connection and try again.')
      }
    }
    load()
    return () => {
      cancelled = true
      landmarkerRef.current?.close?.()
    }
  }, [])

  const detect = useCallback((video: HTMLVideoElement, timestampMs: number): PoseLandmarks | null => {
    const landmarker = landmarkerRef.current
    if (!landmarker || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      const state = !landmarker ? 'model-not-ready' : `video-not-ready-${video.readyState}`
      if (lastDetectionStateRef.current !== state) {
        console.debug('[Pose] Waiting to detect.', { state, videoWidth: video.videoWidth, videoHeight: video.videoHeight })
        lastDetectionStateRef.current = state
      }
      return null
    }

    try {
      const result = landmarker.detectForVideo(video, timestampMs)
      const poses = result?.landmarks ?? []
      setMultiplePeople((previous) => previous === (poses.length > 1) ? previous : poses.length > 1)

      const landmarkCount = poses[0]?.length ?? 0
      const state = landmarkCount ? `landmarks-${landmarkCount}` : 'no-landmarks'
      if (lastDetectionStateRef.current !== state) {
        console.debug('[Pose] Detection result.', { poseCount: poses.length, landmarkCount })
        lastDetectionStateRef.current = state
      }
      return poses[0] ?? null
    } catch (err) {
      if (lastDetectionStateRef.current !== 'detection-error') {
        console.error('[Pose] detectForVideo failed.', err)
        lastDetectionStateRef.current = 'detection-error'
      }
      return null
    }
  }, [])

  return { detect, modelReady, loadError, multiplePeople }
}
