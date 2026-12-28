interface NumberedRep {
  setNumber: number
  repNumber: number
}

/**
 * Checks that reps form a session the app can really produce: sets run 1, 2, 3…,
 * reps restart at 1 in each set, and a new set only starts once the previous one
 * reached its target. The last set may be unfinished. Returns an error message or null.
 */
export function findRepSequenceError(reps: NumberedRep[], targetReps: number, targetSets: number): string | null {
  for (const [index, rep] of reps.entries()) {
    const expectedSet = Math.floor(index / targetReps) + 1
    const expectedRep = (index % targetReps) + 1
    if (rep.setNumber !== expectedSet || rep.repNumber !== expectedRep) {
      return `Expected set ${expectedSet}, rep ${expectedRep} but received set ${rep.setNumber}, rep ${rep.repNumber}.`
    }
  }
  return reps.length > targetReps * targetSets ? 'There are more reps than the exercise asks for.' : null
}
