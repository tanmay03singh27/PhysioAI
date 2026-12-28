interface Props {
  children: React.ReactNode
  tone?: 'info' | 'error'
  onRetry?: () => void
}

/** Loading, empty and error states. Screen readers announce it when it appears. */
export default function StatusMessage({ children, tone = 'info', onRetry }: Props) {
  const isError = tone === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`rounded-2xl border px-4 py-3 text-sm ${isError ? 'border-red-200 bg-red-50 text-red-800' : 'border-brand-200 bg-brand-50 text-brand-900'}`}
    >
      {children}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-3 font-semibold underline">Try again</button>
      )}
    </div>
  )
}
