from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.assessment import Assessment, AssessmentAttempt, AssessmentQuestion, Question
from app.models.user import User


def register_and_login(
    client: TestClient,
    email: str,
    role: str = "student",
    campus_name: str = "Apex Institute of Technology",
):
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password@1234",
            "full_name": f"User {email.split('@')[0]}",
            "campus_name": campus_name,
            "role": role,
            "degree": "B.Tech",
            "branch": "Computer Science and Engineering",
            "graduation_year": 2026,
        },
    )
    assert reg_resp.status_code == 201
    login_resp = client.post("/api/v1/auth/login", json={"email": email, "password": "Password@1234"})
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    user_id = login_resp.json()["data"]["user"]["id"]
    return {"Authorization": f"Bearer {token}"}, user_id


def test_study_plan_generation_and_task_lifecycle(client: TestClient, db_session: Session):
    headers, user_id = register_and_login(client, "planner@test.com")

    # Seed a completed assessment with Operating Systems weakness
    now = datetime.now(timezone.utc)
    a = Assessment(
        title="Diag Test",
        description="Desc",
        assessment_type="diagnostic",
        duration_minutes=30,
        pass_percentage=Decimal("60.00"),
        is_active=True,
        created_at=now,
    )
    db_session.add(a)
    db_session.flush()
    attempt = AssessmentAttempt(
        user_id=user_id,
        assessment_id=a.id,
        started_at=now - timedelta(minutes=20),
        submitted_at=now,
        total_score=Decimal("1.00"),
        maximum_score=Decimal("2.00"),
        percentage=Decimal("50.00"),
        status="completed",
        subject_breakdown={
            "Operating Systems": {"score": 0, "max": 1, "percentage": 0, "status": "needs_focus", "topics_needing_work": ["Deadlocks & Concurrency"]},
            "DBMS": {"score": 1, "max": 1, "percentage": 100, "status": "proficient", "topics_needing_work": []},
        },
    )
    db_session.add(attempt)
    db_session.commit()

    # Generate deterministic plan
    gen = client.post(
        "/api/v1/study-plans/generate",
        json={"duration_days": 10, "daily_minutes": 90},
        headers=headers,
    )
    assert gen.status_code == 201
    plan = gen.json()["data"]
    assert plan["total_tasks"] > 0
    assert "Operating Systems" in plan["title"]
    assert plan["tasks"][0]["subject"] == "Operating Systems"

    # Toggle first task complete
    task_id = plan["tasks"][0]["id"]
    toggle = client.patch(f"/api/v1/study-plans/tasks/{task_id}/toggle", headers=headers)
    assert toggle.status_code == 200
    assert toggle.json()["data"]["status"] == "completed"

    # Stats updated
    stats = client.get("/api/v1/study-plans/stats", headers=headers).json()["data"]
    assert stats["completed_tasks"] == 1
    assert stats["has_active_plan"] is True

    # Add custom task
    add = client.post(
        f"/api/v1/study-plans/{plan['id']}/tasks",
        json={
            "title": "Practice Graph BFS",
            "description": "Solve 3 problems",
            "subject": "Data Structures & Algorithms",
            "topic": "Graphs",
            "scheduled_date": str(now.date()),
            "estimated_minutes": 60,
        },
        headers=headers,
    )
    assert add.status_code == 201


