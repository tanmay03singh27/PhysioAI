-- Seed the exercises catalog to match the client-side library ids/names.
INSERT INTO exercises (id, name, body_area, difficulty, description, target_reps, target_sets, estimated_duration_min) VALUES
  ('knee-extension', 'Knee Extension', 'Knee', 'Beginner', 'Seated knee-strengthening extension movement.', 12, 3, 6),
  ('leg-raise', 'Straight Leg Raise', 'Hip', 'Beginner', 'Hip flexor and quadriceps strengthening leg raise.', 10, 3, 5),
  ('squat', 'Squat / Sit-to-Stand', 'Knee', 'Intermediate', 'Functional lower-body sit-to-stand movement.', 10, 3, 6),
  ('shoulder-raise', 'Shoulder Raise', 'Shoulder', 'Beginner', 'Frontal arm raise for shoulder mobility.', 12, 3, 5),
  ('arm-curl', 'Arm Curl', 'Shoulder', 'Beginner', 'Elbow flexion movement for bicep strength.', 12, 3, 5),
  ('neck-posture', 'Neck & Posture Stretch', 'Neck', 'Beginner', 'Gentle neck tilt and posture exercise.', 8, 2, 4)
ON CONFLICT (id) DO NOTHING;
