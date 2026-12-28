import { Link } from 'react-router-dom'

export default function NotFound({ message = 'That page does not exist, or it has moved.' }: { message?: string }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-2 text-3xl font-extrabold text-ink-900">Not found</h1>
      <p className="mt-3 text-ink-500">{message}</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/" className="btn-primary">Go home</Link>
        <Link to="/exercises" className="btn-secondary">Browse exercises</Link>
      </div>
    </div>
  )
}
