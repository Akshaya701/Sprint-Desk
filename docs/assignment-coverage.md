# Assignment coverage map

This page maps the items in the Full-Stack Intern Assignment to the part of the repository where they are implemented or documented.

| Assignment requirement | Where to review |
|---|---|
| Frontend application | `frontend/src/App.jsx`, `frontend/src/components/`, `frontend/src/styles.css` |
| Backend APIs | `backend/app/main.py`, `backend/app/routes.py`, interactive `/docs` |
| Persistent storage | `backend/app/database.py`, SQLite database configured by `DATABASE_URL` |
| Project → User Story → Task hierarchy | `backend/app/models.py`, `docs/database-schema.md` |
| Create, view, update and organize work | Project/story/task routes and the Overview, Projects and task-board screens |
| Asynchronous/background workflow | `backend/app/services/jobs.py`, Notifications screen, `docs/architecture.md` |
| Failure handling and retries | `BackgroundJob` attempts, backoff, stale-job recovery and `test_failed_job_is_retained_for_retry` |
| API documentation | `docs/api-reference.md` and FastAPI Swagger UI at `/docs` |
| README and project overview | `README.md` |
| Architecture notes | `docs/architecture.md` |
| Documented database schema | `docs/database-schema.md` |
| Design decisions and trade-offs | `docs/design-decisions.md` |
| Security considerations | `docs/security.md` |
| AI usage note | `docs/ai-usage.md` |
| Future improvements | Final section of `README.md` |
| GitHub submission support | Repository structure, `.gitignore`, and `.github/workflows/ci.yml` |
| Optional demo walkthrough | `docs/demo-walkthrough.md` |

## Evidence to show in a review

1. Open a project and point out the nested story/task structure.
2. Create and update a story and task; assign a team member and move a task between states.
3. Set a due date or request an immediate reminder, then show the job row and generated notification.
4. Open `/docs` and show the REST contract.
5. Run `cd backend && pytest -q` and show the integration-test result.
