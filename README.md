# Physio AI

A web app that watches you exercise through your webcam, counts your reps, and tells you what to correct. The pose detection runs in your browser, so video never leaves your device.

**Live demo:** _TODO: add the Netlify link here_

<!-- TODO: add screenshots here, for example:
![Live session](docs/live-session.png)
![Dashboard](docs/dashboard.png)
-->

> **Medical disclaimer.** Physio AI is a student portfolio project. It gives general exercise guidance and is not a medical device. It does not diagnose, treat or replace a physiotherapist or doctor. The exercises, thresholds and scores have **not been reviewed by a physiotherapist** and have not been clinically tested. Stop if anything hurts. If you have severe pain, numbness or sudden weakness, seek medical care.

## Features

- **Six exercises**: knee extension, straight leg raise, squat, shoulder raise, arm curl and neck tilt, each with a left/right choice where it matters
- **Live tracking**: skeleton overlay, rep counting, on-screen corrections and optional voice
- **Sets** with a rest timer that starts the next set for you
- **Form score** for every rep, with the reasons behind it
- **Dashboard** with charts, a daily streak and recent sessions, using your own timezone
- **Session history** down to each rep, and **saved plans** you can open, rename and delete
- **Nothing lost when saving fails**: the session is kept on the device and can be sent again without creating a duplicate
- **Assistant** that answers from the exercise catalogue, or through an AI model if you add an API key. Warning signs such as severe pain always get a fixed "stop and seek medical care" reply
- **Demo mode** without any server: data stays in your browser, with optional sample data that is clearly labelled

## Architecture

```
Browser                                                       Server
──────────────────────────────────────────────                ─────────────────────
Webcam → MediaPipe (33 landmarks) → ExerciseEngine            Express API
                                      │ stabilize landmarks     │ JWT auth, Zod validation
                                      │ correct aspect ratio    │ rate limiting
                                      │ measure angles          ▼
                                      │ count reps            PostgreSQL
                                      │ score and correct       users, sessions,
                                      ▼                         reps, plans, exercises
                        React screens ── reps and scores ──▶
```

Only results (reps, scores, duration) are sent to the server.

| Folder | Contents |
|---|---|
| `client/src/exercises` | The engine: angles, rep counter, scoring, exercise library |
| `client/src/pages`, `components`, `hooks` | The React app |
| `client/src/services` | API calls, demo-mode storage, unsaved sessions |
| `server/src` | Express routes, controllers and middleware |
| `database` | `schema.sql` and `seed.sql`, both safe to re-run |

**Stack:** React 18, TypeScript, Vite, Tailwind CSS, Recharts, MediaPipe Tasks Vision · Node.js, Express, Zod, PostgreSQL · Vitest, Testing Library, Supertest, GitHub Actions

### How a rep is judged

1. **Angles.** MediaPipe divides x by the video width and y by its height. On a 16:9 video that bends every angle, so x is first multiplied by width / height.
2. **Counting.** A state machine goes `start → moving → end → start`. A rep counts on the return to the start, and each change must hold for three frames, so half reps and jitter do not count.
3. **Depth and range** are judged on the highest or lowest angle of the whole rep. **Posture** (a bent knee, a swinging arm, a shrug) is judged only while moving, and must last five frames.
4. **Score:** range of motion 40%, joint alignment 30%, movement control 20%, stability 10%.

If tracking is lost for more than a second, or you pause, the unfinished rep is dropped rather than guessed.

### Adding an exercise

Add one object to `client/src/exercises/library.ts`, the matching row to `database/seed.sql`, and a pose to `client/src/exercises/exercises.test.ts`. The tests fail if any of the three is missing.

## Setup

You need Node.js 22.12 or newer. PostgreSQL is only needed for the full version.

### Demo mode, no database

```bash
npm install
npm run dev:client      # http://localhost:5173
```

Any email and password will log you in.

### Full version

