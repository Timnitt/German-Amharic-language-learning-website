# ጀ-አ ቋንቋ ማዕከል - German-Amharic Learning Platform

A free web app that teaches German to Amharic speakers - flashcards, quizzes, grammar lessons and progress tracking, all explained in Amharic.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Try_it-2379ef)](https://german-amharic-language-learning-website.onrender.com)
[![CI](https://github.com/Timnitt/German-Amharic-language-learning-website/actions/workflows/ci.yml/badge.svg)](https://github.com/Timnitt/German-Amharic-language-learning-website/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React](https://img.shields.io/badge/React-18-61dafb)
![Node](https://img.shields.io/badge/Node-22_LTS-339933)

![Home page](docs/screenshots/home.png)

## The problem

Thousands of Amharic speakers move to Germany, Switzerland and Austria every year and need to learn German fast - for work, for integration courses, for daily life. Almost every learning resource out there assumes you already speak English: the textbooks explain German grammar in English, the popular apps translate German to English, the YouTube courses are in English.

If Amharic is your language, that is a double barrier. You are forced to learn through a language you may not know, to reach the one you actually need.

This project removes that middle step. German is explained directly in Amharic - the grammar lessons compare German sentence structure to Amharic sentence structure, every word comes with a Ge'ez-script pronunciation guide, and the whole interface is in Amharic.

## Try it live

**https://german-amharic-language-learning-website.onrender.com**

No signup needed - click **Try Demo** on the login page, or use:

| Email | Password |
|---|---|
| `demo@example.com` | `demo1234` |

Hosted on a free tier, so the first load after a quiet period can take up to a minute while the server wakes up.

## Features

**Learning**
- 1,150+ German words (levels A1-B2, 220+ at B2) across 41 topics with Amharic translations, pronunciation in Ge'ez script and bilingual example sentences - including integration-course topics like job applications, official letters, rental, insurance and doctor visits
- 26 grammar lessons written in Amharic, from A1 to B2 - sentence structure, der/die/das, verb conjugation, Perfekt and Präteritum, Futur I, the imperative, Dativ/Akkusativ, stellen/stehen and legen/liegen, modal and separable verbs, connectors like deshalb and trotzdem, Genitiv, Konjunktiv II, passive voice, relative clauses
- Audio pronunciation: an **አዳምጥ** button on flashcards, daily review and the vocabulary list reads each word (and example sentences) aloud in German using the browser's built-in speech synthesis
- Flashcards with a flip animation - mark each word as known or unknown
- Daily review with spaced repetition (SM-2) - words you get wrong come back sooner, words you know come back later
- Multiple-choice quizzes in both directions (German → Amharic and Amharic → German), generated fresh on every run
- Interface in Amharic, Tigrigna or English: pick the language in the header and the choice is remembered (lesson text and word translations stay Amharic; the Tigrigna strings are a first draft awaiting review by a native speaker)
- Light and dark mode

**Tracking**
- Personal dashboard: words practiced per level, accuracy, hardest words, quiz history
- Daily streaks and a "words due today" count
- Mark lessons as completed and see your progress through all lessons
- Every flashcard answer and quiz result is stored per user
- Works without an account too - practicing is open to everyone, tracking needs a login

## Screenshots

| Flashcards | Quiz | Dashboard |
|---|---|---|
| ![Flashcards](docs/screenshots/flashcard-flipped.png) | ![Quiz](docs/screenshots/quiz.png) | ![Dashboard](docs/screenshots/dashboard.png) |

## Tech stack

| Layer | Choices |
|---|---|
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 4, React Router |
| Backend | Node.js 22, Express, TypeScript, Zod validation |
| Database | Turso (libSQL), auto-migrated and seeded on start, local SQLite fallback for dev |
| Auth | JWT tokens, bcrypt password hashing |
| Testing | Vitest unit tests for spaced repetition, streaks and quiz generation |
| CI | GitHub Actions - typecheck, tests and production build on every push and pull request |
| Hosting | Render, auto-deploys from `main` on every push |

## Architecture

```
├── client/                 # React SPA
│   └── src/
│       ├── pages/          # Home, Lessons, Flashcards, Review, Quiz, Dashboard, Auth
│       ├── components/     # Shared layout, theme toggle
│       ├── AuthContext.tsx # Session state
│       └── api.ts          # Typed fetch client
└── server/                 # Express REST API
    └── src/
        ├── routes/         # auth, vocabulary, quiz, progress, lessons
        ├── db.ts           # Schema and startup migrations
        ├── auth.ts         # JWT middleware
        └── seedData.ts     # Vocabulary + lessons content
```

```mermaid
flowchart LR
    B[Browser<br/>React SPA] -->|/api/* JSON| S[Express API]
    S --> D[(Turso / SQLite)]
    S -->|serves built SPA| B
```

In development, Vite runs the frontend with hot reload and proxies `/api/*` to the Express server. In production there is a single server: Express serves the built React app and the API from one port - one process, one deploy.

## API overview

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | - | Create account, returns JWT |
| POST | `/api/auth/login` | - | Login, returns JWT |
| GET | `/api/auth/me` | ✓ | Current user |
| GET | `/api/vocabulary` | - | List words (`?level=&category=&search=`, optional `&limit=&page=` for pagination) |
| GET | `/api/vocabulary/meta` | - | Levels, categories, counts |
| GET | `/api/quiz` | - | Generate a quiz (`?level=&count=`) |
| POST | `/api/quiz/submit` | ✓ | Save a quiz result |
| GET | `/api/quiz/history` | ✓ | Recent quiz results |
| POST | `/api/progress/review` | ✓ | Record a flashcard answer and schedule the next review |
| GET | `/api/progress/due` | ✓ | Words due for review (`?level=&limit=`) |
| GET | `/api/progress/streak` | ✓ | Current and longest streak, reviews today |
| POST | `/api/progress/lesson-complete` | ✓ | Mark a lesson as completed |
| GET | `/api/progress/lessons` | ✓ | Completed lessons |
| GET | `/api/progress/stats` | ✓ | Dashboard aggregates |
| GET | `/api/lessons` | - | List lessons |
| GET | `/api/lessons/:id` | - | Lesson content |

## Running it locally

Requires Node.js 22 (LTS).

```bash
git clone https://github.com/Timnitt/German-Amharic-language-learning-website.git
cd German-Amharic-language-learning-website
npm install
npm run dev
```

Open http://localhost:5173. The SQLite database is created and seeded automatically - vocabulary, lessons and the demo account included.

Production build:

```bash
npm run build
npm start        # single server on :3001
```

## Running with Docker

```bash
export JWT_SECRET="$(openssl rand -hex 32)"   # at least 32 characters
docker compose up --build
```

Open http://localhost:3001. The SQLite database lives in the `app-data` volume, so progress survives restarts. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `docker-compose.yml` to use Turso instead.

## Testing

```bash
npm run verify   # test hygiene check, typecheck (incl. tests), all tests, build
```

| Where | Tests | What |
|---|---|---|
| `server/test/unit/` | 34 | Pure logic: spaced repetition, streaks, quiz generation, validation, JWT config, seed sync diffing |
| `server/test/api/` | 96 | Every endpoint over HTTP (`supertest` on `createApp()`), asserting status, body and DB rows, plus rate limits and security headers |
| `server/test/db/` | 26 | Migrations from older schemas (rows and ids kept, lesson slugs backfilled), seed-data integrity, and syncing edited seed entries without losing progress |
| `client/test/` | 137 | Vitest + Testing Library in jsdom: the API client, session handling, every page (loading, error and retry, 429 and 401 states), layout menu, theme toggle, error boundary, routing, and the Tigrigna/English translations |

Each server test file runs against its own throwaway SQLite file in the OS temp dir; the suite refuses to start if Turso credentials are set. CI runs the same checks with coverage floors.

So that a green run means something: no `.only`/`.skip`/`.todo` or snapshot tests (`scripts/check-tests.mjs` rejects them), every test must make an assertion, client tests fail on any request they didn't mock, and bug fixes start with a failing test. Don't loosen a test to make it pass. For Claude Code, `.claude/settings.json` adds a Stop hook that runs these checks and blocks finishing while they fail.

## Environment variables

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3001` | Set automatically by the host in production |
| `JWT_SECRET` | dev fallback | **Required in production**: at least 32 characters, or the server refuses to start. A dev fallback is used only outside production |
| `DEMO_PASSWORD` | `demo1234` | Password for the seeded demo account |
| `DATA_DIR` | `server/data` | Where the SQLite file lives |
| `TURSO_DATABASE_URL` | local file | libsql:// URL from Turso dashboard |
| `TURSO_AUTH_TOKEN` | _(none)_ | Auth token from Turso dashboard |
| `CORS_ORIGINS` | `http://localhost:5173` (dev), none (prod) | Comma-separated allowlist of browser origins. Empty in production because the SPA is served from the same origin as the API |

## Roadmap

- [x] Spaced repetition - a daily "words due for review" queue instead of random shuffle
- [x] CI pipeline - typecheck, tests and build on every push and pull request
- [x] Unit tests for the learning logic (spaced repetition, streaks, quiz generation)
- [x] API integration tests, including database migrations
- [x] Tests for the remaining client pages (Flashcards, Review, Dashboard, Vocabulary, Register)
- [ ] Browser end-to-end tests against the real API
- [x] Audio pronunciation for every word (browser text-to-speech, German voice)
- [x] Tigrigna and English interface languages, so the platform serves more of the Horn of Africa community (UI only so far; lesson content is still Amharic)
- [x] Docker setup for one-command self-hosting
- [ ] AI grammar coach - ask questions about any German sentence, answered in Amharic

## Author

Built by **Timnit Gebregergis** - [GitHub](https://github.com/Timnitt) · [LinkedIn](https://www.linkedin.com/in/timnitgebregergis)

If this project is useful to you or someone learning German, a ⭐ on the repo helps others find it.
