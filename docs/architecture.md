# Architecture and project overview

## Purpose

Sprint Desk is a small-team work tracker. It deliberately keeps the hierarchy visible: a project represents a body of work, a user story captures an outcome, and tasks are the pieces a teammate can pick up and complete. The first version is designed for a single small workspace rather than a multi-tenant SaaS deployment.

## High-level shape

```mermaid
flowchart LR
    Browser[React + Tailwind UI] -->|HTTP / JSON| API[FastAPI REST API]
    API --> ORM[SQLAlchemy]
    ORM --> DB[(SQLite)]
    API --> Queue[(background_jobs table)]
    Worker[Async worker loop] -->|claim due job| Queue
    Worker -->|create notification| DB
    Browser -->|read notifications / job state| API
```

The frontend is a single-page React application. It talks to the backend through a small fetch wrapper in `frontend/src/api.js`; backend routes are grouped under `/api/v1`. The API validates request bodies with Pydantic, uses SQLAlchemy for persistence and returns explicit response schemas.

SQLite is sufficient for the scale in the assignment (roughly 3–10 teammates). Foreign keys are enabled on each SQLite connection. The schema is represented by SQLAlchemy models and an initial Alembic migration.

## Main request flow

1. A teammate creates a project.
2. The project receives a unique custom label/code (or a generated short key when none is supplied) and is stored in `projects`. The label is free-form text up to 60 characters, so teams can use names, numbers or mixed identifiers.
3. User stories are created under the project and stored with `project_id`.
4. Tasks are created under a story and stored with `story_id`; `assignee_id` optionally points to a team member.
5. The dashboard and project detail endpoints load the hierarchy and calculate summary counts.
6. When work changes, the API updates the relevant row and returns the refreshed resource.

The foreign-key path makes the hierarchy explicit in both the schema and the API. The UI also shows the parent story on every task card, so a task does not become detached from its purpose while viewed on the board.

## Background reminder flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as FastAPI
    participant DB as SQLite
    participant W as Background worker

    UI->>API: Create/update task with due date
    API->>DB: Save task + queued reminder job
    API-->>UI: Return task
    loop Poll while API is running
        W->>DB: Claim one due queued job
        DB-->>W: Job payload + attempt count
        W->>DB: Read task and check current state/date
        alt Task is still eligible
            W->>DB: Insert notification (deduplicated)
            W->>DB: Mark job succeeded
        else Task is done or date changed
            W->>DB: Mark obsolete job succeeded
        end
    end
    UI->>API: Read notifications / jobs
    API->>DB: Query current state
    API-->>UI: Notification and job records
```

The worker is started and stopped with the FastAPI application lifespan. It polls the persistent queue and offloads synchronous SQLAlchemy work to a thread so a short database operation does not hold the event loop. A job is claimed with a conditional update from `queued` to `running`; only the process that changes that row owns the claim.

If processing fails, the attempt count is retained and the job is put back in the queue with a short exponential backoff. Once the maximum number of attempts is reached, the job becomes `failed` and remains visible through the job-status endpoint. A lock timestamp lets the worker recover jobs left in `running` after a process stop.

The job handler checks the task immediately before creating a notification. If the task has been completed or its due date has changed, the old reminder is treated as obsolete. A unique deduplication key protects notification creation from duplicate execution.

## Main backend modules

| Module | Responsibility |
|---|---|
| `app/main.py` | FastAPI construction, CORS/security headers and worker lifecycle |
| `app/config.py` | Environment-backed settings |
| `app/database.py` | Engine, session dependency and SQLite foreign-key setup |
| `app/models.py` | Relational entities, constraints and indexes |
| `app/schemas.py` | Input validation and API response contracts |
| `app/routes.py` | REST operations, relationship checks and response assembly |
| `app/services/jobs.py` | Scheduling, claiming, retries and reminder processing |
| `app/seed.py` | Optional first-run sample data |

## Frontend composition

The UI has four workspace areas: Overview, Projects, Team and Notifications. Project detail keeps story cards separate from the task board, while each task card carries its story label. Form components are shared for project, story, task and member creation. The API wrapper centralises JSON encoding, error handling and the base URL so page components do not have to repeat request boilerplate.

## Operational assumptions

- One API process and one worker loop are expected for the SQLite assignment setup.
- All API timestamps are stored as naive UTC values; the reminder's scheduled clock time is calculated using `APP_TIMEZONE`.
- Dates on tasks are calendar dates, not precise timestamps.
- The workspace currently has no authentication. It should be kept local or behind a trusted network until an identity and authorization layer is added.
- Email and push transport are outside this implementation; reminders appear in the application inbox.
