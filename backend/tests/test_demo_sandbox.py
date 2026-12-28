from app.models.user import User


def test_demo_login_and_sandbox_isolation(client, db_session):
    # Create a real student in the DB — demo accounts must NEVER see this user
    real_student = User(
        full_name="Real Private Student",
        email="private.real@amrita.edu",
        password_hash="hashed_pw",
        role="student",
        campus_name="Amrita",
        is_active=True,
    )
    db_session.add(real_student)
    db_session.commit()

    # 1. Student Demo login works
    s_resp = client.post("/api/v1/auth/demo-login", json={"role": "student"})
    assert s_resp.status_code == 200
    s_token = s_resp.json()["data"]["access_token"]
    assert s_token
    assert s_resp.json()["data"]["user"]["email"].endswith("@campuspilot.demo")

    # Student demo cannot access /admin
    assert client.get("/api/v1/admin/users", headers={"Authorization": f"Bearer {s_token}"}).status_code == 403

    # 2. Admin Demo login works
    a_resp = client.post("/api/v1/auth/demo-login", json={"role": "admin"})
    assert a_resp.status_code == 200
    a_token = a_resp.json()["data"]["access_token"]
    a_headers = {"Authorization": f"Bearer {a_token}"}

    # 3. Admin Demo sees ONLY synthetic sample users — NEVER real users
    users_resp = client.get("/api/v1/admin/users", headers=a_headers)
    assert users_resp.status_code == 200
    emails = [u["email"] for u in users_resp.json()["data"]]
    assert "private.real@amrita.edu" not in emails
    assert all(e.endswith("@sandbox.edu") for e in emails)

    # 4. Admin Demo cannot mutate real data (all blocked with 403)
    assert client.patch(
        f"/api/v1/admin/users/{real_student.id}/role",
        json={"role": "admin"},
        headers=a_headers,
    ).status_code == 403
    assert client.patch(
        f"/api/v1/admin/users/{real_student.id}/status",
        json={"is_active": False},
        headers=a_headers,
    ).status_code == 403
    assert client.delete(f"/api/v1/admin/users/{real_student.id}", headers=a_headers).status_code == 403
    assert client.post(
        "/api/v1/admin/broadcast",
        json={"title": "Test", "message": "Should fail in demo", "audience": "all"},
        headers=a_headers,
    ).status_code == 403
