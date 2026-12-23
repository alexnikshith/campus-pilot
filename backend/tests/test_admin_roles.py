from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash
from app.models.user import User


def _make_user(db: Session, email: str, full_name: str, role: str, campus: str = "Amrita") -> User:
    u = User(
        email=email,
        full_name=full_name,
        password_hash=get_password_hash("StrongPass@2026!"),
        role=role,
        campus_name=campus,
        is_active=True,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _auth(user: User) -> dict:
    token = create_access_token(subject=str(user.id), claims={"email": user.email, "role": user.role})
    return {"Authorization": f"Bearer {token}"}


def test_admin_can_promote_and_demote_with_immediate_full_access(client: TestClient, db_session: Session):
    admin = _make_user(db_session, "root_admin@campus.edu", "Root Admin", "admin")
    student = _make_user(db_session, "nicky@campus.edu", "Nicky", "student")

    # Before promotion, student cannot access admin endpoints
    assert client.get("/api/v1/admin/stats", headers=_auth(student)).status_code == 403
    assert client.get("/api/v1/auth/admin-check", headers=_auth(student)).status_code == 403

    # Admin promotes student to admin
    promote_res = client.patch(
        f"/api/v1/admin/users/{student.id}/role",
        json={"role": "admin"},
        headers=_auth(admin),
    )
    assert promote_res.status_code == 200
    assert promote_res.json()["data"]["role"] == "admin"

    # Existing JWT from before promotion STILL gets full admin access immediately (DB-backed RBAC)
    student_headers = _auth(student)
    assert client.get("/api/v1/auth/admin-check", headers=student_headers).status_code == 200
    assert client.get("/api/v1/admin/stats", headers=student_headers).status_code == 200
    assert client.get("/api/v1/admin/users", headers=student_headers).status_code == 200

    # Promoted admin can also promote a third user
    third = _make_user(db_session, "third@campus.edu", "Third User", "student")
    promote_third = client.patch(
        f"/api/v1/admin/users/{third.id}/role",
        json={"role": "admin"},
        headers=student_headers,
    )
    assert promote_third.status_code == 200
    assert promote_third.json()["data"]["role"] == "admin"

    # Original admin removes admin from promoted user
    demote_res = client.patch(
        f"/api/v1/admin/users/{student.id}/role",
        json={"role": "student"},
        headers=_auth(admin),
    )
    assert demote_res.status_code == 200
    assert demote_res.json()["data"]["role"] == "student"

    # Demoted user immediately loses admin access
    assert client.get("/api/v1/admin/stats", headers=student_headers).status_code == 403
    assert client.get("/api/v1/auth/admin-check", headers=student_headers).status_code == 403


def test_role_update_security_guardrails(client: TestClient, db_session: Session):
    admin = _make_user(db_session, "solo_admin@campus.edu", "Solo Admin", "admin")
    staff = _make_user(db_session, "staff_user@campus.edu", "Campus Staff", "campus_staff")
    student = _make_user(db_session, "student_user@campus.edu", "Student User", "student")

    # Student cannot promote self
    assert (
        client.patch(
            f"/api/v1/admin/users/{student.id}/role",
            json={"role": "admin"},
            headers=_auth(student),
        ).status_code
        == 403
    )

    # Staff cannot promote self to admin
    assert (
        client.patch(
            f"/api/v1/admin/users/{staff.id}/role",
            json={"role": "admin"},
            headers=_auth(staff),
        ).status_code
        == 403
    )

    # Admin cannot remove own admin access
    self_demote = client.patch(
        f"/api/v1/admin/users/{admin.id}/role",
        json={"role": "student"},
        headers=_auth(admin),
    )
    assert self_demote.status_code == 400

    # Nonexistent user returns 404
    missing = client.patch(
        "/api/v1/admin/users/999999/role",
        json={"role": "admin"},
        headers=_auth(admin),
    )
    assert missing.status_code == 404