```bash
npm install
cp .env.example .env                  # set DATABASE_URL and JWT_SECRET
cp client/.env.example client/.env    # set VITE_API_URL=http://localhost:4000/api
npm run db:migrate
npm run dev:server      # http://localhost:4000
npm run dev:client      # in a second terminal
```

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | server | PostgreSQL connection string |
| `JWT_SECRET` | server | Signs logins. In production it must be random and at least 32 characters, or the server refuses to start |
| `CLIENT_ORIGIN` | server | Address of the client, for CORS. Separate several with commas |
| `TRUST_PROXY_HOPS` | server | Number of proxies in front of the server. Default: 0 in development, 1 in production |
| `PORT`, `JWT_EXPIRES_IN` | server | Default to `4000` and `7d` |
| `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS` | server | Optional OpenAI key, model (default `gpt-6-luna`) and timeout |
| `VITE_API_URL` | client, at build time | API address ending in `/api`. Without it the client runs in demo mode |
| `VITE_DEMO_MODE` | client, at build time | `true` forces demo mode |

## Tests

```bash
npm run lint
npm run typecheck
npm run build
npm run test --workspace client

# The API tests need their own PostgreSQL database. It is WIPED on every run,
# so its name must contain "test".
TEST_DATABASE_URL=postgres://user:password@localhost:5432/physio_ai_test npm run test --workspace server
```

In PowerShell, set the variable first: `$env:TEST_DATABASE_URL = "postgres://..."`.

- **Engine tests** build landmarks from known joint angles and play perfect, short, partial, jittery and interrupted reps of every exercise.
- **Screen tests** run the live session with a fake camera: canvas size, paused time, saving, retrying and sets.
- **API tests** cover accounts, sessions, plans, progress, the assistant, and one user being unable to reach another's data.

GitHub Actions runs lint, type-check, tests and build on every push, with a real PostgreSQL service.

## API

All routes start with `/api`. Everything except health, register, login and exercises needs an `Authorization: Bearer <token>` header.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Status, and the client address the server sees |
| POST | `/auth/register`, `/auth/login` | Returns a token and the user |
| GET | `/auth/me` | The current user |
| GET | `/exercises`, `/exercises/:id` | The catalogue, read-only |
| POST | `/sessions` | Save a session. Sending the same `id` again is safe |
| GET | `/sessions?limit=&offset=` | History, newest first |
| GET | `/sessions/:id` | One session with every rep |
| GET | `/progress?tz=Asia/Kolkata` | Dashboard numbers, grouped by day in that timezone |
| GET, POST | `/plans` | List or create plans |
| GET, PUT, DELETE | `/plans/:id` | Open, rename or delete a plan |
| POST | `/chat` | Ask the assistant |

## Deployment

### 1. API and database (Render)

`render.yaml` describes both.

1. In Render, choose **New → Blueprint** and select this repository.
2. When asked, enter `CLIENT_ORIGIN`. If you do not have the Netlify address yet, enter `http://localhost:5173` and change it in step 3. Leave `AI_API_KEY` empty if you do not want an AI model.
3. After the deploy, open `https://<your-api>/api/health`. `databaseConfigured` should be `true`.
4. Compare `clientIp` on that page with your real address (search the web for "what is my IP"). If they differ, change `TRUST_PROXY_HOPS` until they match. Otherwise the rate limiter treats all visitors as one person.

On any other Node host:

- Build: `npm ci --include=dev && npm run build:server`
- Start: `npm run db:migrate:prod && npm start`
- Variables: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN`, `TRUST_PROXY_HOPS`. Some database providers need `?sslmode=require` at the end of `DATABASE_URL`.

### 2. Client (Netlify)

1. Choose **Add new project → Import an existing project** and select this repository. `netlify.toml` sets the build command, the folder and the single-page-app redirect.
2. Add the environment variable `VITE_API_URL` = `https://<your-api>/api`, then deploy. Without it you publish the demo version.

### 3. Connect them

Set `CLIENT_ORIGIN` on the API to the Netlify address, without a slash at the end, and redeploy the API.

On Render's free plan the API sleeps after 15 minutes without traffic and needs about a minute to wake up, and a free database expires after 30 days.

## Limitations

- The camera sees two dimensions. Angles are only right when you move side-on to it (front-on for the neck exercise), as the instructions ask.
- The thresholds are engineering choices, tested with synthetic poses. There is no measured accuracy on real people. The exercises have not yet been checked on a live webcam with a person either.
- Six exercises, in four body areas. None are "Advanced".
- One person at a time. Loose clothing, poor light or hidden joints reduce tracking.
- The pose model and its runtime load from public CDNs, so the first session needs internet access.
- There is no password reset or email verification. The login token is kept in `localStorage`, which a cross-site-scripting bug could expose.
- Rate limits are kept in memory, so they only work with a single server instance.
- The warning-sign check in the assistant matches English phrases. It cannot recognise every description.
