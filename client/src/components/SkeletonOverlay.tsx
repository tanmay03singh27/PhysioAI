import { useEffect, useRef } from 'react'
import { POSE_LANDMARKS } from '../types/pose'
import type { Landmark, PoseLandmarks } from '../types/pose'

const CONNECTIONS: [number, number][] = [
  [POSE_LANDMARKS.LEFT_EAR, POSE_LANDMARKS.NOSE],
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.RIGHT_EAR],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
  [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
  [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE],
  [POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE],
  [POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE],
  [POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE],
]

interface Props {
  width: number
  height: number
  landmarks: PoseLandmarks | null
  goodForm: boolean
  mirrored?: boolean
  sourceWidth?: number
  sourceHeight?: number
  angleLabels?: { x: number; y: number; label: string }[]
}

/** Hidden joints are guesses, so do not draw them as if they were seen. */
const isVisible = (landmark: Landmark | undefined) => (landmark?.visibility ?? 0) >= 0.5

/** Draws the joint skeleton + landmark dots on a transparent canvas over the video. */
export default function SkeletonOverlay({ width, height, landmarks, goodForm, mirrored = true, sourceWidth = 16, sourceHeight = 9, angleLabels = [] }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
    if (!landmarks || !width || !height) return

    ctx.save()
    if (mirrored) {
      ctx.translate(width, 0)
      ctx.scale(-1, 1)
    }

    const color = goodForm ? '#2c9678' : '#e0a30f'
    const sourceAspect = sourceWidth / sourceHeight
    const displayAspect = width / height
    const scale = sourceAspect > displayAspect ? height / sourceHeight : width / sourceWidth
    const offsetX = (width - sourceWidth * scale) / 2
    const offsetY = (height - sourceHeight * scale) / 2
    const point = (x: number, y: number) => ({ x: x * sourceWidth * scale + offsetX, y: y * sourceHeight * scale + offsetY })
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ctx.lineCap = 'round'

    for (const [a, b] of CONNECTIONS) {
      const pa = landmarks[a]
      const pb = landmarks[b]
      if (!isVisible(pa) || !isVisible(pb)) continue
      ctx.beginPath()
      const start = point(pa.x, pa.y)
      const end = point(pb.x, pb.y)
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
    }

    ctx.fillStyle = '#ffffff'
    for (const idx of Object.values(POSE_LANDMARKS)) {
      const p = landmarks[idx]
      if (!isVisible(p)) continue
      ctx.beginPath()
      const position = point(p.x, p.y)
      ctx.arc(position.x, position.y, 6, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.beginPath()
      ctx.arc(position.x, position.y, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
    }
    ctx.restore()
    // Drawn after restore(): inside the mirrored transform the text would be backwards.
    ctx.font = '600 14px sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    for (const angle of angleLabels) {
      const position = point(angle.x, angle.y)
      ctx.fillText(angle.label, (mirrored ? width - position.x : position.x) + 10, position.y)
    }
  }, [landmarks, width, height, goodForm, mirrored, sourceWidth, sourceHeight, angleLabels])

  return <canvas ref={canvasRef} width={width} height={height} aria-hidden="true" className="absolute inset-0 h-full w-full" />
}
