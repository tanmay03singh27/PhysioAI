import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraError =
  | 'permission-denied'
  | 'not-found'
  | 'unavailable'
  | null

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(true)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<CameraError>(null)

  const attachStream = useCallback(async (video: HTMLVideoElement, stream: MediaStream) => {
    video.srcObject = stream
    try {
      await video.play()
      console.debug('[Camera] Stream attached and video playback started.', {
        readyState: video.readyState,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
      })
      return true
    } catch (err) {
      console.error('[Camera] Video playback failed after stream attachment.', err)
      setError('unavailable')
      setReady(false)
      return false
    }
  }, [])

  // The video element is conditionally rendered after the user starts a
  // session. A callback ref lets us attach a stream that was acquired before
  // that element existed in the DOM.
  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video
    if (video && streamRef.current) {
      void attachStream(video, streamRef.current)
    }
  }, [attachStream])

  const start = useCallback(async (): Promise<boolean> => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      console.error('[Camera] getUserMedia is not available in this browser or context.')
      setError('unavailable')
      return false
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      if (!mountedRef.current) {
        // The user left while the permission prompt was open. Do not leave the camera on.
        stream.getTracks().forEach((track) => track.stop())
        return false
      }
      streamRef.current = stream
      console.debug('[Camera] Stream acquired.', {
        active: stream.active,
        videoTracks: stream.getVideoTracks().map((track) => ({ label: track.label, readyState: track.readyState })),
      })
      if (videoRef.current) {
        const attached = await attachStream(videoRef.current, stream)
        if (!attached) return false
      } else {
        console.debug('[Camera] Stream acquired; waiting for the video element to mount.')
      }
      setReady(true)
      return true
    } catch (err: unknown) {
      const e = err as DOMException
      console.error('[Camera] Could not acquire a camera stream.', e)
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setError('permission-denied')
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        setError('not-found')
      } else {
        setError('unavailable')
      }
      setReady(false)
      return false
    }
  }, [attachStream])

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setReady(false)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      stop()
    }
  }, [stop])

  return { videoRef, attachVideo, ready, error, start, stop }
}