def test_coding_sandbox_execution_and_security_guard(client: TestClient):
    headers, _ = register_and_login(client, "coder@test.com")

    listing = client.get("/api/v1/coding/problems", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()["data"]) >= 6

    # Accepted solution for Two Sum
    good_code = """
def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in seen:
            return [seen[diff], i]
        seen[num] = i
"""
    run_resp = client.post(
        "/api/v1/coding/problems/two-sum/run",
        json={"language": "python", "source_code": good_code, "mode": "submit"},
        headers=headers,
    )
    assert run_resp.status_code == 200
    res = run_resp.json()["data"]
    assert res["verdict"] == "Accepted"
    assert res["passed_count"] == res["total_count"]

    # Verify persistence in DB (progress + submission history + saved draft)
    detail_resp = client.get("/api/v1/coding/problems/two-sum", headers=headers)
    assert detail_resp.status_code == 200
    assert detail_resp.json()["data"]["solved"] is True
    assert detail_resp.json()["data"]["attempts_count"] == 1
    assert "def two_sum" in detail_resp.json()["data"]["saved_code"]

    subs_resp = client.get("/api/v1/coding/problems/two-sum/submissions", headers=headers)
    assert subs_resp.status_code == 200
    assert len(subs_resp.json()["data"]) == 1
    assert subs_resp.json()["data"][0]["verdict"] == "Accepted"

    draft_resp = client.put(
        "/api/v1/coding/problems/binary-search/draft",
        json={"language": "python", "source_code": "def binary_search(nums, target):\n    return 0\n"},
        headers=headers,
    )
    assert draft_resp.status_code == 200
    bs_detail = client.get("/api/v1/coding/problems/binary-search", headers=headers).json()["data"]
    assert "return 0" in bs_detail["saved_code"]

    # Security policy blocks unsafe import
    bad_code = "import os\ndef two_sum(nums, target): return os.listdir('.')"
    sec_resp = client.post(
        "/api/v1/coding/problems/two-sum/run",
        json={"language": "python", "source_code": bad_code, "mode": "run"},
        headers=headers,
    )
    assert sec_resp.status_code == 200
    assert sec_resp.json()["data"]["verdict"] == "Security Violation"

    # Infinite loop is cleanly terminated by subprocess timeout
    loop_code = "def two_sum(nums, target):\n    while True:\n        pass\n"
    tle_resp = client.post(
        "/api/v1/coding/problems/two-sum/run",
        json={"language": "python", "source_code": loop_code, "mode": "run"},
        headers=headers,
    )
    assert tle_resp.status_code == 200
    assert tle_resp.json()["data"]["verdict"] == "Time Limit Exceeded"


def test_resume_ats_text_and_pdf_validation(client: TestClient):
    headers, _ = register_and_login(client, "resume@test.com")

    sample_text = """
    Aarav Sharma | aarav@example.com | +91 9876543210 | https://github.com/aarav
    Education: B.Tech Computer Science, CGPA 8.9
    Skills: Python, FastAPI, React, SQL, PostgreSQL, Docker, Git, Algorithms, Data Structures, OOP, DBMS
    Experience: Software Engineering Intern. Engineered REST APIs reducing latency by 40% for 5000+ users.
    Projects: Built CampusPilot platform with FastAPI and React serving 1000+ students.
    """
    resp = client.post(
        "/api/v1/resumes/analyze-text",
        json={
            "title": "Aarav_Resume",
            "resume_text": sample_text,
            "target_role": "Software Development Engineer (SDE-1)",
        },
        headers=headers,
    )
    assert resp.status_code == 201
    data = resp.json()["data"]
    assert float(data["ats_score"]) >= 60.0
    assert "Python" in data["extracted_skills"]

    # Invalid fake PDF must be rejected by magic-byte check
    fake_pdf = client.post(
        "/api/v1/resumes/upload",
        files={"file": ("evil.pdf", b"NOT_A_REAL_PDF", "application/pdf")},
        data={"target_role": "Backend Engineer"},
        headers=headers,
    )
    assert fake_pdf.status_code == 400


def test_mock_interview_submission_and_stats(client: TestClient):
    headers, _ = register_and_login(client, "interview@test.com")

    qs = client.get("/api/v1/interviews/questions", headers=headers).json()["data"]
    assert len(qs) >= 5

    submit = client.post(
        "/api/v1/interviews/sessions",
        json={
            "role": "Software Development Engineer (SDE-1)",
            "category": qs[0]["category"],
            "question_text": qs[0]["question_text"],
            "student_answer": (
                "Optimistic locking assumes low conflict rates and checks a version or timestamp at commit time, "
                "rolling back if a concurrent modification occurred. Pessimistic locking acquires a lock immediately "
                "during read to avoid conflicts under high write contention."
            ),
        },
        headers=headers,
    )
    assert submit.status_code == 201
    data = submit.json()["data"]
    assert float(data["overall_score"]) >= 6.0

    stats = client.get("/api/v1/interviews/stats", headers=headers).json()["data"]
    assert stats["total_sessions"] == 1


