interface Props {
  label: string
  value: string
  hint?: string
}
export default function StatCard({ label, value, hint }: Props) {
  return (
    <div className="card">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold sm:text-3xl text-ink-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-brand-700">{hint}</p>}
    </div>
  )
}
