from datetime import date, timedelta
import re
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import (
    BackgroundJob,
    Notification,
    Project,
    Task,
    TaskStatus,
    TeamMember,
    UserStory,
)
from app.schemas import (
    DashboardRead,
    JobRead,
    MemberCreate,
    MemberRead,
    MemberUpdate,
    NotificationRead,
    ProjectCreate,
    ProjectDetail,
    ProjectRead,
    ProjectUpdate,
    StoryCreate,
    StoryRead,
    StoryUpdate,
    TaskCreate,
    TaskRead,
    TaskUpdate,
)
from app.services.jobs import enqueue_immediate_reminder, schedule_due_reminder, utcnow
from app.time_utils import today_in_app_timezone

router = APIRouter(prefix="/api/v1")


def project_query():
    return select(Project).options(
        selectinload(Project.stories)
        .selectinload(UserStory.tasks)
        .selectinload(Task.assignee)
    )


def project_counts(project: Project) -> tuple[int, int, int, int]:
    stories = project.stories or []
    tasks = [task for story in stories for task in story.tasks]
    completed = sum(task.status == TaskStatus.DONE.value for task in tasks)
    progress = round(completed / len(tasks) * 100) if tasks else 0
    return len(stories), len(tasks), completed, progress


def project_output(project: Project) -> ProjectRead:
    story_count, task_count, completed, progress = project_counts(project)
    return ProjectRead.model_validate(
        {
            "id": project.id,
            "name": project.name,
            "key": project.key,
            "description": project.description,
            "status": project.status,
            "start_date": project.start_date,
            "target_date": project.target_date,
            "created_at": project.created_at,
            "updated_at": project.updated_at,
            "story_count": story_count,
            "task_count": task_count,
            "completed_tasks": completed,
            "progress": progress,
        }
    )


def get_project_or_404(db: Session, project_id: int) -> Project:
    project = db.scalar(project_query().where(Project.id == project_id))
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    return project


def get_story_or_404(db: Session, story_id: int) -> UserStory:
    story = db.scalar(
        select(UserStory)
        .options(selectinload(UserStory.tasks).selectinload(Task.assignee))
        .where(UserStory.id == story_id)
    )
    if not story:
        raise HTTPException(status_code=404, detail="User story not found.")
    return story


def get_task_or_404(db: Session, task_id: int) -> Task:
    task = db.scalar(select(Task).options(selectinload(Task.assignee)).where(Task.id == task_id))
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


def check_assignee(db: Session, assignee_id: int | None) -> None:
    if assignee_id is None:
        return
    member = db.get(TeamMember, assignee_id)
    if not member or not member.active:
        raise HTTPException(status_code=422, detail="Assignee does not exist or is inactive.")


def reject_nulls(values: dict, required_fields: set[str]) -> None:
    for field in required_fields:
        if field in values and values[field] is None:
            raise HTTPException(status_code=422, detail=f"{field.replace('_', ' ').capitalize()} cannot be empty.")


def generate_project_key(db: Session, name: str, requested: str | None = None) -> str:
    if requested:
        base = requested.strip()
    else:
        words = re.findall(r"[A-Za-z0-9]+", name)
        base = "".join(word[0] for word in words[:4]).upper() or "PROJ"
        if len(base) < 2:
            base = (base + "X")[:2]
    base = base[:60]
    candidate = base
    suffix = 2
    while db.scalar(select(Project.id).where(Project.key == candidate)) is not None:
        tail = f" ({suffix})"
        candidate = f"{base[:60-len(tail)]}{tail}"
        suffix += 1
    return candidate


@router.get("/health", tags=["System"])
def health():
    return {"status": "ok", "service": "sprint-desk-api"}