def test_study_assistant_full_workflow(client: TestClient):
    headers, _ = register_and_login(client, "study@test.com")

    note_resp = client.post(
        "/api/v1/study-assistant/notes/create-text",
        json={
            "title": "DBMS BCNF Lecture",
            "subject": "DBMS",
            "content": (
                "BCNF is a stricter normal form than 3NF for relational database schemas. "
                "Every non-trivial functional dependency X determines Y requires X to be a superkey. "
                "Lossless-join decomposition is always guaranteed in BCNF. "
                "Dependency preservation is guaranteed in 3NF synthesis but not always in BCNF."
            ),
        },
        headers=headers,
    )
    assert note_resp.status_code == 201
    note_id = note_resp.json()["data"]["id"]

    # Summarize
    sum_resp = client.post(
        f"/api/v1/study-assistant/notes/{note_id}/summarize",
        json={"summary_type": "key_takeaways"},
        headers=headers,
    )
    assert sum_resp.status_code == 201

    # Flashcards
    decks = client.post(f"/api/v1/study-assistant/notes/{note_id}/flashcards/generate", headers=headers)
    assert decks.status_code == 201
    card_id = decks.json()["data"][0]["cards"][0]["id"]
    rev = client.patch(
        f"/api/v1/study-assistant/flashcards/{card_id}/review",
        json={"mastery_level": 5},
        headers=headers,
    )
    assert rev.status_code == 200
    assert rev.json()["data"]["mastery_level"] == 5

    # MCQs
    mcqs = client.post(f"/api/v1/study-assistant/notes/{note_id}/generate-mcqs", headers=headers)
    assert mcqs.status_code == 201
    assert len(mcqs.json()["data"]) >= 1

    # Grounded Q&A
    ask = client.post(
        f"/api/v1/study-assistant/notes/{note_id}/ask",
        json={"question": "What does BCNF guarantee about decomposition?"},
        headers=headers,
    )
    assert ask.status_code == 200
    assert ask.json()["data"]["confidence"] > 0


def test_opportunities_marketplace_community_facility_and_admin(client: TestClient):
    student_headers, _ = register_and_login(client, "stud@apex.edu", campus_name="Apex Campus")
    other_campus_headers, _ = register_and_login(client, "other@beta.edu", campus_name="Beta Campus")
    staff_headers, _ = register_and_login(client, "staff@apex.edu", role="campus_staff", campus_name="Apex Campus")

    # 1. Opportunity Hub (staff creates, student saves & tracks)
    opp = client.post(
        "/api/v1/opportunities",
        json={
            "category": "internship",
            "company_name": "Acme Cloud",
            "job_title": "Backend Intern 2026",
            "description": "Build scalable FastAPI services.",
            "required_skills": ["Python", "SQL"],
            "eligibility_criteria": "B.Tech 2026",
            "graduation_years": [2026],
            "location": "Remote",
            "application_url": "https://example.com/apply",
            "deadline": (datetime.now(timezone.utc) + timedelta(days=20)).isoformat(),
        },
        headers=staff_headers,
    )
    assert opp.status_code == 201
    opp_id = opp.json()["data"]["id"]

    # Student cannot create opportunities directly
    forbidden_opp = client.post(
        "/api/v1/opportunities",
        json={
            "category": "internship",
            "company_name": "Bad Co",
            "job_title": "Fake Intern",
            "description": "Unauthorized posting attempt.",
            "eligibility_criteria": "Any",
            "application_url": "https://example.com",
            "deadline": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
        },
        headers=student_headers,
    )
    assert forbidden_opp.status_code == 403

    save = client.post(f"/api/v1/opportunities/{opp_id}/save", headers=student_headers)
    assert save.json()["data"]["is_saved"] is True
    track = client.post(
        f"/api/v1/opportunities/{opp_id}/track",
        json={"status": "Applied", "notes": "Sent resume"},
        headers=student_headers,
    )
    assert track.json()["data"]["status"] == "Applied"

    # 2. Campus Marketplace (strict campus isolation)
    item = client.post(
        "/api/v1/marketplace/items",
        json={
            "title": "CLRS Algorithms Textbook",
            "category": "books",
            "description": "Clean paperback edition",
            "price": 650,
            "condition": "like_new",
            "contact_method": "campus_email",
            "contact_details": "stud@apex.edu",
        },
        headers=student_headers,
    )
    assert item.status_code == 201
    item_id = item.json()["data"]["id"]

    apex_list = client.get("/api/v1/marketplace/items", headers=student_headers).json()["data"]
    beta_list = client.get("/api/v1/marketplace/items", headers=other_campus_headers).json()["data"]
    assert len(apex_list) == 1
    assert len(beta_list) == 0

    # 3. Community (club, post, team request)
    club = client.post(
        "/api/v1/community/clubs",
        json={"name": "Apex AI Club", "category": "ai", "description": "Weekly paper reading & hackathons."},
        headers=student_headers,
    )
    assert club.status_code == 201
    post = client.post(
        "/api/v1/community/posts",
        json={"post_type": "project_showcase", "title": "CampusPilot Demo", "content": "Live full-stack platform!", "tags": ["FastAPI"]},
        headers=student_headers,
    )
    assert post.status_code == 201
    team = client.post(
        "/api/v1/community/team-requests",
        json={"event_or_project_name": "SIH 2026", "roles_needed": ["Frontend", "ML"], "description": "Looking for builders."},
        headers=student_headers,
    )
    assert team.status_code == 201

    # 4. Hostel Facility Ticket & Staff Resolution
    ticket = client.post(
        "/api/v1/hostel/tickets",
        json={
            "facility_area": "hostel",
            "block_or_building": "Block B",
            "room_or_location": "Room 304",
            "issue_category": "internet_wifi",
            "title": "WiFi AP offline",
            "description": "Router light blinking red since morning.",
            "urgency": "high",
        },
        headers=student_headers,
    )
    assert ticket.status_code == 201
    t_id = ticket.json()["data"]["id"]

    # Student cannot self-resolve via staff route
    deny = client.patch(f"/api/v1/hostel/tickets/{t_id}/status", json={"status": "resolved"}, headers=student_headers)
    assert deny.status_code == 403

    # Staff resolves ticket
    resolve = client.patch(
        f"/api/v1/hostel/tickets/{t_id}/status",
        json={"status": "resolved", "assigned_staff": "Network Team", "resolution_notes": "Replaced PoE switch."},
        headers=staff_headers,
    )
    assert resolve.status_code == 200
    assert resolve.json()["data"]["status"] == "resolved"
    assert resolve.json()["data"]["resolved_at"] is not None

    # 5. Admin / Staff Console & Moderation & Dashboard Summary
    deny_admin = client.get("/api/v1/admin/stats", headers=student_headers)
    assert deny_admin.status_code == 403

    admin_stats = client.get("/api/v1/admin/stats", headers=staff_headers)
    assert admin_stats.status_code == 200
    assert admin_stats.json()["data"]["total_opportunities"] == 1
    assert admin_stats.json()["data"]["active_marketplace_items"] == 1

    mod = client.patch(
        f"/api/v1/admin/marketplace/{item_id}/moderate",
        json={"status": "deactivated"},
        headers=staff_headers,
    )
    assert mod.status_code == 200

    dash = client.get("/api/v1/dashboard/summary", headers=student_headers)
    assert dash.status_code == 200
    assert dash.json()["data"]["active_applications_count"] == 1
    assert dash.json()["data"]["campus_clubs_count"] == 1


