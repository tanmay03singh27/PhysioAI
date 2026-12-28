import { useEffect, useMemo, useState } from 'react'
import ExerciseCard from '../components/ExerciseCard'
import { getExercises } from '../services/exercises'
import { EXERCISES } from '../exercises/library'
import type { BodyArea } from '../types/exercise'
import { availableAreas } from '../utils/catalogue'

export default function ExerciseLibrary() {
  const [filter, setFilter] = useState<(BodyArea | 'All')>('All')
  const [exercises, setExercises] = useState(EXERCISES)

  useEffect(() => {
    let mounted = true
    // The bundled catalogue shows at once; the server's copy replaces it when it arrives.
    void getExercises().then((data) => {
      if (mounted && data.length > 0) setExercises(data)
    })
    return () => {
      mounted = false
    }
  }, [])

  const filtered = useMemo(
    () => (filter === 'All' ? exercises : exercises.filter((e) => e.bodyArea === filter)),
    [filter, exercises],
  )

  const areas: (BodyArea | 'All')[] = ['All', ...availableAreas(exercises)]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-ink-900">Exercise Library</h1>
      <p className="mt-1 text-ink-500">Choose an exercise to begin an AI-guided session.</p>

      <div role="group" aria-label="Filter by body area" className="mt-6 flex flex-wrap gap-2">
        {areas.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={filter === a}
            onClick={() => setFilter(a)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === a ? 'bg-brand-600 text-white' : 'bg-ink-900/5 text-ink-700 hover:bg-ink-900/10'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => (
          <ExerciseCard key={ex.id} exercise={ex} />
        ))}
      </div>
    </div>
  )
}
