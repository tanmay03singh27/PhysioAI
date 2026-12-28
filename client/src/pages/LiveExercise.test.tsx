// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { kneeExtensionPose, repPath } from '../exercises/testing/syntheticPose'
import type { PoseLandmarks } from '../types/pose'

// The camera and the pose model are replaced; everything after them is real.
const detect = vi.hoisted(() => vi.fn())
const saveSession = vi.hoisted(() => vi.fn())
const selectCamera = vi.hoisted(() => vi.fn())

vi.mock('../hooks/usePoseDetection', () => ({
  usePoseDetection: () => ({ detect, modelReady: true, loadError: null, multiplePeople: false }),
}))
vi.mock('../hooks/useCamera', async () => {
  const { useRef, useState, useCallback } = await import('react')
  const CAMERAS = [{ deviceId: 'webcam', label: 'Webcam' }, { deviceId: 'phone', label: 'Phone' }]
  return {
    useCamera: () => {
      const videoRef = useRef<HTMLVideoElement | null>(null)
      const [ready, setReady] = useState(false)
      const attachVideo = useCallback((video: HTMLVideoElement | null) => { videoRef.current = video }, [])
      const start = useCallback(async () => { setReady(true); return true }, [])
      const stop = useCallback(() => setReady(false), [])
      return { videoRef, attachVideo, ready, error: null, cameras: CAMERAS, cameraId: 'webcam', start, selectCamera, stop }
    },
  }
})
// The original code kept saveSession in services/auth; mock both homes.
vi.mock('../services/auth', () => ({ saveSession }))
vi.mock('../services/sessions', () => ({ saveSession, toSavedReps: (reps: unknown[]) => [...reps] }))
vi.mock('../context/authContextValue', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }))

const { default: LiveExercise } = await import('./LiveExercise')

const FRAME_MS = 1000 / 30
let size = { width: 1280, height: 720 }
let resizeCallbacks: (() => void)[] = []

/** Advances the fake clock one camera frame at a time. */
function playFrames(poses: (PoseLandmarks | null)[]) {
  for (const pose of poses) {
    detect.mockReturnValue(pose)
    act(() => { vi.advanceTimersByTime(FRAME_MS) })
  }
}
const seconds = (count: number) => Array<PoseLandmarks>(count * 30).fill(kneeExtensionPose(85))
const oneRep = () => repPath(85, 174).map((angle) => kneeExtensionPose(angle))
/** A brisk rep, because a full session plays 36 of them. */
const quickRep = () => repPath(85, 174, { move: 14, hold: 6, rest: 5 }).map((angle) => kneeExtensionPose(angle))

async function startSession() {
  render(
    <MemoryRouter initialEntries={['/exercise/knee-extension/live']}>
      <Routes><Route path="/exercise/:id/live" element={<LiveExercise />} /></Routes>
    </MemoryRouter>,
  )
  await act(async () => { fireEvent.click(screen.getByText('Turn on camera & begin')) })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), FRAME_MS))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resizeCallbacks.push(callback) }
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  size = { width: 1280, height: 720 }
  resizeCallbacks = []
  localStorage.clear()
  saveSession.mockReset().mockResolvedValue({ ok: true })
  selectCamera.mockReset().mockResolvedValue(true)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...size, x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => '' }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(1280)
  vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(720)
  vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'get').mockImplementation(() => performance.now() / 1000)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('live session screen', () => {
  it('sizes the skeleton canvas to the video container, and follows it when it changes', async () => {
    await startSession()
    const canvas = document.querySelector('canvas')!
    expect([canvas.width, canvas.height]).toEqual([1280, 720])
    size = { width: 360, height: 202 }
    act(() => resizeCallbacks.forEach((callback) => callback()))
    expect([canvas.width, canvas.height]).toEqual([360, 202])
  })

  it('leaves paused time out of the session duration', async () => {
    await startSession()
    playFrames(oneRep()) // 3.8 s
    playFrames(seconds(2))
    fireEvent.click(screen.getByText('Pause'))
    act(() => { vi.advanceTimersByTime(60_000) })
    fireEvent.click(screen.getByText('Resume'))
    playFrames(seconds(1))
    await act(async () => { fireEvent.click(screen.getByText('End')) })
    const saved = saveSession.mock.calls[0][0]
    expect(saved.durationSeconds).toBeGreaterThanOrEqual(5)
    expect(saved.durationSeconds).toBeLessThanOrEqual(8)
  })

  it('offers Retry when saving fails, and retries with the same session', async () => {
    saveSession.mockRejectedValueOnce(new Error('offline'))
    await startSession()
    playFrames(oneRep())
    await act(async () => { fireEvent.click(screen.getByText('End')) })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })) })
    expect(saveSession).toHaveBeenCalledTimes(2)
    expect(saveSession.mock.calls[1][0]).toEqual(saveSession.mock.calls[0][0])
    expect(saveSession.mock.calls[0][0].reps).toHaveLength(1)
    expect(screen.getByText('Session saved.')).toBeTruthy()
  })

  it('keeps an unsaved session on the device, and forgets it once it is saved', async () => {
    const stored = () => JSON.parse(localStorage.getItem('physio_pending_sessions_user-1') ?? '[]')
    saveSession.mockRejectedValueOnce(new Error('offline'))
    await startSession()
    playFrames(oneRep())
    await act(async () => { fireEvent.click(screen.getByText('End')) })
    expect(stored()).toHaveLength(1)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })) })
    expect(stored()).toEqual([])
  })

  it('runs every set with a rest in between and saves reps per set', async () => {
    await startSession()
    for (let set = 1; set <= 3; set += 1) {
      for (let rep = 0; rep < 12; rep += 1) playFrames(quickRep())
      if (set === 3) break
      expect(screen.getByRole('timer').textContent).toBe('45')
      act(() => { vi.advanceTimersByTime(46_000) })
      expect(screen.queryByRole('timer')).toBeNull()
    }
    await act(async () => {})
    const { reps, targetReps, targetSets } = saveSession.mock.calls[0][0]
    expect([targetReps, targetSets, reps.length]).toEqual([12, 3, 36])
    expect(reps.map((r: { setNumber: number }) => r.setNumber)).toEqual([1, 2, 3].flatMap((set) => Array(12).fill(set)))
    expect(reps[12]).toMatchObject({ setNumber: 2, repNumber: 1 })
  }, 20_000)

  it('lets the user change camera, and drops the rep that was in progress', async () => {
    await startSession()
    const rep = oneRep()
    const half = Math.floor(rep.length / 2)
    playFrames(rep.slice(0, half))
    await act(async () => { fireEvent.change(screen.getByLabelText('Camera'), { target: { value: 'phone' } }) })
    expect(selectCamera).toHaveBeenCalledWith('phone')
    playFrames(rep.slice(half))
    expect(screen.getByText('0 / 12')).toBeTruthy()
    playFrames(oneRep())
    expect(screen.getByText('1 / 12')).toBeTruthy()
  })

  it('does not save a session without a single rep', async () => {
    await startSession()
    playFrames(seconds(1))
    await act(async () => { fireEvent.click(screen.getByText('End')) })
    expect(saveSession).not.toHaveBeenCalled()
    expect(screen.getByText(/nothing to save/)).toBeTruthy()
  })
})
