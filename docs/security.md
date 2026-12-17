# Security considerations

## Current protections

- Pydantic validates request shapes, field lengths, enumerated statuses, colour values, date ranges and numeric bounds.
- SQLAlchemy parameterizes database operations; user-supplied values are not interpolated into SQL strings.
- SQLite foreign-key enforcement is enabled for every connection.
- Foreign keys enforce project/story/task ownership and define cascade or null-on-delete behaviour.
- CORS is restricted to configured frontend origins. Credentials are not enabled by default.
- The API adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
- Environment-specific values are read from environment variables or a local `.env` file. `.env` and local databases are excluded from version control.
- Errors returned to clients are short; detailed worker exceptions are logged server-side and a bounded error message is stored on the job.
- Team member email values are unique, and inactive members cannot be newly assigned.

## Known gaps

The current app has **no authentication or authorization layer**. Anyone who can reach the API can read and change the workspace, including deleting projects. Team members are not login accounts, and the app does not currently distinguish an administrator from a regular teammate. CORS is a browser policy, not an access-control system.

The API also has no rate limiting, audit log, CSRF/session design, password handling, tenant isolation or automated backup process. The default setup is intended for local evaluation only.

## Before exposing it to a network

1. Add authentication through a well-supported identity provider or a carefully implemented OAuth2/OIDC flow. Avoid inventing a password protocol.
2. Enforce authorization on every resource operation. At minimum, define workspace/project roles and check ownership server-side.
3. Serve only over HTTPS. Keep secrets in a managed secret store and never commit production `.env` files.
4. Restrict CORS to the exact production frontend origin. Add rate limiting and request-size limits at the application or reverse-proxy layer.
5. Add audit events for deletes, permission changes and assignment/status transitions.
6. Use PostgreSQL with backups, tested restore procedures and separate database credentials for the application.
7. Run dependency scanning, static analysis and security tests in CI. Keep Python and npm packages updated.
8. Add operational logging, health monitoring and alerts for failed or repeatedly retried background jobs.

## Data handling

The application stores project descriptions, task descriptions, team names and email addresses in SQLite. Do not place confidential production data in the sample environment. The demo does not include a data-retention policy or automated deletion process; those should be agreed before the tool is used with real team records.
