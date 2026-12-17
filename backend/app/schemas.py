from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ProjectState = Literal["active", "on_hold", "completed"]
StoryState = Literal["backlog", "ready", "in_progress", "done"]
TaskState = Literal["todo", "in_progress", "blocked", "done"]
PriorityValue = Literal["low", "medium", "high", "critical"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    key: str | None = Field(default=None, min_length=1, max_length=60)
    description: str = Field(default="", max_length=4000)
    status: ProjectState = "active"
    start_date: date | None = None
    target_date: date | None = None

    @field_validator("name", "description", mode="before")
    @classmethod
    def trim_strings(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("key", mode="before")
    @classmethod
    def normalize_key(cls, value):
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.target_date and self.target_date < self.start_date:
            raise ValueError("Target date cannot be earlier than the start date.")
        return self


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    key: str | None = Field(default=None, min_length=1, max_length=60)
    description: str | None = Field(default=None, max_length=4000)
    status: ProjectState | None = None
    start_date: date | None = None
    target_date: date | None = None

    @field_validator("name", mode="before")
    @classmethod
    def trim_project_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("key", mode="before")
    @classmethod
    def normalize_project_key(cls, value):
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class MemberCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=160)
    color: str = Field(default="#7C6CF2", pattern=r"^#[0-9A-Fa-f]{6}$")

    @field_validator("name", "email", mode="before")
    @classmethod
    def normalize_strings(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email")
    @classmethod
    def validate_email_shape(cls, value: str) -> str:
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("Enter a valid email address.")
        return value.lower()


class MemberUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    active: bool | None = None


class MemberRead(ORMModel):
    id: int
    name: str
    email: str
    color: str
    active: bool
    created_at: datetime


class TaskCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=4000)
    status: TaskState = "todo"
    priority: PriorityValue = "medium"
    assignee_id: int | None = None
    due_date: date | None = None
    position: int = Field(default=0, ge=0, le=100000)

    @field_validator("title", "description", mode="before")
    @classmethod
    def trim_strings(cls, value):
        return value.strip() if isinstance(value, str) else value


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    status: TaskState | None = None
    priority: PriorityValue | None = None
    assignee_id: int | None = None
    due_date: date | None = None
    position: int | None = Field(default=None, ge=0, le=100000)


class TaskRead(ORMModel):
    id: int
    story_id: int
    title: str
    description: str
    status: str
    priority: str
    assignee_id: int | None
    assignee: MemberRead | None = None
    due_date: date | None
    position: int
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None


class StoryCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=4000)
    acceptance_criteria: str = Field(default="", max_length=4000)
    priority: PriorityValue = "medium"
    status: StoryState = "backlog"
    story_points: int | None = Field(default=None, ge=1, le=100)
    position: int = Field(default=0, ge=0, le=100000)

    @field_validator("title", "description", "acceptance_criteria", mode="before")
    @classmethod
    def trim_strings(cls, value):
        return value.strip() if isinstance(value, str) else value


class StoryUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    acceptance_criteria: str | None = Field(default=None, max_length=4000)
    priority: PriorityValue | None = None
    status: StoryState | None = None
    story_points: int | None = Field(default=None, ge=1, le=100)
    position: int | None = Field(default=None, ge=0, le=100000)


class StoryRead(ORMModel):
    id: int
    project_id: int
    title: str
    description: str
    acceptance_criteria: str
    priority: str
    status: str
    story_points: int | None
    position: int
    created_at: datetime
    updated_at: datetime
    tasks: list[TaskRead] = Field(default_factory=list)


class ProjectRead(ORMModel):
    id: int
    name: str
    key: str
    description: str
    status: str
    start_date: date | None
    target_date: date | None
    created_at: datetime
    updated_at: datetime
    story_count: int = 0
    task_count: int = 0
    completed_tasks: int = 0
    progress: int = 0


class ProjectDetail(ProjectRead):
    stories: list[StoryRead] = Field(default_factory=list)


class NotificationRead(ORMModel):
    id: int
    member_id: int | None
    title: str
    message: str
    kind: str
    read_at: datetime | None
    created_at: datetime


class DashboardRead(BaseModel):
    project_count: int
    open_task_count: int
    completed_task_count: int
    overdue_task_count: int
    active_member_count: int
    projects: list[ProjectRead]
    due_soon: list[TaskRead]
    notifications: list[NotificationRead]


class JobRead(ORMModel):
    id: int
    job_type: str
    status: str
    attempts: int
    max_attempts: int
    run_at: datetime
    last_error: str | None
    created_at: datetime
    finished_at: datetime | None