@router.get("/dashboard", response_model=DashboardRead, tags=["Dashboard"])
def dashboard(db: Session = Depends(get_db)):
    today = today_in_app_timezone()
    projects = db.scalars(project_query().order_by(Project.updated_at.desc())).all()
    project_reads = [project_output(project) for project in projects]

    tasks = db.scalars(
        select(Task).options(selectinload(Task.assignee)).order_by(Task.due_date.asc().nullslast(), Task.id.desc())
    ).all()
    open_tasks = [task for task in tasks if task.status != TaskStatus.DONE.value]
    overdue = [task for task in open_tasks if task.due_date and task.due_date < today]
    due_soon = [task for task in open_tasks if task.due_date and today <= task.due_date <= today + timedelta(days=7)]
    notifications = db.scalars(select(Notification).order_by(Notification.created_at.desc()).limit(6)).all()

    return DashboardRead(
        project_count=len(projects),
        open_task_count=len(open_tasks),
        completed_task_count=len(tasks) - len(open_tasks),
        overdue_task_count=len(overdue),
        active_member_count=db.scalar(select(func.count(TeamMember.id)).where(TeamMember.active.is_(True))) or 0,
        projects=project_reads,
        due_soon=[TaskRead.model_validate(task) for task in due_soon[:8]],
        notifications=[NotificationRead.model_validate(item) for item in notifications],
    )


@router.get("/projects", response_model=list[ProjectRead], tags=["Projects"])
def list_projects(db: Session = Depends(get_db)):
    projects = db.scalars(project_query().order_by(Project.updated_at.desc())).all()
    return [project_output(project) for project in projects]


@router.post("/projects", response_model=ProjectRead, status_code=status.HTTP_201_CREATED, tags=["Projects"])
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(
        name=payload.name,
        key=generate_project_key(db, payload.name, payload.key),
        description=payload.description,
        status=payload.status,
        start_date=payload.start_date,
        target_date=payload.target_date,
    )
    db.add(project)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A project with this key already exists.")
    db.refresh(project)
    return project_output(project)


@router.get("/projects/{project_id}", response_model=ProjectDetail, tags=["Projects"])
def get_project(project_id: int, db: Session = Depends(get_db)):
    project = get_project_or_404(db, project_id)
    return ProjectDetail(**project_output(project).model_dump(), stories=[StoryRead.model_validate(story) for story in project.stories])


