from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash
from app.models.study_assistant import LectureNote
from app.models.user import User


def _make_user(db: Session, email: str, full_name: str, role: str = "student") -> User:
    u = User(
        email=email,
        full_name=full_name,
        password_hash=get_password_hash("StrongPass@2026!"),
        role=role,
        campus_name="Amrita",
        is_active=True,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _auth(user: User) -> dict:
    token = create_access_token(subject=str(user.id), claims={"email": user.email, "role": user.role})
    return {"Authorization": f"Bearer {token}"}


def test_study_chat_general_persistence_and_clear(client: TestClient, db_session: Session):
    student = _make_user(db_session, "chat_student@campus.edu", "Chat Student")
    headers = _auth(student)

    status_res = client.get("/api/v1/study-assistant/chat/status", headers=headers)
    assert status_res.status_code == 200
    assert "active_provider" in status_res.json()["data"]

    send_res = client.post(
        "/api/v1/study-assistant/chat",
        json={"message": "Explain Big-O notation"},
        headers=headers,
    )
    assert send_res.status_code == 200
    payload = send_res.json()["data"]
    assert payload["user_message"]["role"] == "user"
    assert payload["assistant_message"]["role"] == "assistant"
    assert payload["provider"] in ("gemini", "groq", "local")

    hist_res = client.get("/api/v1/study-assistant/chat/history", headers=headers)
    assert hist_res.status_code == 200
    assert len(hist_res.json()["data"]) == 2

    clear_res = client.delete("/api/v1/study-assistant/chat/history", headers=headers)
    assert clear_res.status_code == 200
    assert clear_res.json()["data"]["deleted_count"] == 2

    after_clear = client.get("/api/v1/study-assistant/chat/history", headers=headers)
    assert after_clear.json()["data"] == []


def test_study_chat_grounded_note_and_isolation(client: TestClient, db_session: Session):
    owner = _make_user(db_session, "note_owner@campus.edu", "Note Owner")
    other = _make_user(db_session, "other_student@campus.edu", "Other Student")

    note = LectureNote(
        user_id=owner.id,
        title="OS Deadlocks",
        subject="Operating Systems",
        original_filename="deadlocks.txt",
        storage_filename="deadlocks_test_001.txt",
        file_size_bytes=200,
        extracted_text=(
            "A deadlock occurs when four Coffman conditions hold simultaneously: "
            "mutual exclusion, hold and wait, no preemption, and circular wait."
        ),
        page_count=1,
    )
    db_session.add(note)
    db_session.commit()
    db_session.refresh(note)

    # Owner gets grounded reply from note
    res = client.post(
        "/api/v1/study-assistant/chat",
        json={"message": "What are the Coffman conditions for deadlock?", "note_id": note.id},
        headers=_auth(owner),
    )
    assert res.status_code == 200
    assert "mutual exclusion" in res.json()["data"]["assistant_message"]["content"].lower()

    # Other student cannot chat against owner's private note
    forbidden = client.post(
        "/api/v1/study-assistant/chat",
        json={"message": "Summarize this note", "note_id": note.id},
        headers=_auth(other),
    )
    assert forbidden.status_code == 403
