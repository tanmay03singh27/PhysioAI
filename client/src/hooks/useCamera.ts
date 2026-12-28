import { useCallback, useEffect, useRef, useState } from 'react'
import { readJson, writeJson } from '../utils/storage'

export type CameraError =
  | 'permission-denied'
  | 'not-found'
  | 'unavailable'
  | null

const CAMERA_KEY = 'physio_camera_id'
/** Apps that add a fake camera. It shows a placeholder until the app, or a phone, is connected. */
const VIRTUAL_CAMERA = /droidcam|\bobs\b|virtual|manycam|snap camera|iriun|epoccam|xsplit/i

const openStream = (deviceId?: string) =>
  navigator.mediaDevices.getUserMedia({
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  })

const stopStream = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop())
const cameraIdOf = (stream: MediaStream) => stream.getVideoTracks()[0]?.getSettings().deviceId ?? null

/** Browsers hide camera names until the user has allowed camera access; unnamed ones are left out. */
async function listCameras(): Promise<MediaDeviceInfo[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.filter((device) => device.kind === 'videoinput' && device.label)
  } catch {
    return []
  }
}

/** The camera the user picked before; otherwise the browser's default, unless that is a virtual one. */
async function openPreferredStream(): Promise<MediaStream> {
  const savedId = readJson<string | null>(CAMERA_KEY, null)
  if (savedId) {
    try {
      return await openStream(savedId)
    } catch (err) {
      if ((err as DOMException).name === 'NotAllowedError') throw err
      console.debug('[Camera] The saved camera could not be opened; using the default.', err)
    }
  }
  const stream = await openStream()
  if (!VIRTUAL_CAMERA.test(stream.getVideoTracks()[0]?.label ?? '')) return stream
  const realCamera = (await listCameras()).find((device) => !VIRTUAL_CAMERA.test(device.label))
  if (!realCamera) return stream
  try {
    const realStream = await openStream(realCamera.deviceId)
    stopStream(stream)
    return realStream
  } catch (err) {
    console.debug('[Camera] The real camera could not be opened; keeping the virtual one.', err)
    return stream
  }
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  // Goes up on every start, switch and stop, so a camera that opens too late can be turned off.
  const requestRef = useRef(0)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<CameraError>(null)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [cameraId, setCameraId] = useState<string | null>(null)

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

  /** Opens a camera and swaps it in. The old one keeps running if the new one fails. */
  const open = useCallback(async (getStream: () => Promise<MediaStream>): Promise<boolean> => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      console.error('[Camera] getUserMedia is not available in this browser or context.')
      setError('unavailable')
      return false
    }

    const request = ++requestRef.current
    try {
      const stream = await getStream()
      if (request !== requestRef.current) {
        // The user left or chose again while this camera was opening. Do not leave it on.
        stopStream(stream)
        return false
      }
      if (streamRef.current) stopStream(streamRef.current)
      streamRef.current = stream
      setCameraId(cameraIdOf(stream))
      void listCameras().then(setCameras)
      if (videoRef.current && !(await attachStream(videoRef.current, stream))) return false
      if (request !== requestRef.current) return false
      setReady(true)
      return true
    } catch (err: unknown) {
      if (request !== requestRef.current) return false
      const { name } = err as DOMException
      console.error('[Camera] Could not acquire a camera stream.', err)
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('permission-denied')
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('not-found')
      } else {
        setError('unavailable')
      }
      return false
    }
  }, [attachStream])

  const start = useCallback(() => open(openPreferredStream), [open])

  const selectCamera = useCallback(async (deviceId: string) => {
    const switched = await open(() => openStream(deviceId))
    if (switched) writeJson(CAMERA_KEY, deviceId)
    return switched
  }, [open])

  const stop = useCallback(() => {
    requestRef.current += 1
    if (streamRef.current) stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setReady(false)
  }, [])

  useEffect(() => stop, [stop])

  // Keep the list right when a camera is plugged in or removed.
  useEffect(() => {
    const media = navigator.mediaDevices
    if (!media?.addEventListener) return
    const refresh = () => void listCameras().then(setCameras)
    media.addEventListener('devicechange', refresh)
    return () => media.removeEventListener('devicechange', refresh)
  }, [])

  return { videoRef, attachVideo, ready, error, cameras, cameraId, start, selectCamera, stop }
}
