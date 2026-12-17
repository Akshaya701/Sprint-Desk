# AI usage note

AI assistance was used during development for planning the application structure, drafting parts of the initial implementation, checking edge cases and improving the clarity of the documentation. The resulting code and written material were reviewed and adjusted as part of the build; AI output was treated as a starting point, not as proof that a feature works.

The most important checks for this submission are reproducible: the backend integration tests exercise the project → story → task flow, task assignment, status changes, validation and reminder-job creation. The API also exposes the job state so the asynchronous workflow can be inspected while the app is running.

A reviewer should still run the setup instructions and tests in their own environment. The frontend production build should be run with npm in an environment that can reach the npm registry, and the Docker Compose path should be exercised before deploying beyond a local demo. No third-party AI service or AI API is called at runtime by the application.
