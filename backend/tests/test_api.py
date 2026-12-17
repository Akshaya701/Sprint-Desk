def test_project_story_task_flow_and_reminder(client):
    from app.services.jobs import process_one_job
    member_response = client.post(
        "/api/v1/members",
        json={"name": "Riya Sharma", "email": "riya@example.com", "color": "#AA77DD"},
    )
    assert member_response.status_code == 201
    member_id = member_response.json()["id"]

    project_response = client.post(
        "/api/v1/projects",
        json={"name": "Release planning", "description": "A small release project."},
    )
    assert project_response.status_code == 201
    project = project_response.json()
    assert project["key"] == "RP"

    story_response = client.post(
        f"/api/v1/projects/{project['id']}/stories",
        json={"title": "Plan the release", "story_points": 3, "priority": "high"},
    )
    assert story_response.status_code == 201
    story_id = story_response.json()["id"]

    task_response = client.post(
        f"/api/v1/stories/{story_id}/tasks",
        json={
            "title": "Prepare release checklist",
            "assignee_id": member_id,
            "due_date": "2027-01-10",
            "priority": "critical",
        },
    )
    assert task_response.status_code == 201
    task_id = task_response.json()["id"]
    scheduled_jobs = client.get("/api/v1/jobs").json()
    assert any(job["job_type"] == "task_due_reminder" for job in scheduled_jobs)
    assert task_response.json()["assignee"]["name"] == "Riya Sharma"

    update_response = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "in_progress"})
    assert update_response.status_code == 200
    assert update_response.json()["status"] == "in_progress"

    reminder_response = client.post(f"/api/v1/tasks/{task_id}/remind")
    assert reminder_response.status_code == 202
    assert reminder_response.json()["status"] == "queued"
    assert process_one_job() is True
    notifications = client.get("/api/v1/notifications").json()
    assert any(item["title"] == "Task reminder" for item in notifications)

    detail_response = client.get(f"/api/v1/projects/{project['id']}")
    assert detail_response.status_code == 200
    assert detail_response.json()["stories"][0]["tasks"][0]["id"] == task_id

    dashboard = client.get("/api/v1/dashboard")
    assert dashboard.status_code == 200
    assert dashboard.json()["project_count"] == 1


def test_validation_and_missing_resources(client):
    invalid = client.post("/api/v1/projects", json={"name": "X", "target_date": "2026-12-01", "start_date": "2026-12-10"})
    assert invalid.status_code == 422

    missing = client.get("/api/v1/projects/999999")
    assert missing.status_code == 404


def test_task_completion_sets_timestamp(client):
    project = client.post("/api/v1/projects", json={"name": "QA pass"}).json()
    story = client.post(f"/api/v1/projects/{project['id']}/stories", json={"title": "Cover core paths"}).json()
    task = client.post(f"/api/v1/stories/{story['id']}/tasks", json={"title": "Check sign in"}).json()

    completed = client.patch(f"/api/v1/tasks/{task['id']}", json={"status": "done"})
    assert completed.status_code == 200
    assert completed.json()["completed_at"] is not None


def test_failed_job_is_retained_for_retry(client):
    from app.database import SessionLocal
    from app.models import BackgroundJob
    from app.services.jobs import process_one_job, utcnow

    with SessionLocal() as db:
        job = BackgroundJob(
            job_type="not_a_real_job",
            payload="{}",
            status="queued",
            attempts=0,
            max_attempts=2,
            run_at=utcnow(),
            dedupe_key="test:retry:once",
        )
        db.add(job)
        db.commit()
        job_id = job.id

    assert process_one_job() is True
    with SessionLocal() as db:
        retried = db.get(BackgroundJob, job_id)
        assert retried.status == "queued"
        assert retried.attempts == 1
        assert "Unsupported job type" in retried.last_error


def test_inactive_member_cannot_be_assigned_and_project_delete_cascades(client):
    from app.database import SessionLocal
    from app.models import Task
    from sqlalchemy import select

    member = client.post(
        "/api/v1/members",
        json={"name": "Dev Malik", "email": "dev.malik@example.com"},
    ).json()
    deactivated = client.patch(f"/api/v1/members/{member['id']}", json={"active": False})
    assert deactivated.status_code == 200

    project = client.post("/api/v1/projects", json={"name": "Cascade check"}).json()
    story = client.post(f"/api/v1/projects/{project['id']}/stories", json={"title": "Parent story"}).json()
    rejected = client.post(
        f"/api/v1/stories/{story['id']}/tasks",
        json={"title": "Must not be assigned", "assignee_id": member["id"]},
    )
    assert rejected.status_code == 422

    created = client.post(f"/api/v1/stories/{story['id']}/tasks", json={"title": "Child task"})
    assert created.status_code == 201
    deleted = client.delete(f"/api/v1/projects/{project['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/projects/{project['id']}").status_code == 404
    with SessionLocal() as db:
        assert db.scalar(select(Task.id).where(Task.story_id == story["id"])) is None


def test_project_name_and_label_accept_words_numbers_and_symbols(client):
    created = client.post(
        "/api/v1/projects",
        json={"name": "2027", "key": "Client Alpha / Q1-Release"},
    )
    assert created.status_code == 201
    project = created.json()
    assert project["name"] == "2027"
    assert project["key"] == "Client Alpha / Q1-Release"

    updated = client.patch(
        f"/api/v1/projects/{project['id']}",
        json={"name": "Website Revamp 2", "key": "12345"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Website Revamp 2"
    assert updated.json()["key"] == "12345"
