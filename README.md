# Sprint Desk — Agile Project Management Tool

A lightweight project workspace for a small team. Sprint Desk keeps work at three clear levels — **Project → User Story → Task** — and gives the team a practical way to plan, assign and move that work forward.

The project is built with React, Tailwind CSS, FastAPI, SQLAlchemy and SQLite. It includes a persistent background-job queue for task reminders, API documentation, tests, database schema notes and deployment instructions.

## What is included

- **Dashboard:** project progress, open/completed/overdue task counts and upcoming due dates.
- **Projects:** create, edit, complete, pause and delete projects; each project can have a custom name and an optional free-form unique label/code (letters, numbers, spaces and symbols).
- **User stories:** describe an outcome, record acceptance criteria, assign priority and story points, and track the story's state.
- **Tasks:** create tasks under a story, assign an active team member, set a due date and priority, and move work across To do, In progress, Blocked and Done.
- **Team:** maintain the small set of people who can own tasks. Members can be deactivated without losing historical task assignments.
- **Notifications:** in-app reminders are created by the background worker and can be marked as read.
- **Background activity:** inspect queued, running, successful and failed reminder jobs, including retry counts.
- **API docs:** interactive Swagger UI at `/docs` and OpenAPI JSON at `/openapi.json`.

A small demo workspace is seeded on first launch so the interface is useful immediately. Set `SEED_DEMO_DATA=false` to start with an empty workspace.

## Quick start

### Option A — Docker Compose

Requirements: Docker Engine and the Docker Compose plugin.

From the repository root:

```bash
docker compose up --build
```

Open:

- Frontend: <http://localhost:8080>
- API documentation: <http://localhost:8000/docs>
- API health: <http://localhost:8000/api/v1/health>

The SQLite file is kept in the named `sprint-desk-data` Docker volume. To stop the services, run `docker compose down`. The database volume remains in place. To remove it as well, use `docker compose down -v` (this deletes the local workspace data).

### Option B — Run the services locally

Requirements: Python 3.11 or newer, Node.js 20 or newer and npm.

**1. Start the backend**

```bash
cd backend
python -m venv .venv
```

Activate the environment:

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source .venv/bin/activate
```

Install and start the API:

```bash
pip install -r requirements-dev.txt
cp .env.example .env       # Windows: copy .env.example .env
uvicorn app.main:app --reload
```

The API creates the database and seeds the example workspace on first startup. For an empty database, set `SEED_DEMO_DATA=false` in `backend/.env` before starting the API.

**2. Start the frontend in a second terminal**

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The frontend uses `http://localhost:8000/api/v1` by default. To point it elsewhere, define `VITE_API_BASE_URL` before building or running Vite.

## Repository layout

```text
agile_project_management_tool/
├── backend/
│   ├── app/
│   │   ├── services/jobs.py       # Persistent reminder queue and worker
│   │   ├── config.py              # Environment settings
│   │   ├── database.py            # SQLAlchemy engine and session handling
│   │   ├── main.py                # FastAPI application and worker lifecycle
│   │   ├── models.py              # SQLAlchemy entities and relationships
│   │   ├── routes.py              # REST endpoints
│   │   ├── schemas.py             # Request/response validation
│   │   └── seed.py                # First-run sample workspace
│   ├── alembic/                   # Database migration history
│   ├── tests/                     # API integration tests
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/             # Shared UI and form components
│   │   ├── api.js                  # Typed-by-convention API client
│   │   ├── App.jsx                 # Workspace screens and application flow
│   │   └── styles.css              # Tailwind layers and app styling
│   ├── Dockerfile
│   └── package.json
├── docs/
│   ├── api-reference.md
│   ├── architecture.md
│   ├── database-schema.md
│   ├── design-decisions.md
│   ├── security.md
│   ├── ai-usage.md
│   └── demo-walkthrough.md
└── docker-compose.yml
```

## Data model at a glance

```text
Project 1 ───── * UserStory 1 ───── * Task
                                      │
                                      └──── 0..1 TeamMember (assignee)

Task due date ──> BackgroundJob ──> Notification
```

Projects own stories; stories own tasks. Deleting a project removes its stories and tasks. Deactivating a team member preserves their name on historical work and prevents new assignments. The job queue and notifications are stored in SQLite alongside the work items.

See [Database schema](docs/database-schema.md) for columns and constraints, and [Architecture](docs/architecture.md) for the request and worker flows.

## Background workflow

When a task is saved with a due date, the API schedules a reminder for 09:00 in the configured `APP_TIMEZONE` on the due date. If the date is already past (or today's reminder time has passed), the job is eligible immediately. A user can also queue an immediate reminder from a task card.

The worker claims due jobs from the `background_jobs` table, creates an in-app notification and marks the job as successful. Failed jobs are retried with bounded exponential backoff (5, 10 seconds, then a terminal failure after the configured maximum attempts). A unique deduplication key prevents the same scheduled reminder from producing duplicate notifications. Stale `running` jobs are recovered after the configured lock timeout.

This is an in-app notification workflow; it does not send email or push notifications. See [Design decisions](docs/design-decisions.md) for the trade-offs.

## Tests

From `backend/` with the virtual environment active:

```bash
pip install -r requirements-dev.txt
pytest -q
```

The integration tests cover the main hierarchy flow, member assignment, task status changes, validation, missing resources, completion timestamps and reminder-job creation.

## Documentation and submission checklist

- [x] GitHub-ready repository structure
- [x] README and setup instructions
- [x] Project overview and architecture notes
- [x] API documentation
- [x] Documented database schema
- [x] Design decisions and trade-offs
- [x] Security considerations
- [x] Brief AI usage note
- [x] Future improvements section
- [x] Optional demo walkthrough outline

See [Assignment coverage map](docs/assignment-coverage.md) for a direct mapping from each assignment requirement to the implementation.

Before submission, create a repository on GitHub, push this folder, and add your own demo recording/link if you decide to include one. Do not commit `.env`, local databases or API secrets.

## What I would improve with more time

1. Add authentication (OAuth2/OIDC or managed identity) and project-level role-based access control.
2. Move background jobs to a separate worker process and use PostgreSQL for multi-instance deployments.
3. Add sprint planning, backlog ordering, velocity and burndown reports.
4. Add activity history and audit events for changes to projects, stories and tasks.
5. Add richer filtering, pagination and keyboard-accessible drag-and-drop for the task board.
6. Add automated browser tests and a CI pipeline that runs formatting, type checks, tests and production builds on every pull request.

## License

MIT. See [LICENSE](LICENSE).
