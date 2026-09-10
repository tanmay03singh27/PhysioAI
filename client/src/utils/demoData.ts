export const DEMO_DASHBOARD = {
  todaysWorkout: { exerciseName: 'Knee Extension', targetReps: 12, targetSets: 3 },
  totalSessions: 27,
  totalReps: 1042,
  averageFormScore: 88,
  improvementPercent: 14,
  weeklyProgress: [
    { day: 'Mon', formScore: 78, reps: 24 },
    { day: 'Tue', formScore: 82, reps: 30 },
    { day: 'Wed', formScore: 85, reps: 28 },
    { day: 'Thu', formScore: 84, reps: 32 },
    { day: 'Fri', formScore: 89, reps: 36 },
    { day: 'Sat', formScore: 91, reps: 30 },
    { day: 'Sun', formScore: 88, reps: 26 },
  ],
  recentSessions: [
    { id: 's1', exerciseName: 'Knee Extension', date: '2026-08-11', reps: 12, formScore: 91 },
    { id: 's2', exerciseName: 'Shoulder Raise', date: '2026-08-10', reps: 12, formScore: 86 },
    { id: 's3', exerciseName: 'Squat / Sit-to-Stand', date: '2026-08-09', reps: 10, formScore: 79 },
    { id: 's4', exerciseName: 'Arm Curl', date: '2026-08-08', reps: 12, formScore: 93 },
  ],
  recommended: ['knee-extension', 'leg-raise', 'neck-posture'],
}
