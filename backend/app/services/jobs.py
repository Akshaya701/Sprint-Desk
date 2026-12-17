import asyncio
import json
import logging
from datetime import date, datetime, time, timedelta, timezone
from uuid import uuid4
from zoneinfo import ZoneInfo

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.database import SessionLocal
from app.models import BackgroundJob, JobStatus, Notification, Task, TaskStatus

logger = logging.getLogger(__name__)


def utcnow() -> datetime:
    """Use naive UTC values consistently because SQLite stores naive datetimes."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def schedule_due_reminder(db, task: Task) -> BackgroundJob | None:
    if not task.due_date:
        return None

    local_zone = ZoneInfo(settings.app_timezone)
    scheduled_local = datetime.combine(task.due_date, time(hour=9), tzinfo=local_zone)
    scheduled_utc = scheduled_local.astimezone(timezone.utc).replace(tzinfo=None)
    run_at = max(scheduled_utc, utcnow())
    dedupe_key = f"task-due:{task.id}:{task.due_date.isoformat()}"

    existing = db.scalar(select(BackgroundJob).where(BackgroundJob.dedupe_key == dedupe_key))
    if existing:
        return existing

    job = BackgroundJob(
        job_type="task_due_reminder",
        payload=json.dumps({"task_id": task.id, "due_date": task.due_date.isoformat()}),
        status=JobStatus.QUEUED.value,
        attempts=0,
        max_attempts=3,
        run_at=run_at,
        dedupe_key=dedupe_key,
    )
    db.add(job)
    return job


def enqueue_immediate_reminder(db, task: Task) -> BackgroundJob:
    dedupe_key = f"task-manual-reminder:{task.id}:{uuid4().hex}"
    job = BackgroundJob(
        job_type="task_manual_reminder",
        payload=json.dumps({"task_id": task.id}),
        status=JobStatus.QUEUED.value,
        attempts=0,
        max_attempts=3,
        run_at=utcnow(),
        dedupe_key=dedupe_key,
    )
    db.add(job)
    return job


def recover_stale_jobs(db) -> None:
    cutoff = utcnow() - timedelta(seconds=settings.worker_stale_after_seconds)
    stale_jobs = db.scalars(
        select(BackgroundJob).where(
            BackgroundJob.status == JobStatus.RUNNING.value,
            BackgroundJob.locked_at < cutoff,
        )
    ).all()
    for job in stale_jobs:
        job.locked_at = None
        if job.attempts >= job.max_attempts:
            job.status = JobStatus.FAILED.value
            job.last_error = job.last_error or "Worker stopped while this job was running."
            job.finished_at = utcnow()
        else:
            job.status = JobStatus.QUEUED.value
            job.run_at = utcnow()
    if stale_jobs:
        db.commit()


def _claim_next_job() -> dict | None:
    with SessionLocal() as db:
        recover_stale_jobs(db)
        job = db.scalar(
            select(BackgroundJob)
            .where(BackgroundJob.status == JobStatus.QUEUED.value, BackgroundJob.run_at <= utcnow())
            .order_by(BackgroundJob.run_at, BackgroundJob.id)
            .limit(1)
        )
        if not job:
            return None

        result = db.execute(
            update(BackgroundJob)
            .where(BackgroundJob.id == job.id, BackgroundJob.status == JobStatus.QUEUED.value)
            .values(
                status=JobStatus.RUNNING.value,
                locked_at=utcnow(),
                attempts=BackgroundJob.attempts + 1,
            )
        )
        if result.rowcount != 1:
            db.rollback()
            return None
        db.commit()
        return {"id": job.id, "job_type": job.job_type, "payload": job.payload}


def _complete_job(db, job_id: int) -> None:
    job = db.get(BackgroundJob, job_id)
    if job:
        job.status = JobStatus.SUCCEEDED.value
        job.locked_at = None
        job.last_error = None
        job.finished_at = utcnow()
        db.commit()


def _fail_job(db, job_id: int, error: Exception) -> None:
    job = db.get(BackgroundJob, job_id)
    if not job:
        return
    job.last_error = str(error)[:2000]
    job.locked_at = None
    if job.attempts < job.max_attempts:
        # Short exponential backoff keeps retries bounded and visible in the job table.
        job.status = JobStatus.QUEUED.value
        job.run_at = utcnow() + timedelta(seconds=min(5 * (2 ** (job.attempts - 1)), 300))
    else:
        job.status = JobStatus.FAILED.value
        job.finished_at = utcnow()
    db.commit()


def _process_claimed_job(job_data: dict) -> None:
    job_id = job_data["id"]
    try:
        payload = json.loads(job_data["payload"])
        with SessionLocal() as db:
            if job_data["job_type"] not in {"task_due_reminder", "task_manual_reminder"}:
                raise ValueError(f"Unsupported job type: {job_data['job_type']}")
            task = db.get(Task, int(payload["task_id"]))
            if task is None or task.status == TaskStatus.DONE.value:
                _complete_job(db, job_id)
                return

            if job_data["job_type"] == "task_due_reminder":
                scheduled_date = date.fromisoformat(payload["due_date"])
                # A changed due date makes the old queued reminder obsolete.
                if task.due_date != scheduled_date:
                    _complete_job(db, job_id)
                    return
                title = "Task due today"
                message = f"{task.title} is due today. Open the task board to review its status."
                kind = "due_reminder"
            elif job_data["job_type"] == "task_manual_reminder":
                title = "Task reminder"
                message = f"A reminder was requested for: {task.title}."
                kind = "reminder"
            else:
                raise ValueError(f"Unsupported job type: {job_data['job_type']}")

            job = db.get(BackgroundJob, job_id)
            dedupe_key = job.dedupe_key if job else None
            if not dedupe_key or not db.scalar(select(Notification.id).where(Notification.dedupe_key == dedupe_key)):
                db.add(
                    Notification(
                        member_id=task.assignee_id,
                        title=title,
                        message=message,
                        kind=kind,
                        dedupe_key=dedupe_key,
                    )
                )
                try:
                    db.commit()
                except IntegrityError:
                    # A duplicate notification is a successful outcome, not a retryable failure.
                    db.rollback()
            _complete_job(db, job_id)
    except Exception as exc:  # the worker must keep running if one job is malformed
        logger.exception("Background job %s failed", job_id)
        with SessionLocal() as db:
            _fail_job(db, job_id, exc)


def process_one_job() -> bool:
    job = _claim_next_job()
    if not job:
        return False
    _process_claimed_job(job)
    return True


async def run_worker(stop_event: asyncio.Event) -> None:
    logger.info("Background worker started")
    while not stop_event.is_set():
        try:
            processed = await asyncio.to_thread(process_one_job)
            if not processed:
                try:
                    await asyncio.wait_for(stop_event.wait(), timeout=settings.worker_poll_seconds)
                except TimeoutError:
                    pass
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Worker loop error")
            await asyncio.sleep(settings.worker_poll_seconds)
    logger.info("Background worker stopped")
