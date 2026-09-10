# Physio AI — AI-Powered Physiotherapy Coach

Real-time AI-powered physiotherapy guidance using nothing more than a laptop or phone camera. No wearables, no specialized sensors.

> **Healthcare disclaimer:** Physio AI provides exercise guidance and movement feedback. It is **not** a substitute for professional medical or physiotherapy advice. Always consult a qualified physiotherapist or healthcare professional for diagnosis and personalized care. Stop immediately if you experience pain.

---

## 1. Project overview

Physio AI lets a patient pick a physiotherapy exercise, see live camera + skeleton overlay tracking, get automatic rep counting and a transparent form score, receive real-time text/voice corrections, and track progress over time on a dashboard.

## 2. Features

- Real-time, on-device pose detection (MediaPipe Tasks Vision / BlazePose) — 33 body landmarks
- Joint-angle calculation and a reusable, config-driven exercise engine
- State-machine repetition counter (prevents jitter/duplicate/partial-rep counting)
- Transparent form scoring: Range of Motion 40% / Joint Alignment 30% / Movement Control 20% / Stability 10%
- Real-time text feedback + optional debounced voice feedback (Web Speech API)
- 6 starter exercises: Knee Extension, Leg Raise, Squat/Sit-to-Stand, Shoulder Raise, Arm Curl, Neck & Posture
- Exercise library with body-area filtering, per-exercise instructions and camera positioning
- Rule-based personalized plan generator
- Patient dashboard with charts (form accuracy over time, reps per day), recent sessions, recommendations
- JWT authentication (register/login/logout, protected routes), bcrypt password hashing
- PostgreSQL schema for users, exercises, sessions, reps, form-score breakdown, progress, plans
- **Demo mode**: the frontend runs fully standalone (with realistic sample data) if no backend/database is configured
- Error handling for camera permission denial, no camera, no person detected, multiple people, model load failure
- Responsive layout, including the live exercise screen

## 3. Architecture

```
Camera → Video Frames → Pose Detection (on-device) → Body Landmarks →
Joint Angle Calculation → Movement Analysis → Exercise State Machine →
Form Evaluation → Rep Counter → Score Engine → Real-Time Feedback → Session Analytics
```

Pose detection and all exercise analysis run **in the browser** (client-side). Only workout **metrics** (reps, form scores, duration) are sent to the backend for storage — raw video is never uploaded.

For the MVP, `exercise_sessions` and `rep_records` are the persistence source of truth. Dashboard progress is derived from those records at read time. The `form_scores` and `progress` tables remain reserved for a future detailed analytics/materialized-summary layer and are intentionally not written by the current application.

```
physio-ai/
├── client/                # React + TypeScript + Vite + Tailwind
│   └── src/
│       ├── components/    # Navbar, Footer, SkeletonOverlay, cards, etc.
│       ├── pages/         # Landing, Login, Register, Library, Detail, LiveExercise, Dashboard, Plan
│       ├── hooks/         # useCamera, usePoseDetection, useSpeech
│       ├── exercises/     # THE AI ENGINE: poseUtils, repCounter, formScore, exerciseEngine, library
│       ├── services/      # api.ts (axios), auth.ts (with demo-mode fallback)
│       ├── context/       # AuthContext
│       └── types/         # pose.ts, exercise.ts
├── server/                 # Node + Express + TypeScript
│   └── src/
│       ├── routes/, controllers/, middleware/, config/, utils/
├── database/
│   ├── schema.sql
│   └── seed.sql
├── .env.example
└── package.json            # npm workspaces root
```

## 4. Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Axios
- **AI/Computer Vision:** `@mediapipe/tasks-vision` (PoseLandmarker, runs via WASM/WebGL in-browser)
- **Backend:** Node.js, Express, TypeScript, Zod validation
- **Database:** PostgreSQL (`pg` driver)
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs` password hashing

## 5. Installation

Requires Node.js 18+ and npm 9+.

```bash
git clone <this project>
cd physio-ai
npm install            # installs root + client + server workspaces
cp .env.example .env
cp client/.env.example client/.env
```

## 6. Environment variables

See `.env.example` at the project root for the full list (server port, `DATABASE_URL`, `JWT_SECRET`, etc.) and `client/.env.example` for the frontend (`VITE_API_URL`, `VITE_DEMO_MODE`).

The optional `AI_API_KEY` variable is **not required** — all pose detection, joint-angle math, rep counting and form scoring run locally in the browser with no external API key. It's included only as a placeholder if you later want to wire in an optional hosted-LLM feature (e.g. turning session stats into a natural-language coaching summary); the app works fully without it.

## 7. Database setup

1. Create a PostgreSQL database and user matching your `DATABASE_URL`.
2. Run the migration script, which applies `database/schema.sql` then `database/seed.sql`:

```bash
npm run db:migrate
```

## 8. Running the frontend

```bash
npm run dev:client
```

Runs at `http://localhost:5173`. If `client/.env` has no `VITE_API_URL` set, the app runs in **demo mode**: login/register work locally, and the dashboard shows realistic sample data — the full camera + AI exercise flow works regardless, since it's entirely client-side.

