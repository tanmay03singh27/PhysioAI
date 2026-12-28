interface Props {
  message: string | null
  tone: 'good' | 'correction' | 'neutral'
}

const TONE_STYLES: Record<Props['tone'], string> = {
  good: 'bg-brand-600 text-white',
  correction: 'bg-amber-700 text-white',
  neutral: 'bg-ink-900 text-white',
}

export default function FeedbackToast({ message, tone }: Props) {
  if (!message) return null
  return (
    <div className={`w-fit rounded-xl px-4 py-3 text-sm font-semibold shadow-card transition ${TONE_STYLES[tone]}`}>
      {tone === 'good' ? '✓ ' : tone === 'correction' ? '⚠ ' : ''}
      {message}
    </div>
  )
}
