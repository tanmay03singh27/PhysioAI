import type { BodySide, ExerciseDefinition } from '../types/exercise'

interface Props {
  exercise: ExerciseDefinition
  value: BodySide
  onChange: (side: BodySide) => void
}

export default function SideChoice({ exercise, value, onChange }: Props) {
  if (exercise.sideChoice === 'none') return null
  return (
    <fieldset className="mt-6">
      <legend className="mx-auto text-sm font-medium text-ink-700">
        {exercise.sideChoice === 'limb' ? 'Which side are you exercising?' : 'Which side faces the camera?'}
      </legend>
      <div className="mt-2 flex justify-center gap-3">
        {(['left', 'right'] as const).map((side) => (
          <label
            key={side}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-ink-900/10 px-5 py-2.5 text-sm font-semibold has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50"
          >
            <input type="radio" name="side" value={side} checked={value === side} onChange={() => onChange(side)} />
            {side === 'left' ? 'Left' : 'Right'}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