@router.patch("/projects/{project_id}", response_model=ProjectRead, tags=["Projects"])
def update_project(project_id: int, payload: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    values = payload.model_dump(exclude_unset=True)
    reject_nulls(values, {"name", "key", "description", "status"})
    if "key" in values and values["key"] is None:
        values.pop("key")
    next_start = values.get("start_date", project.start_date)
    next_target = values.get("target_date", project.target_date)
    if next_start and next_target and next_target < next_start:
        raise HTTPException(status_code=422, detail="Target date cannot be earlier than the start date.")
    for field, value in values.items():
        setattr(project, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A project with this key already exists.")
    return project_output(get_project_or_404(db, project_id))


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Projects"])
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.delete(project)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/projects/{project_id}/stories", response_model=StoryRead, status_code=status.HTTP_201_CREATED, tags=["User stories"])
def create_story(project_id: int, payload: StoryCreate, db: Session = Depends(get_db)):
    if not db.get(Project, project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    story = UserStory(project_id=project_id, **payload.model_dump())
    db.add(story)
    db.commit()
    db.refresh(story)
    return StoryRead.model_validate(story)


@router.patch("/stories/{story_id}", response_model=StoryRead, tags=["User stories"])
def update_story(story_id: int, payload: StoryUpdate, db: Session = Depends(get_db)):
    story = get_story_or_404(db, story_id)
    values = payload.model_dump(exclude_unset=True)
    reject_nulls(values, {"title", "description", "acceptance_criteria", "priority", "status", "position"})
    for field, value in values.items():
        setattr(story, field, value)
    db.commit()
    db.refresh(story)
    return StoryRead.model_validate(story)


@router.delete("/stories/{story_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["User stories"])
def delete_story(story_id: int, db: Session = Depends(get_db)):
    story = db.get(UserStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="User story not found.")
    db.delete(story)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/stories/{story_id}/tasks", response_model=TaskRead, status_code=status.HTTP_201_CREATED, tags=["Tasks"])
def create_task(story_id: int, payload: TaskCreate, db: Session = Depends(get_db)):
    if not db.get(UserStory, story_id):
        raise HTTPException(status_code=404, detail="User story not found.")
    check_assignee(db, payload.assignee_id)
    task = Task(story_id=story_id, **payload.model_dump())
    if task.status == TaskStatus.DONE.value:
        task.completed_at = utcnow()
    db.add(task)
    db.flush()
    if task.due_date:
        schedule_due_reminder(db, task)
    db.commit()
    db.refresh(task)
    return TaskRead.model_validate(task)


@router.patch("/tasks/{task_id}", response_model=TaskRead, tags=["Tasks"])
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)):
    task = get_task_or_404(db, task_id)
    values = payload.model_dump(exclude_unset=True)
    reject_nulls(values, {"title", "description", "status", "priority", "position"})
    if "assignee_id" in values:
        check_assignee(db, values["assignee_id"])
    for field, value in values.items():
        setattr(task, field, value)
    if task.status == TaskStatus.DONE.value and task.completed_at is None:
        task.completed_at = utcnow()
    elif task.status != TaskStatus.DONE.value:
        task.completed_at = None
    if "due_date" in values and task.due_date:
        schedule_due_reminder(db, task)
    db.commit()
    db.refresh(task)
    return TaskRead.model_validate(task)


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Tasks"])
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/tasks/{task_id}/remind", response_model=JobRead, status_code=status.HTTP_202_ACCEPTED, tags=["Tasks", "Background jobs"])
def remind_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task.status == TaskStatus.DONE.value:
        raise HTTPException(status_code=409, detail="Completed tasks do not need reminders.")
    job = enqueue_immediate_reminder(db, task)
    db.commit()
    db.refresh(job)
    return JobRead.model_validate(job)


@router.get("/members", response_model=list[MemberRead], tags=["Team"])
def list_members(include_inactive: bool = Query(default=False), db: Session = Depends(get_db)):
    query = select(TeamMember).order_by(TeamMember.active.desc(), TeamMember.name)
    if not include_inactive:
        query = query.where(TeamMember.active.is_(True))
    return [MemberRead.model_validate(member) for member in db.scalars(query).all()]


@router.post("/members", response_model=MemberRead, status_code=status.HTTP_201_CREATED, tags=["Team"])
def create_member(payload: MemberCreate, db: Session = Depends(get_db)):
    member = TeamMember(**payload.model_dump())
    db.add(member)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A team member with this email already exists.")
    db.refresh(member)
    return MemberRead.model_validate(member)


@router.patch("/members/{member_id}", response_model=MemberRead, tags=["Team"])
def update_member(member_id: int, payload: MemberUpdate, db: Session = Depends(get_db)):
    member = db.get(TeamMember, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Team member not found.")
    values = payload.model_dump(exclude_unset=True)
    reject_nulls(values, {"name", "color", "active"})
    for field, value in values.items():
        setattr(member, field, value)
    db.commit()
    db.refresh(member)
    return MemberRead.model_validate(member)


@router.get("/notifications", response_model=list[NotificationRead], tags=["Notifications"])
def list_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = select(Notification).order_by(Notification.created_at.desc()).limit(limit)
    if unread_only:
        query = query.where(Notification.read_at.is_(None))
    return [NotificationRead.model_validate(item) for item in db.scalars(query).all()]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationRead, tags=["Notifications"])
def mark_notification_read(notification_id: int, db: Session = Depends(get_db)):
    notification = db.get(Notification, notification_id)
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if notification.read_at is None:
        notification.read_at = utcnow()
        db.commit()
        db.refresh(notification)
    return NotificationRead.model_validate(notification)


@router.post("/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT, tags=["Notifications"])
def mark_all_notifications_read(db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.read_at.is_(None)).update({Notification.read_at: utcnow()})
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/jobs", response_model=list[JobRead], tags=["Background jobs"])
def list_jobs(limit: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db)):
    jobs = db.scalars(select(BackgroundJob).order_by(BackgroundJob.created_at.desc()).limit(limit)).all()
    return [JobRead.model_validate(job) for job in jobs]
