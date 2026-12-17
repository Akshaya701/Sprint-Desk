# Design decisions and trade-offs

This is the reasoning behind the choices in the first version. The target is a small team with a modest amount of work, not a large multi-tenant product.

## 1. A clear relational hierarchy

The core relationship is Project → User Story → Task. Each child has one parent, represented by a foreign key. This keeps ownership simple and makes it possible to fetch the full project view without inventing a second hierarchy in the client. A task can optionally point to one team member.

The relationship is intentionally not many-to-many. A task belongs to one story; stories belong to one project. For a first version, moving work between stories can be done by recreating it under the correct parent rather than introducing a more complicated reassignment workflow.

## 2. SQLite and SQLAlchemy

SQLite keeps local setup light and is adequate for the assignment's 3–10 person scenario. SQLAlchemy separates domain code from database-specific SQL and gives the project explicit relationships, constraints and indexes.

The trade-off is concurrency and scale. A single SQLite file is not the right choice for a heavily concurrent hosted service with several API replicas. PostgreSQL would be the natural next step; the ORM makes that transition manageable, but it would still need operational testing and a migration review.

## 3. Explicit API schemas

Pydantic request models validate lengths, status values, date order and other input rules before a database write. Response models keep the public API shape separate from the database model. That separation also makes future changes easier: internal columns can change without automatically changing the API contract.

The current API is deliberately small and action-oriented. It has specific routes for creating children under their parent instead of allowing arbitrary parent IDs in every create operation. That keeps the hierarchy check close to the operation that needs it.

## 4. A persistent background queue

A reminder is a real row in `background_jobs`, not just an `asyncio.create_task()` that disappears if the server restarts. The worker claims one due job by conditionally changing its state. Attempts, run time, lock time and the last error are stored, making retries observable.

There are two reminder paths:

- A scheduled reminder is created when a task receives a due date. It becomes eligible at 09:00 in `APP_TIMEZONE` on that date.
- A teammate can request an immediate reminder from a task card.

Before a notification is written, the worker verifies that the task still exists, is not complete, and (for scheduled reminders) still has the same due date. This prevents a stale reminder from being delivered after a task has changed. A unique key protects notification creation if a worker retries after an uncertain commit.

The trade-off is that the worker currently runs inside the API process. It is a good fit for a small single-instance demonstration, but a production deployment should use a separate worker process and a queue/locking design sized for multiple consumers. SQLite's write-lock behaviour is also a reason to move to PostgreSQL for higher throughput.

## 5. Notifications are in-app only

The workflow ends by storing a notification, which the React UI reads from the API. It does not send email or mobile push messages. That keeps the assignment self-contained and avoids adding a mail provider, delivery credentials and another failure boundary. The queue abstraction leaves room for another job type later.

## 6. Member deactivation instead of deletion

A member can be made inactive, which prevents new task assignments but preserves the record. Keeping the historical assignee is more useful than deleting a person and losing that context. The database still uses `ON DELETE SET NULL` as a safe fallback if a record is removed manually.

## 7. No authentication in this version

Authentication is not part of the assignment's stated functional requirements, so the demo concentrates on the project workflow. Team members are assignment records, not login identities. The application should remain local or behind a trusted network. Before public deployment, add an identity provider, authorization checks, session/token handling and tenant boundaries.

## 8. First-run sample data

The app seeds a small fictional workspace on an empty database by default. This makes the hierarchy, status flow and dashboard visible immediately after startup. Set `SEED_DEMO_DATA=false` to use an empty database. Seed data is created only when the team-member table is empty, so it does not overwrite an existing workspace.

## 9. What was kept out of scope

Sprints, velocity, burndown charts, comments, attachments, audit history, real-time collaboration, drag-and-drop, email delivery and multi-workspace isolation are not included. They are useful next steps, but they would widen the first implementation before the core hierarchy and reminder lifecycle are proven.
