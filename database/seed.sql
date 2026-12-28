-- The shared exercise catalogue. It must match client/src/exercises/library.ts;
-- client/src/exercises/catalogue.test.ts fails when they drift apart.
-- Re-running this file updates existing rows, so it is the way to change the catalogue.
INSERT INTO exercises
  (id, name, body_area, difficulty, description, instructions, camera_positioning,
   target_reps, target_sets, estimated_duration_min)
VALUES
  ('knee-extension', 'Knee Extension', 'Knee', 'Beginner',
   'A seated movement that straightens the knee to work the quadriceps.',
   ARRAY[
     'Sit on a chair with your back straight and feet flat on the floor.',
     'Slowly straighten the chosen knee until your leg is straight.',
     'Hold briefly, then lower back down with control.',
     'Keep your upper leg stable throughout the movement.'
   ],
   'Place your camera to the side (profile view) on the side you are exercising, about 2-3 meters away, framing your hip, knee and ankle.',
   12, 3, 6),
  ('leg-raise', 'Straight Leg Raise', 'Hip', 'Beginner',
   'Lying leg raise, with the knee kept straight, that works the hip flexors and quadriceps.',
   ARRAY[
     'Lie on your back with your legs extended.',
     'Keep one knee straight and slowly raise that leg.',
     'Raise it about halfway to vertical, then lower with control.',
     'Avoid arching your lower back.'
   ],
   'Place your camera to the side (profile view), low down, on the side you are exercising, framing your shoulder, hip, knee and ankle.',
   10, 3, 5),
  ('squat', 'Squat / Sit-to-Stand', 'Knee', 'Intermediate',
   'A lower-body movement that mimics sitting down on, and standing up from, a chair.',
   ARRAY[
     'Stand with feet shoulder-width apart, side-on to the camera.',
     'Bend your knees and hips to lower into a squat.',
     'Keep your chest up and knees tracking over your toes.',
     'Push back up to standing with control.'
   ],
   'Place your camera to the side (profile view), about 2-3 meters away, with your full body (head to feet) visible.',
   10, 3, 6),
  ('shoulder-raise', 'Shoulder Raise', 'Shoulder', 'Beginner',
   'Forward arm raise to shoulder height that works the front of the shoulder.',
   ARRAY[
     'Stand side-on to the camera with arms relaxed at your sides.',
     'Slowly raise the arm nearest the camera forward and up to shoulder height.',
     'Hold briefly, then lower with control.',
     'Keep your back straight and avoid shrugging your shoulder.'
   ],
   'Place your camera to the side (profile view) on the side you are exercising, framing your hips to head, about 2 meters away.',
   12, 3, 5),
  ('arm-curl', 'Arm Curl', 'Shoulder', 'Beginner',
   'Elbow flexion movement (with or without light resistance) that works the biceps and forearm.',
   ARRAY[
     'Stand or sit with your upper arm close to your body.',
     'Slowly bend your elbow, bringing your hand toward your shoulder.',
     'Lower back down with control until your arm is straight.',
     'Keep your upper arm still — only the forearm should move.'
   ],
   'Place your camera to the side (profile view) on the side you are exercising, framing your shoulder, elbow and wrist.',
   12, 3, 5),
  ('neck-posture', 'Neck & Posture Stretch', 'Neck', 'Beginner',
   'Gentle side-to-side head tilt with relaxed, level shoulders.',
   ARRAY[
     'Sit or stand tall with shoulders relaxed, facing the camera.',
     'Slowly tilt your head toward one shoulder. You can alternate sides.',
     'Hold briefly, then return your head to a neutral, upright position.',
     'Keep your shoulders level and still throughout.'
   ],
   'Place your camera facing you at eye level, about 1 meter away, with head and shoulders visible.',
   8, 2, 4)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  body_area = EXCLUDED.body_area,
  difficulty = EXCLUDED.difficulty,
  description = EXCLUDED.description,
  instructions = EXCLUDED.instructions,
  camera_positioning = EXCLUDED.camera_positioning,
  target_reps = EXCLUDED.target_reps,
  target_sets = EXCLUDED.target_sets,
  estimated_duration_min = EXCLUDED.estimated_duration_min;
