"""
Amrita Vishwa Vidyapeetham (Coimbatore) email validator & roll-number parser.
Supports UG, PG, Integrated 5-year, and PhD email formats.
"""
import os
import re
from typing import Dict, Optional, Tuple

AMRITA_CAMPUS_NAME = "Amrita Vishwa Vidyapeetham, Coimbatore"

# Flexible Amrita Coimbatore patterns:
# - Students: cb.sc.u4cse23620@cb.students.amrita.edu, cb.en.u4ece22105@..., cb.p5...@cb.students.amrita.edu
# - Faculty / Staff: name@cb.amrita.edu
STUDENT_DOMAIN = "@cb.students.amrita.edu"
STAFF_DOMAIN = "@cb.amrita.edu"

STUDENT_EMAIL_REGEX = re.compile(
    r"^cb\.[a-z0-9]+(?:\.[a-z0-9]+)*@cb\.students\.amrita\.edu$"
)
STAFF_EMAIL_REGEX = re.compile(
    r"^[a-z0-9._%+-]+@cb\.amrita\.edu$"
)

# Roll-number extraction pattern: cb.<school>.<prog><dept><yy><roll> or cb.<prog><dept><yy><roll>
ROLL_PARSE_REGEX = re.compile(
    r"^cb\.(?:[a-z]{2,4}\.)?(?P<prog>u4|u3|u5|p5|i5|p2|p1|m2|d2|ph|r\d)(?P<dept>[a-z]{2,4})(?P<yy>\d{2})\d+"
)

PROGRAM_MAP: Dict[str, Tuple[str, int]] = {
    "u4": ("B.Tech", 4),
    "u3": ("B.Sc / B.A", 3),
    "u5": ("Integrated 5-Yr", 5),
    "i5": ("Integrated M.Sc / 5-Yr", 5),
    "p5": ("Integrated 5-Yr", 5),
    "p2": ("M.Tech / PG", 2),
    "m2": ("M.Tech / M.Sc", 2),
    "p1": ("PG Diploma", 1),
    "d2": ("PhD", 4),
    "ph": ("PhD", 4),
}

DEPT_MAP: Dict[str, str] = {
    "cse": "Computer Science and Engineering",
    "cs": "Computer Science",
    "aie": "Artificial Intelligence and Engineering",
    "ai": "Artificial Intelligence",
    "ds": "Data Science",
    "cys": "Cybersecurity",
    "cyb": "Cybersecurity",
    "cce": "Computer and Communication Engineering",
    "ece": "Electronics and Communication Engineering",
    "eee": "Electrical and Electronics Engineering",
    "eac": "Electronics and Computer Engineering",
    "me": "Mechanical Engineering",
    "mee": "Mechanical Engineering",
    "ce": "Civil Engineering",
    "cie": "Civil Engineering",
    "che": "Chemical Engineering",
    "are": "Aerospace Engineering",
    "aer": "Aerospace Engineering",
    "ra": "Robotics and Automation",
    "rae": "Robotics and Automation",
    "phy": "Physics",
    "mat": "Mathematics",
    "chm": "Chemistry",
    "mba": "Business Administration",
    "bus": "Management",
    "mca": "Computer Applications",
    "bca": "Computer Applications",
    "com": "Commerce",
    "eng": "English",
    "law": "Law",
}


def _allowlist() -> set:
    raw = os.getenv("ADMIN_ALLOWLIST_EMAILS", "")
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


def is_campus_restriction_enabled() -> bool:
    raw = os.getenv("ENFORCE_CAMPUS_EMAIL_DOMAIN", "true").strip().lower()
    return raw not in ("false", "0", "no", "off")


def is_allowed_amrita_email(email: str) -> Tuple[bool, Optional[str]]:
    normalized = (email or "").strip().lower()
    if not normalized:
        return False, "Email address is required."

    if normalized in _allowlist():
        return True, None

    if normalized.endswith(STUDENT_DOMAIN):
        if STUDENT_EMAIL_REGEX.match(normalized):
            return True, None
        return (
            False,
            "Student email must follow Amrita Coimbatore format (e.g., cb.sc.u4cseXXXXX@cb.students.amrita.edu).",
        )

    if normalized.endswith(STAFF_DOMAIN):
        if STAFF_EMAIL_REGEX.match(normalized):
            return True, None
        return False, "Invalid faculty/staff @cb.amrita.edu email address."

    return (
        False,
        "Only official Amrita Coimbatore emails (cb...@cb.students.amrita.edu or @cb.amrita.edu) are allowed.",
    )


def parse_amrita_email(email: str) -> Dict[str, Optional[object]]:
    """
    Auto-detects campus, degree, branch, and graduation year from an Amrita Coimbatore email.
    Returns empty dict if not a recognized roll-number format.
    """
    normalized = (email or "").strip().lower()
    if not (normalized.endswith(STUDENT_DOMAIN) or normalized.endswith(STAFF_DOMAIN)):
        return {}

    result: Dict[str, Optional[object]] = {"campus_name": AMRITA_CAMPUS_NAME}
    local = normalized.split("@", 1)[0]
    match = ROLL_PARSE_REGEX.match(local)
    if not match:
        return result

    prog_code = match.group("prog")
    dept_code = match.group("dept")
    yy = int(match.group("yy"))
    admit_year = 2000 + yy if yy <= 50 else 1900 + yy

    prog_info = PROGRAM_MAP.get(prog_code)
    if prog_info:
        degree, duration = prog_info
        result["degree"] = degree
        result["graduation_year"] = admit_year + duration
    elif prog_code.startswith("r"):
        result["degree"] = "PhD"
        result["graduation_year"] = admit_year + 4

    if dept_code in DEPT_MAP:
        result["branch"] = DEPT_MAP[dept_code]

    return result
