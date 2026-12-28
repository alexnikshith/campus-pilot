"""
Sandboxed Demo Preview helpers & synthetic datasets.
Demo accounts can explore the full CampusPilot experience visually without
ever seeing real student details, internal data, or mutating production records.
"""
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from app.core.exceptions import ForbiddenException

DEMO_DOMAIN = "@campuspilot.demo"
DEMO_CAMPUS_NAME = "CampusPilot Demo Sandbox"
DEMO_STUDENT_EMAIL = f"student.demo{DEMO_DOMAIN}"
DEMO_ADMIN_EMAIL = f"admin.demo{DEMO_DOMAIN}"


def is_demo_user(user: Any) -> bool:
    email = getattr(user, "email", "") or ""
    return email.lower().endswith(DEMO_DOMAIN)


def ensure_not_demo(user: Any) -> None:
    if is_demo_user(user):
        raise ForbiddenException(
            "Demo Preview Mode is read-only. Real campus records and internal controls cannot be modified."
        )


def get_demo_stats() -> Dict[str, int]:
    return {
        "total_users": 1248,
        "total_students": 1220,
        "total_questions": 280,
        "total_assessments": 13,
        "completed_attempts": 3840,
        "total_study_plans": 690,
        "total_resumes": 912,
        "total_mock_interviews": 540,
        "total_lecture_notes": 415,
        "total_opportunities": 34,
        "verified_opportunities": 34,
        "active_marketplace_items": 48,
        "total_clubs": 18,
        "open_facility_tickets": 7,
        "total_facility_tickets": 62,
    }


def get_demo_users() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "id": 9001,
            "full_name": "Aarav Sharma (Sample)",
            "email": "aarav.sample@sandbox.edu",
            "role": "student",
            "campus_name": DEMO_CAMPUS_NAME,
            "is_active": True,
            "created_at": (now - timedelta(days=42)).isoformat(),
        },
        {
            "id": 9002,
            "full_name": "Priya Nair (Sample)",
            "email": "priya.sample@sandbox.edu",
            "role": "campus_staff",
            "campus_name": DEMO_CAMPUS_NAME,
            "is_active": True,
            "created_at": (now - timedelta(days=90)).isoformat(),
        },
        {
            "id": 9003,
            "full_name": "Rohan Iyer (Sample)",
            "email": "rohan.sample@sandbox.edu",
            "role": "student",
            "campus_name": DEMO_CAMPUS_NAME,
            "is_active": True,
            "created_at": (now - timedelta(days=28)).isoformat(),
        },
        {
            "id": 9004,
            "full_name": "Ananya Menon (Sample)",
            "email": "ananya.sample@sandbox.edu",
            "role": "admin",
            "campus_name": DEMO_CAMPUS_NAME,
            "is_active": True,
            "created_at": (now - timedelta(days=120)).isoformat(),
        },
        {
            "id": 9005,
            "full_name": "Vikram Rao (Sample)",
            "email": "vikram.sample@sandbox.edu",
            "role": "student",
            "campus_name": DEMO_CAMPUS_NAME,
            "is_active": False,
            "created_at": (now - timedelta(days=60)).isoformat(),
        },
    ]


def get_demo_marketplace() -> List[Dict[str, Any]]:
    return [
        {
            "id": 9101,
            "title": "Engineering Mathematics Textbook (Sample)",
            "campus_name": DEMO_CAMPUS_NAME,
            "category": "textbooks",
            "price": 350.0,
            "status": "available",
            "seller_id": 9001,
        },
        {
            "id": 9102,
            "title": "Casio FX-991EX Scientific Calculator (Sample)",
            "campus_name": DEMO_CAMPUS_NAME,
            "category": "electronics",
            "price": 800.0,
            "status": "available",
            "seller_id": 9003,
        },
    ]


def get_demo_tickets() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "id": 9201,
            "title": "Sample Hostel WiFi Slowness",
            "facility_area": "hostel",
            "category": "internet_wifi",
            "block_or_building": "Demo Block A",
            "room_number": "204",
            "urgency": "medium",
            "status": "in_progress",
            "reporter_id": 9001,
            "created_at": (now - timedelta(hours=6)).isoformat(),
        },
        {
            "id": 9202,
            "title": "Sample Study Hall Projector Check",
            "facility_area": "academic_block",
            "category": "electricity",
            "block_or_building": "Demo Academic Block",
            "room_number": "Lab 3",
            "urgency": "low",
            "status": "resolved",
            "reporter_id": 9003,
            "created_at": (now - timedelta(days=2)).isoformat(),
        },
    ]


def get_demo_broadcasts() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "title": "Sample Campus Placement Orientation",
            "message": "Demo notice: Mock interviews and resume reviews are open for all final-year students.",
            "actor_name": "CampusPilot Demo Admin",
            "link": "/opportunities",
            "recipient_count": 1220,
            "read_count": 845,
            "created_at": (now - timedelta(hours=5)).isoformat(),
        },
        {
            "title": "Sample Weekly Coding Contest",
            "message": "Demo notice: Join this Sunday's DSA sprint to boost your readiness score.",
            "actor_name": "CampusPilot Demo Admin",
            "link": "/coding",
            "recipient_count": 1248,
            "read_count": 980,
            "created_at": (now - timedelta(days=2)).isoformat(),
        },
    ]
