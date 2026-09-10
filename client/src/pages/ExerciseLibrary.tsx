import { useEffect, useMemo, useState } from 'react'
import ExerciseCard from '../components/ExerciseCard'
import { getExercises } from '../services/exercises'
import type { BodyArea, ExerciseDefinition } from '../types/exercise'

const AREAS: (BodyArea | 'All')[] = ['All', 'Neck', 'Shoulder', 'Back', 'Hip', 'Knee', 'Ankle', 'General Mobility']

export default function ExerciseLibrary() {
  const [filter, setFilter] = useState<(BodyArea | 'All')>('All')
  const [exercises, setExercises] = useState<ExerciseDefinition[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    getExercises()
      .then((data) => {
        if (mounted) setExercises(data)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const filtered = useMemo(
    () => (filter === 'All' ? exercises : exercises.filter((e) => e.bodyArea === filter)),
    [filter, exercises],
  )

  return (
    <div className="mx-auto max-w-7xl px-6 py-12">
      <h1 className="text-3xl font-extrabold text-ink-900">Exercise Library</h1>
      <p className="mt-1 text-ink-500">Choose an exercise to begin an AI-guided session.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {AREAS.map((a) => (
          <button
            key={a}
            onClick={() => setFilter(a)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === a ? 'bg-brand-600 text-white' : 'bg-ink-900/5 text-ink-700 hover:bg-ink-900/10'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-8 rounded-3xl border border-ink-900/10 bg-ink-50 p-8 text-center text-sm text-ink-500">
          Loading exercises…
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => (
            <ExerciseCard key={ex.id} exercise={ex} />
          ))}
        </div>
      )}
    </div>
  )
}
