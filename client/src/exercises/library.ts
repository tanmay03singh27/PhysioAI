import type { ExerciseDefinition } from '../types/exercise'

/**
 * Exercise definitions. Adding a new exercise means adding one object here (and
 * the matching row in database/seed.sql) — the engine is fully reusable.
 *
 * Two kinds of threshold, on purpose:
 * - endThreshold decides whether a rep COUNTS. It is forgiving, so a slightly
 *   short rep is counted and corrected instead of silently ignored.
 * - targetAngle and the range rules decide how the rep is SCORED.
 *
 * All angles are true image angles (corrected for the video aspect ratio). They
 * are engineering choices, not clinical targets, and no physiotherapist has
 * reviewed them. Angles are only meaningful when the movement happens in the
 * plane the camera sees, which is why most exercises ask for a side view.
 */
export const EXERCISES: ExerciseDefinition[] = [
  {
    id: 'knee-extension',
    name: 'Knee Extension',
    bodyArea: 'Knee',
    difficulty: 'Beginner',
    description:
      'A seated movement that straightens the knee to work the quadriceps.',
    benefits: ['Works the quadriceps', 'Takes the knee through its range', 'Needs only a chair'],
    instructions: [
      'Sit on a chair with your back straight and feet flat on the floor.',
      'Slowly straighten the chosen knee until your leg is straight.',
      'Hold briefly, then lower back down with control.',
      'Keep your upper leg stable throughout the movement.',
    ],
    cameraPositioning: 'Place your camera to the side (profile view) on the side you are exercising, about 2-3 meters away, framing your hip, knee and ankle.',
    // Requiring the far-side leg in a profile view incorrectly rejects an
    // otherwise valid pose when that leg has lower visibility.
    requiredLandmarks: ['LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'],
    angles: [{ id: 'knee', label: 'Knee angle', kind: 'joint', points: ['LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'] }],
    primaryAngleId: 'knee',
    startThreshold: { angleId: 'knee', max: 115 },
    endThreshold: { angleId: 'knee', min: 145 },
    targetAngle: 160,
    minMovementDelta: 35,
    formRules: [
      {
        kind: 'range',
        id: 'incomplete-extension',
        description: 'Extend the knee fully',
        angleId: 'knee',
        extreme: 'max',
        isViolated: (highest) => highest < 158,
        message: 'Extend your knee further.',
        weight: 0.3,
      },
    ],
    targetReps: 12,
    targetSets: 3,
    restSeconds: 45,
    estimatedDurationMin: 6,
    sideChoice: 'limb',
    imageEmoji: '🦵',
  },
  {
    id: 'leg-raise',
    name: 'Straight Leg Raise',
    bodyArea: 'Hip',
    difficulty: 'Beginner',
    description: 'Lying leg raise, with the knee kept straight, that works the hip flexors and quadriceps.',
    benefits: ['Works the hip flexors', 'Uses the core to stay steady', 'Low impact'],
    instructions: [
      'Lie on your back with your legs extended.',
      'Keep one knee straight and slowly raise that leg.',
      'Raise it about halfway to vertical, then lower with control.',
      'Avoid arching your lower back.',
    ],
    cameraPositioning: 'Place your camera to the side (profile view), low down, on the side you are exercising, framing your shoulder, hip, knee and ankle.',
    requiredLandmarks: ['LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'],
    angles: [
      { id: 'hip', label: 'Hip angle', kind: 'joint', points: ['LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE'] },
      { id: 'knee', label: 'Knee angle', kind: 'joint', points: ['LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'] },
    ],
    primaryAngleId: 'hip',
    startThreshold: { angleId: 'hip', min: 155 },
    endThreshold: { angleId: 'hip', max: 140 },
    targetAngle: 130,
    minMovementDelta: 20,
    formRules: [
      {
        kind: 'range',
        id: 'low-raise',
        description: 'Raise the leg about halfway to vertical',
        angleId: 'hip',
        extreme: 'min',
        isViolated: (lowest) => lowest > 132,
        message: 'Raise your leg a little higher.',
        weight: 0.25,
      },
      {
        kind: 'posture',
        id: 'knee-bend',
        description: 'Keep the raised leg straight',
        isViolated: (angles) => (angles.knee ?? 180) < 150,
        message: 'Keep your leg straighter as you raise it.',
        weight: 0.25,
      },
    ],
    targetReps: 10,
    targetSets: 3,
    restSeconds: 45,
    estimatedDurationMin: 5,
    sideChoice: 'limb',
    imageEmoji: '🧎',
  },
  {
    id: 'squat',
    name: 'Squat / Sit-to-Stand',
    bodyArea: 'Knee',
    difficulty: 'Intermediate',
    description: 'A lower-body movement that mimics sitting down on, and standing up from, a chair.',
    benefits: ['Works the legs and hips', 'Practises balance', 'Mirrors an everyday movement'],
    instructions: [
      'Stand with feet shoulder-width apart, side-on to the camera.',
      'Bend your knees and hips to lower into a squat.',
      'Keep your chest up and knees tracking over your toes.',
      'Push back up to standing with control.',
    ],
    cameraPositioning: 'Place your camera to the side (profile view), about 2-3 meters away, with your full body (head to feet) visible.',
    // Seen from the front, the thigh points at the lens and the 2D knee angle barely
    // changes, so depth can only be judged from the side.
    requiredLandmarks: ['LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'],
    angles: [{ id: 'knee', label: 'Knee angle', kind: 'joint', points: ['LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'] }],
    primaryAngleId: 'knee',
    startThreshold: { angleId: 'knee', min: 160 },
    endThreshold: { angleId: 'knee', max: 130 },
    targetAngle: 110,
    minMovementDelta: 30,
    formRules: [
      {
        kind: 'range',
        id: 'shallow-squat',
        description: 'Squat to at least a moderate depth',
        angleId: 'knee',
        extreme: 'min',
        isViolated: (lowest) => lowest > 113,
        message: 'Try to squat a little deeper.',
        weight: 0.2,
      },
      {
        kind: 'range',
        id: 'too-deep',
        description: 'Stay at a depth you can control',
        angleId: 'knee',
        extreme: 'min',
        isViolated: (lowest) => lowest < 55,
        message: 'Avoid dropping too low — stay in control.',
        weight: 0.2,
      },
    ],
    targetReps: 10,
    targetSets: 3,
    restSeconds: 60,
    estimatedDurationMin: 6,
    sideChoice: 'camera',
    imageEmoji: '🏋️',
  },
  {
    id: 'shoulder-raise',
    name: 'Shoulder Raise',
    bodyArea: 'Shoulder',
    difficulty: 'Beginner',
    description: 'Forward arm raise to shoulder height that works the front of the shoulder.',
    benefits: ['Takes the shoulder through its range', 'Works the deltoids', 'Needs no equipment'],
    instructions: [
      'Stand side-on to the camera with arms relaxed at your sides.',
      'Slowly raise the arm nearest the camera forward and up to shoulder height.',
      'Hold briefly, then lower with control.',
      'Keep your back straight and avoid shrugging your shoulder.',
    ],
    cameraPositioning: 'Place your camera to the side (profile view) on the side you are exercising, framing your hips to head, about 2 meters away.',
    // A forward raise seen from the front points the arm at the lens, which hides its height.
    requiredLandmarks: ['LEFT_HIP', 'LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'],
    angles: [{ id: 'shoulder', label: 'Shoulder angle', kind: 'joint', points: ['LEFT_HIP', 'LEFT_SHOULDER', 'LEFT_ELBOW'] }],
    primaryAngleId: 'shoulder',
    startThreshold: { angleId: 'shoulder', max: 30 },
    endThreshold: { angleId: 'shoulder', min: 65 },
    targetAngle: 82,
    minMovementDelta: 35,
    formRules: [
      {
        kind: 'range',
        id: 'insufficient-height',
        description: 'Raise the arm to at least shoulder height',
        angleId: 'shoulder',
        extreme: 'max',
        isViolated: (highest) => highest < 80,
        message: 'Raise your arm slightly higher.',
        weight: 0.3,
      },
    ],
    targetReps: 12,
    targetSets: 3,
    restSeconds: 45,
    estimatedDurationMin: 5,
    sideChoice: 'limb',
    imageEmoji: '🙆',
  },
  {
    id: 'arm-curl',
    name: 'Arm Curl',
    bodyArea: 'Shoulder',
    difficulty: 'Beginner',
    description: 'Elbow flexion movement (with or without light resistance) that works the biceps and forearm.',
    benefits: ['Works the biceps and forearms', 'Takes the elbow through its range', 'Can be done with or without a light weight'],
    instructions: [
      'Stand or sit with your upper arm close to your body.',
      'Slowly bend your elbow, bringing your hand toward your shoulder.',
      'Lower back down with control until your arm is straight.',
      'Keep your upper arm still — only the forearm should move.',
    ],
    cameraPositioning: 'Place your camera to the side (profile view) on the side you are exercising, framing your shoulder, elbow and wrist.',
    requiredLandmarks: ['LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'],
    angles: [
      { id: 'elbow', label: 'Elbow angle', kind: 'joint', points: ['LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'] },
      { id: 'upperArm', label: 'Upper arm lean', kind: 'fromVertical', from: 'LEFT_SHOULDER', to: 'LEFT_ELBOW' },
    ],
    primaryAngleId: 'elbow',
    startThreshold: { angleId: 'elbow', min: 150 },
    endThreshold: { angleId: 'elbow', max: 85 },
    targetAngle: 70,
    minMovementDelta: 55,
    formRules: [
      {
        kind: 'range',
        id: 'incomplete-curl',
        description: 'Bring the hand close to the shoulder',
        angleId: 'elbow',
        extreme: 'min',
        isViolated: (lowest) => lowest > 73,
        message: 'Curl your hand closer to your shoulder.',
        weight: 0.25,
      },
      {
        kind: 'posture',
        id: 'swinging-upper-arm',
        description: 'Keep the upper arm still',
        isViolated: (angles, baseline) => Math.abs((angles.upperArm ?? 0) - (baseline.upperArm ?? 0)) > 20,
        message: 'Keep your upper arm stable — avoid swinging.',
        weight: 0.2,
      },
    ],
    targetReps: 12,
    targetSets: 3,
    restSeconds: 45,
    estimatedDurationMin: 5,
    sideChoice: 'limb',
    imageEmoji: '💪',
  },
  {
    id: 'neck-posture',
    name: 'Neck & Posture Stretch',
    bodyArea: 'Neck',
    difficulty: 'Beginner',
    description: 'Gentle side-to-side head tilt with relaxed, level shoulders.',
    benefits: ['Gently stretches the side of the neck', 'Practises posture awareness', 'Can be done sitting down'],
    instructions: [
      'Sit or stand tall with shoulders relaxed, facing the camera.',
      'Slowly tilt your head toward one shoulder. You can alternate sides.',
      'Hold briefly, then return your head to a neutral, upright position.',
      'Keep your shoulders level and still throughout.',
    ],
    cameraPositioning: 'Place your camera facing you at eye level, about 1 meter away, with head and shoulders visible.',
    requiredLandmarks: ['LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_EAR', 'RIGHT_EAR', 'NOSE'],
    angles: [
      {
        id: 'neckTilt', label: 'Head tilt', kind: 'lineTilt',
        line: ['LEFT_EAR', 'RIGHT_EAR'], reference: ['LEFT_SHOULDER', 'RIGHT_SHOULDER'],
      },
      { id: 'shoulderTilt', label: 'Shoulder tilt', kind: 'lineTilt', line: ['LEFT_SHOULDER', 'RIGHT_SHOULDER'] },
      // Tilting the head barely changes this length; shrugging shortens it.
      { id: 'neckLength', label: 'Neck length', kind: 'distanceRatio', from: 'NOSE', line: ['LEFT_SHOULDER', 'RIGHT_SHOULDER'] },
    ],
    primaryAngleId: 'neckTilt',
    startThreshold: { angleId: 'neckTilt', max: 8 },
    endThreshold: { angleId: 'neckTilt', min: 15 },
    targetAngle: 20,
    minMovementDelta: 10,
    formRules: [
      {
        kind: 'range',
        id: 'small-tilt',
        description: 'Tilt the head far enough to feel a gentle stretch',
        angleId: 'neckTilt',
        extreme: 'max',
        isViolated: (highest) => highest < 19,
        message: 'Tilt a little further if it is comfortable.',
        weight: 0.2,
      },
      {
        kind: 'posture',
        id: 'shoulder-shrug',
        description: 'Keep shoulders level and relaxed',
        isViolated: (angles, baseline) =>
          Math.abs((angles.shoulderTilt ?? 0) - (baseline.shoulderTilt ?? 0)) > 8 ||
          (angles.neckLength ?? 1) < (baseline.neckLength ?? 0) * 0.85,
        message: 'Keep your shoulders relaxed and level.',
        weight: 0.15,
      },
    ],
    targetReps: 8,
    targetSets: 2,
    restSeconds: 30,
    estimatedDurationMin: 4,
    sideChoice: 'none',
    imageEmoji: '🧘',
  },
]

export function getExerciseById(id: string): ExerciseDefinition | undefined {
  return EXERCISES.find((e) => e.id === id)
}
