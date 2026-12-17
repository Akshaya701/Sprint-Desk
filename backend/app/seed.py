from datetime import timedelta

from sqlalchemy import select

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import Project, Task, TaskStatus, TeamMember, UserStory, utc_naive_now
from app.services.jobs import schedule_due_reminder
from app.time_utils import today_in_app_timezone


def initialize_database() -> None:
    Base.metadata.create_all(bind=engine)
    if not settings.seed_demo_data:
        return
    with SessionLocal() as db:
        if db.scalar(select(TeamMember.id).limit(1)):
            return

        members = [
            TeamMember(name="Maya Chen", email="maya@example.com", color="#8B7CF6"),
            TeamMember(name="Arjun Rao", email="arjun@example.com", color="#2B9D91"),
            TeamMember(name="Nina Patel", email="nina@example.com", color="#E49A53"),
        ]
        db.add_all(members)
        db.flush()

        today = today_in_app_timezone()
        website = Project(
            name="Website refresh",
            key="WEB",
            description="A clearer, faster public website with a refreshed visual system.",
            status="active",
            start_date=today - timedelta(days=10),
            target_date=today + timedelta(days=28),
        )
        onboarding = Project(
            name="Client onboarding",
            key="ONB",
            description="Make the first week for a new client feel simple and predictable.",
            status="active",
            start_date=today - timedelta(days=4),
            target_date=today + timedelta(days=35),
        )
        db.add_all([website, onboarding])
        db.flush()

        story_one = UserStory(
            project_id=website.id,
            title="A confident first impression",
            description="As a visitor, I want to understand what the team does within a few seconds.",
            acceptance_criteria="The value proposition is visible without scrolling. Primary navigation works on mobile.",
            priority="high",
            status="in_progress",
            story_points=5,
            position=1,
        )
        story_two = UserStory(
            project_id=website.id,
            title="Reusable design foundations",
            description="As a developer, I want shared components so new pages remain consistent.",
            acceptance_criteria="Colors, spacing, buttons and form fields use documented tokens.",
            priority="medium",
            status="ready",
            story_points=8,
            position=2,
        )
        story_three = UserStory(
            project_id=onboarding.id,
            title="A guided welcome journey",
            description="As a new client, I want a checklist that tells me what happens next.",
            acceptance_criteria="Each step has an owner, a clear state and a helpful explanation.",
            priority="high",
            status="backlog",
            story_points=5,
            position=1,
        )
        db.add_all([story_one, story_two, story_three])
        db.flush()

        tasks = [
            Task(story_id=story_one.id, title="Draft the homepage headline", status="done", priority="high", assignee_id=members[0].id, due_date=today - timedelta(days=1), position=1, completed_at=utc_naive_now()),
            Task(story_id=story_one.id, title="Build the responsive hero section", status="in_progress", priority="high", assignee_id=members[1].id, due_date=today + timedelta(days=1), position=2),
            Task(story_id=story_one.id, title="Review mobile navigation states", status="todo", priority="medium", assignee_id=members[2].id, due_date=today + timedelta(days=3), position=3),
            Task(story_id=story_two.id, title="Document spacing and color tokens", status="todo", priority="medium", assignee_id=members[0].id, due_date=today + timedelta(days=5), position=1),
            Task(story_id=story_two.id, title="Create shared button component", status="blocked", priority="critical", assignee_id=members[1].id, due_date=today + timedelta(days=2), position=2),
            Task(story_id=story_three.id, title="Map the first-week client journey", status="todo", priority="high", assignee_id=members[2].id, due_date=today + timedelta(days=4), position=1),
        ]
        db.add_all(tasks)
        db.flush()
        for task in tasks:
            if task.due_date and task.status != TaskStatus.DONE.value:
                schedule_due_reminder(db, task)
        db.commit()
