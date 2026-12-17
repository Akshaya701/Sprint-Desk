# Demo walkthrough

A short walkthrough can follow this sequence. It covers the main requirements without spending too long on each screen.

1. **Open the dashboard.** Point out the project totals, task counts, overdue count and the upcoming list. Mention that the sample workspace is seeded for a quick first run.
2. **Open Website refresh.** Show that the project contains user stories and that every task card displays its parent story.
3. **Create a user story.** Add a small outcome, enter acceptance criteria and give it a priority or story-point estimate.
4. **Add a task.** Choose the story, assign a team member, set a due date and save. Show the new card on the board.
5. **Move a task.** Change its state from To do to In progress and then Done. The project progress and completion timestamp update from that state.
6. **Show the team.** Add a team member or deactivate/reactivate an existing member. Explain that inactive members are kept for historical ownership but cannot be assigned to new tasks.
7. **Show the async workflow.** On an open task, queue an immediate reminder. Open Notifications and then Background activity. The job moves through its state and creates an in-app notification. Scheduled due-date reminders use the same queue.
8. **Show the API docs.** Open `/docs` and point to the project, story, task, member and notification endpoints.

For a clean recording, use the Docker Compose flow and leave the API and browser visible in separate tabs. The app has no authentication, so a public demo should use fictional data only and should not expose the API to the open internet.
