from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash
from app.models.user import User


def _make_user(db: Session, email: str, full_name: str, role: str = "student", campus: str = "Amrita") -> User:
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


def test_short_post_likes_comments_and_permissions(client: TestClient, db_session: Session):
    author = _make_user(db_session, "post_author@campus.edu", "Author")
    peer = _make_user(db_session, "post_peer@campus.edu", "Peer")
    other = _make_user(db_session, "post_other@campus.edu", "Other")

    # Short title/content ("hi") now works!
    create_res = client.post(
        "/api/v1/community/posts",
        json={"post_type": "general", "title": "hi", "content": "hello", "tags": ["react"]},
        headers=_auth(author),
    )
    assert create_res.status_code == 201
    post_id = create_res.json()["data"]["id"]

    # Peer likes post
    like_res = client.post(f"/api/v1/community/posts/{post_id}/like", headers=_auth(peer))
    assert like_res.status_code == 200
    assert like_res.json()["data"]["is_liked"] is True
    assert like_res.json()["data"]["like_count"] == 1

    # Peer adds comment
    comment_res = client.post(
        f"/api/v1/community/posts/{post_id}/comments",
        json={"content": "Awesome post!"},
        headers=_auth(peer),
    )
    assert comment_res.status_code == 201
    comment_id = comment_res.json()["data"]["id"]

    # List posts returns persisted likes & comments
    feed = client.get("/api/v1/community/posts", headers=_auth(peer)).json()["data"]
    matched = [p for p in feed if p["id"] == post_id][0]
    assert matched["like_count"] == 1
    assert matched["is_liked"] is True
    assert matched["comment_count"] == 1
    assert matched["comments"][0]["content"] == "Awesome post!"
    assert matched["comments"][0]["can_delete"] is True

    # Unrelated student cannot delete peer's comment
    assert client.delete(f"/api/v1/community/comments/{comment_id}", headers=_auth(other)).status_code == 403

    # Peer can unlike post
    unlike_res = client.post(f"/api/v1/community/posts/{post_id}/like", headers=_auth(peer))
    assert unlike_res.json()["data"]["is_liked"] is False
    assert unlike_res.json()["data"]["like_count"] == 0

    # Post author can delete comment
    assert client.delete(f"/api/v1/community/comments/{comment_id}", headers=_auth(author)).status_code == 200

    # Verify deleted
    feed_after = client.get("/api/v1/community/posts", headers=_auth(author)).json()["data"]
    matched_after = [p for p in feed_after if p["id"] == post_id][0]
    assert matched_after["comment_count"] == 0
    assert matched_after["like_count"] == 0

    # Verify author received live persistent notifications for like & comment
    notif_res = client.get("/api/v1/notifications", headers=_auth(author))
    assert notif_res.status_code == 200
    notifs = notif_res.json()["data"]["notifications"]
    types = {n["type"] for n in notifs}
    assert "like" in types
    assert "comment" in types
    assert notif_res.json()["data"]["unread_count"] >= 2

    # Mark all read clears unread count
    assert client.post("/api/v1/notifications/read-all", headers=_auth(author)).status_code == 200
    after_read = client.get("/api/v1/notifications", headers=_auth(author)).json()["data"]
    assert after_read["unread_count"] == 0
