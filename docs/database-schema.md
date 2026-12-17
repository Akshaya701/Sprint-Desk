# Database schema

The schema is relational and intentionally small. Primary keys are integer IDs. Timestamps are stored as UTC values (naive `datetime` objects for SQLite compatibility); task and project due dates are calendar dates.

## Relationship overview

```mermaid
erDiagram
    PROJECT ||--o{ USER_STORY : contains
    USER_STORY ||--o{ TASK : breaks_into
    TEAM_MEMBER o|--o{ TASK : assigned_to
    TEAM_MEMBER o|--o{ NOTIFICATION : receives
    PROJECT {
      int id PK
      string name
      string key UK
      string status
    }
    USER_STORY {
      int id PK
      int project_id FK
      string title
      string status
      int story_points
    }
    TASK {
      int id PK
      int story_id FK
      int assignee_id FK
      string title
      string status
      date due_date
    }
    TEAM_MEMBER {
      int id PK
      string name
      string email UK
      boolean active
    }
    BACKGROUND_JOB {
      int id PK
      string job_type
      string status
      datetime run_at
      int attempts
      string dedupe_key UK
    }
    NOTIFICATION {
      int id PK
      int member_id FK
      string title
      datetime read_at
      string dedupe_key UK
    }
```

## Tables

### `projects`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `name` | String(120) | Required project name |
| `key` | String(60) | Required, unique project label/code; accepts free-form text and is indexed |
| `description` | Text | Optional description, empty string by default |
| `status` | String(20) | `active`, `on_hold` or `completed` |
| `start_date` | Date | Optional |
| `target_date` | Date | Optional; cannot precede `start_date` |
| `created_at` | DateTime | Creation timestamp |
| `updated_at` | DateTime | Updated on ORM modifications |

### `user_stories`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `project_id` | Integer | Required FK to `projects.id`; cascade on project delete |
| `title` | String(160) | Required |
| `description` | Text | Optional user need/context |
| `acceptance_criteria` | Text | Optional acceptance notes |
| `priority` | String(20) | `low`, `medium`, `high` or `critical` |
| `status` | String(20) | `backlog`, `ready`, `in_progress` or `done` |
| `story_points` | Integer | Optional estimate, 1–100 when supplied |
| `position` | Integer | Sort position |
| `created_at`, `updated_at` | DateTime | Audit timestamps |

An index on `(project_id, status)` supports project-level story filtering.

### `tasks`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `story_id` | Integer | Required FK to `user_stories.id`; cascade on story delete |
| `title` | String(160) | Required |
| `description` | Text | Optional implementation notes |
| `status` | String(20) | `todo`, `in_progress`, `blocked` or `done` |
| `priority` | String(20) | `low`, `medium`, `high` or `critical` |
| `assignee_id` | Integer | Nullable FK to `team_members.id`; set null if member is deleted |
| `due_date` | Date | Optional calendar due date |
| `position` | Integer | Sort position |
| `created_at`, `updated_at` | DateTime | Audit timestamps |
| `completed_at` | DateTime | Set when status becomes `done`; cleared if reopened |

Indexes cover `(story_id, status)`, `(due_date, status)`, `story_id`, `assignee_id` and `due_date`.

### `team_members`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `name` | String(80) | Required display name |
| `email` | String(160) | Required, unique and indexed |
| `color` | String(7) | Hex colour used for the avatar |
| `active` | Boolean | Deactivated members cannot receive new assignments |
| `created_at` | DateTime | Creation timestamp |

Members are deactivated rather than physically deleted through the UI, which preserves task ownership history.

### `background_jobs`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `job_type` | String(60) | Currently `task_due_reminder` or `task_manual_reminder` |
| `payload` | Text | JSON payload containing the task ID and optional scheduled date |
| `status` | String(20) | `queued`, `running`, `succeeded` or `failed` |
| `attempts` | Integer | Number of claims/attempts |
| `max_attempts` | Integer | Retry ceiling; defaults to 3 |
| `run_at` | DateTime | Earliest time the job can run; indexed |
| `locked_at` | DateTime | Claim timestamp used for stale-job recovery |
| `last_error` | Text | Most recent processing error, if any |
| `dedupe_key` | String(180) | Nullable unique key for idempotent enqueue |
| `created_at`, `finished_at` | DateTime | Lifecycle timestamps |

An index on `(status, run_at)` supports the worker's due-job query.

### `notifications`

| Column | Type | Rules / purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `member_id` | Integer | Nullable FK to `team_members.id`; set null if the member is deleted |
| `title` | String(140) | Required short heading |
| `message` | Text | Required in-app message |
| `kind` | String(30) | `due_reminder` or `reminder` |
| `read_at` | DateTime | Null until marked as read |
| `dedupe_key` | String(180) | Nullable unique key shared with the originating job |
| `created_at` | DateTime | Creation timestamp; indexed |

## Delete and update behaviour

- Deleting a project cascades to its stories and tasks.
- Deleting a story cascades to its tasks.
- A deleted team member is removed from task assignment and notification recipient references (`SET NULL`). The UI instead offers deactivation to preserve the member record.
- A task status change to `done` records `completed_at`; reopening the task clears it.
- Changing a task due date makes the old scheduled reminder obsolete when it is processed. The new due date receives its own deduplication key.

The initial migration is in `backend/alembic/versions/0001_initial_schema.py`. The application also runs `metadata.create_all()` at startup so a fresh local database can be started without a separate migration command. For future schema changes, add and review Alembic migrations rather than relying on `create_all()` to alter existing tables.