def test_smart_campus_matching_and_isolation(client: TestClient):
    from app.core.campus import campuses_match

    # Unit checks
    assert campuses_match("amrita", "amrita vishwa vidyapeetham , coimbatore") is True
    assert campuses_match("Amrita Coimbatore", "amrita vishwa vidyapeetham, coimbatore") is True
    assert campuses_match("Apex Campus", "Beta Campus") is False
    assert campuses_match("IIT Delhi", "IIT Bombay") is False

    # End-to-end Marketplace test with abbreviated campus name
    h1, _ = register_and_login(client, "nik1@amrita.edu", campus_name="amrita vishwa vidyapeetham , coimbatore")
    h2, _ = register_and_login(client, "nik2@amrita.edu", campus_name="amrita")
    h_other, _ = register_and_login(client, "other@mit.edu", campus_name="MIT Manipal")

    post = client.post(
        "/api/v1/marketplace/items",
        json={
            "title": "Casio Scientific Calculator",
            "category": "calculators_lab",
            "description": "Working perfectly with cover.",
            "price": 700,
            "condition": "like_new",
            "contact_method": "campus_email",
            "contact_details": "nik1@amrita.edu",
        },
        headers=h1,
    )
    assert post.status_code == 201

    # Sibling student with shortened campus name sees the listing immediately
    seen_by_h2 = client.get("/api/v1/marketplace/items", headers=h2).json()["data"]
    assert len(seen_by_h2) == 1
    assert seen_by_h2[0]["title"] == "Casio Scientific Calculator"

    # Unrelated campus does NOT see it by default, but CAN see it with scope=all
    assert len(client.get("/api/v1/marketplace/items", headers=h_other).json()["data"]) == 0
    assert len(client.get("/api/v1/marketplace/items?scope=all", headers=h_other).json()["data"]) == 1

    # Public campuses autocomplete lists unique registered names
    campuses = client.get("/api/v1/profile/campuses").json()["data"]
    assert "amrita" in campuses
    assert "MIT Manipal" in campuses
