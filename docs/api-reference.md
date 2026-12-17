# API reference

Base path: `/api/v1` · Content type: `application/json` · Interactive contract: `/docs`.

Successful create operations return `201 Created`; updates return `200 OK`; deletes return `204 No Content`. Validation failures return `422`, missing resources return `404`, conflicting unique values return `409`, and immediate reminder requests return `202 Accepted` because a worker processes them asynchronously.

## System and dashboard

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness check |
| `GET` | `/dashboard` | Workspace counts, project summaries, upcoming tasks and recent notifications |

## Projects

| Method | Path | Description |
|---|---|---|
| `GET` | `/projects` | List projects with story/task counts and progress |
| `POST` | `/projects` | Create a project; key may be supplied or generated |
| `GET` | `/projects/{project_id}` | Project detail with nested stories and tasks |
| `PATCH` | `/projects/{project_id}` | Update name, key, description, status or dates |
| `DELETE` | `/projects/{project_id}` | Delete project and its story/task hierarchy |
| `POST` | `/projects/{project_id}/stories` | Add a user story to the project |

### Example — create a project

```json
{
  "name": "Mobile app launch",
  "description": "Prepare the first release for a small group of users.",
  "status": "active",
  "start_date": "2026-12-17",
  "target_date": "2027-02-15"
}
```

The server generates a short key from the project name if no label/code is provided. A custom label can contain letters, numbers, spaces and symbols (up to 60 characters). Labels are unique; if an automatically generated label is already in use, a suffix is added.

## User stories

| Method | Path | Description |
|---|---|---|
| `PATCH` | `/stories/{story_id}` | Update story title, description, acceptance criteria, priority, status, points or position |
| `DELETE` | `/stories/{story_id}` | Delete the story and its tasks |
| `POST` | `/stories/{story_id}/tasks` | Add a task under the story |

### Example — create a story

```json
{
  "title": "As a customer, I can reset my password",
  "description": "A user who cannot sign in can request a reset link.",
  "acceptance_criteria": "The reset link expires and can only be used once.",
  "priority": "high",
  "status": "backlog",
  "story_points": 5
}
```

## Tasks

| Method | Path | Description |
|---|---|---|
| `PATCH` | `/tasks/{task_id}` | Update task details, status, priority, assignee, due date or position |
| `DELETE` | `/tasks/{task_id}` | Delete a task |
| `POST` | `/tasks/{task_id}/remind` | Queue an immediate in-app reminder; returns a job record |

### Example — create a task

```json
{
  "title": "Build password reset form",
  "description": "Include validation and a clear confirmation state.",
  "status": "todo",
  "priority": "medium",
  "assignee_id": 2,
  "due_date": "2027-01-12"
}
```

`assignee_id` and `due_date` may be `null`. Only active team members can be assigned to a new or updated task. A task due date schedules a reminder at 09:00 in `APP_TIMEZONE` on that date.

## Team

| Method | Path | Description |
|---|---|---|
| `GET` | `/members?include_inactive=false` | List active team members (set true to include inactive members) |
| `POST` | `/members` | Add a member; email must be unique |
| `PATCH` | `/members/{member_id}` | Update display name, avatar colour or active state |

### Example — add a member

```json
{
  "name": "Sam Taylor",
  "email": "sam@example.com",
  "color": "#8B7CF6"
}
```

## Notifications and background jobs

| Method | Path | Description |
|---|---|---|
| `GET` | `/notifications?unread_only=false&limit=50` | List notifications, newest first; limit is 1–100 |
| `PATCH` | `/notifications/{notification_id}/read` | Mark one notification as read |
| `POST` | `/notifications/read-all` | Mark all unread notifications as read |
| `GET` | `/jobs?limit=20` | Inspect recent jobs and retry state; limit is 1–100 |

## Status values

| Resource | Field | Allowed values |
|---|---|---|
| Project | `status` | `active`, `on_hold`, `completed` |
| User story | `status` | `backlog`, `ready`, `in_progress`, `done` |
| Task | `status` | `todo`, `in_progress`, `blocked`, `done` |
| Story / Task | `priority` | `low`, `medium`, `high`, `critical` |
| Background job | `status` | `queued`, `running`, `succeeded`, `failed` |

## Error format

FastAPI returns a `detail` field. Validation errors include field locations and messages; application-level errors use a short explanatory string.

```json
{
  "detail": "Assignee does not exist or is inactive."
}
```

No endpoint in this version authenticates a caller. This is intentional for a local assignment demo, not an assertion that the API is safe to expose publicly. Review [Security considerations](security.md) before deployment.