## 9. Running the backend

```bash
npm run dev:server
```

Runs at `http://localhost:4000`. Requires `DATABASE_URL` to persist accounts/sessions; without it, the API still boots and returns `503` with a clear message on data-writing endpoints (auth stays demo-only on the frontend).

## 10. AI / pose detection explanation

`usePoseDetection` loads `PoseLandmarker` from `@mediapipe/tasks-vision` once (WASM + model download from Google's CDN), then `detect(video, timestampMs)` is called every animation frame. It returns up to 33 normalized `{x, y, z, visibility}` landmarks for the most visible person. `numPoses: 2` is used purely so the app can detect and warn about a second person in frame.

## 11. Exercise engine explanation

Each exercise is one `ExerciseDefinition` object (`client/src/exercises/library.ts`) describing: required landmarks, the angle(s) to track, start/end angle thresholds, minimum movement delta, form rules (each a pure function + message + weight), target reps/sets, and camera positioning guidance.

`ExerciseEngine` (`exerciseEngine.ts`) is instantiated once per session and, per frame:
1. Checks pose usability (`poseUtils.isPoseUsable`) using landmark visibility.
2. Computes joint angles (`poseUtils.computeAngles`) and smooths the primary angle (EMA).
3. Feeds the smoothed angle into `RepCounter`, a `idle → start → moving → end → start (+1 rep)` state machine with confirm-frame debouncing and a minimum-movement-delta guard, so partial or jittery motion never increments the count.
4. On rep completion, `formScore.scoreRep` computes a weighted 0–100 score (Range of Motion 40 / Alignment 30 / Control 20 / Stability 10) from the angle samples collected during that rep plus any triggered `formRules`.
5. Produces debounced text feedback (and optionally speech) — never more than roughly once every 3.5s outside of rep-completion moments.

## 12. Adding a new exercise

Add one object to the `EXERCISES` array in `client/src/exercises/library.ts`: landmarks, angle definition(s), start/end thresholds, form rules, camera positioning, and targets. No other engine code needs to change — this is the reusable architecture requested.

## 13. Deployment instructions

- **Frontend:** `npm run build --workspace client` → deploy `client/dist` to any static host (Vercel, Netlify, S3+CloudFront). Set `VITE_API_URL` at build time to point at your deployed API.
- **Backend:** `npm run build --workspace server` → run `node server/dist/server.js` on any Node host (Render, Fly.io, Railway, EC2). Set all `.env` variables, especially a strong `JWT_SECRET` and a managed Postgres `DATABASE_URL`.
- **Database:** any managed PostgreSQL (RDS, Supabase, Neon, Railway). Run `npm run db:migrate` once against it.
- Configure CORS via `CLIENT_ORIGIN` to your deployed frontend origin.

## 14. Troubleshooting

| Issue | Fix |
|---|---|
| "Camera permission is required" | Allow camera access in the browser's site settings and reload. |
| "No person detected" | Move into frame per the exercise's camera positioning instructions; improve lighting. |
| Pose model won't load | Check internet connectivity — the model + WASM runtime load from a CDN on first use. |
| Backend 503 on register/login/dashboard | `DATABASE_URL` isn't set — either configure PostgreSQL or continue using the frontend in demo mode. |
| CORS errors | Ensure `CLIENT_ORIGIN` in the server `.env` matches the frontend's actual origin. |

## 15. Healthcare disclaimer

Physio AI provides exercise guidance, movement feedback, and progress tracking. It does not diagnose injuries, guarantee recovery outcomes, or replace a licensed physiotherapist. Always consult a qualified healthcare professional for diagnosis and a personalized treatment plan.
