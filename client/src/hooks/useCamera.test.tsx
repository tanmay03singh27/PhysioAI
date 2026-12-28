// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCamera } from './useCamera'

const DROIDCAM = { kind: 'videoinput', deviceId: 'droid', label: 'DroidCam Video' }
const WEBCAM = { kind: 'videoinput', deviceId: 'webcam', label: 'USB2.0 HD UVC WebCam' }

let devices = [DROIDCAM, WEBCAM]
let broken: string[] = []
let opened: { id: string; stopped: boolean }[] = []

/** Like a browser: without a requested device, the first camera in the list is used. */
const getUserMedia = vi.fn(async ({ video }: { video: { deviceId?: { exact: string } } }) => {
  const id = video.deviceId?.exact ?? devices[0].deviceId
  const device = devices.find((d) => d.deviceId === id)
  if (!device) throw new DOMException('gone', 'OverconstrainedError')
  if (broken.includes(id)) throw new DOMException('in use', 'NotReadableError')
  const camera = { id, stopped: false }
  opened.push(camera)
  const track = { label: device.label, readyState: 'live', getSettings: () => ({ deviceId: id }), stop: () => { camera.stopped = true } }
  return { active: true, getTracks: () => [track], getVideoTracks: () => [track] }
})
const live = () => opened.filter((camera) => !camera.stopped).map((camera) => camera.id)

beforeEach(() => {
  devices = [DROIDCAM, WEBCAM]
  broken = []
  opened = []
  getUserMedia.mockClear()
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'debug').mockImplementation(() => {})
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia, enumerateDevices: async () => devices, addEventListener() {}, removeEventListener() {} },
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function startedCamera() {
  const hook = renderHook(() => useCamera())
  await act(async () => { await hook.result.current.start() })
  return hook
}

describe('useCamera', () => {
  it('uses the real webcam when the browser offers a virtual camera first', async () => {
    const { result } = await startedCamera()
    expect(live()).toEqual(['webcam'])
    expect(result.current.ready).toBe(true)
  })

  it('still uses a virtual camera when it is the only one', async () => {
    devices = [DROIDCAM]
    await startedCamera()
    expect(live()).toEqual(['droid'])
  })

  it('keeps the virtual camera when the real one cannot be opened', async () => {
    broken = ['webcam']
    const { result } = await startedCamera()
    expect(live()).toEqual(['droid'])
    expect(result.current.ready).toBe(true)
  })

  it('switches camera, turns the old one off and remembers the choice, even a virtual one', async () => {
    const { result, unmount } = await startedCamera()
    await act(async () => { await result.current.selectCamera('droid') })
    expect(live()).toEqual(['droid'])
    expect(result.current.cameraId).toBe('droid')
    unmount()
    expect(live()).toEqual([])
    await startedCamera()
    expect(live()).toEqual(['droid'])
  })

  it('keeps the current camera and reports the problem when the chosen one fails', async () => {
    const { result } = await startedCamera()
    broken = ['droid']
    await act(async () => { await result.current.selectCamera('droid') })
    expect(live()).toEqual(['webcam'])
    expect(result.current.error).toBe('unavailable')
    expect(result.current.cameraId).toBe('webcam')
  })

  it('falls back when the remembered camera is no longer connected', async () => {
    localStorage.setItem('physio_camera_id', JSON.stringify('unplugged'))
    await startedCamera()
    expect(live()).toEqual(['webcam'])
  })

  it('leaves no camera on when the session ends while a camera is still opening', async () => {
    const { result } = await startedCamera()
    await act(async () => {
      const switching = result.current.selectCamera('droid')
      result.current.stop()
      await switching
    })
    expect(live()).toEqual([])
  })
})
