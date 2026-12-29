"""
Strict Amrita Vishwa Vidyapeetham (Coimbatore) email validator & roll-number parser.
Exact official programme matrix for UG, Integrated, PG, Ph.D., and Faculty/Staff.
"""
import os
import re
from typing import Dict, Optional, Tuple

AMRITA_CAMPUS_NAME = "Amrita Vishwa Vidyapeetham, Coimbatore"

STUDENT_DOMAIN = "@cb.students.amrita.edu"
STAFF_DOMAIN = "@cb.amrita.edu"

VALID_SCHOOLS = ("en", "sc", "ag", "ps", "mc", "ah", "bu")

# Exact programme code -> (Degree label, duration years)
PROGRAM_MAP: Dict[str, Tuple[str, int]] = {
    "u4": ("B.Tech / UG (4-Yr)", 4),
    "u3": ("UG (3-Yr)", 3),
    "i5": ("Integrated M.Sc. (5-Yr)", 5),
    "p5": ("Integrated (5-Yr)", 5),
    "u5": ("Integrated (5-Yr)", 5),
    "p2": ("PG (M.Tech / M.Sc / MBA / M.A.)", 2),
    "m2": ("PG (2-Yr)", 2),
    "p1": ("PG Diploma", 1),
}

# Exact department code -> Official Programme Name
DEPT_MAP: Dict[str, str] = {
    # UG Engineering & Sciences
    "aee": "Aerospace Engineering",
    "aid": "Artificial Intelligence and Data Science",
    "aie": "Artificial Intelligence and Engineering",
    "are": "Automation and Robotics",
    "che": "Chemical Engineering",
    "cvl": "Civil Engineering",
    "cse": "Computer Science and Engineering",
    "cys": "Cyber Security",
    "cce": "Computer and Communication Engineering",
    "ece": "Electronics and Communication Engineering",
    "eee": "Electrical and Electronics Engineering",
    "elc": "Electrical and Computer Engineering",
    "eac": "Electronics and Computer Engineering",
    "mee": "Mechanical Engineering",
    "agr": "Agriculture",
    "fsn": "Food Science and Nutrition",
    "mac": "Mass Communication",
    "cmn": "Communication",
    # Integrated M.Sc.
    "mat": "Mathematics",
    "das": "Data Science",
    "phy": "Physics",
    # Postgraduate
    "sce": "Structural and Construction Engineering",
    "asb": "MBA (Amrita School of Business)",
    "asd": "M.Sc. Data Science",
}

_SCHOOL_ALT = "|".join(VALID_SCHOOLS)
_PROG_ALT = "u4|u3|i5|p5|u5|p2|m2|p1|d[0-9]|r[0-9]"
_DEPT_ALT = "|".join(sorted(DEPT_MAP.keys(), key=len, reverse=True))

# Strict student pattern:
# cb.<school>.<prog><dept><yy><nnn>@cb.students.amrita.edu  (5 digits: 2-digit year + 3-digit roll)
STRICT_STUDENT_REGEX = re.compile(
    rf"^cb\.(?P<school>{_SCHOOL_ALT})\.(?P<prog>{_PROG_ALT})(?P<dept>{_DEPT_ALT})(?P<yy>\d{{2}})(?P<roll>\d{{3}})@cb\.students\.amrita\.edu$"
)

STAFF_EMAIL_REGEX = re.compile(r"^[a-z0-9._%+-]+@cb\.amrita\.edu$")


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
        match = STRICT_STUDENT_REGEX.match(normalized)
        if not match:
            return (
                False,
                "Invalid Amrita Coimbatore roll email. Expected format like cb.en.u4cse23001@cb.students.amrita.edu (valid school, programme, dept & 5-digit roll).",
            )
        yy = int(match.group("yy"))
        if not (15 <= yy <= 35):
            return False, "Invalid admission year in roll number."
        return True, None

    if normalized.endswith(STAFF_DOMAIN):
        if STAFF_EMAIL_REGEX.match(normalized):
            return True, None
        return False, "Invalid faculty/staff @cb.amrita.edu email address."

    return (
        False,
        "Only official Amrita Coimbatore emails (@cb.students.amrita.edu or @cb.amrita.edu) are allowed.",
    )


def parse_amrita_email(email: str) -> Dict[str, Optional[object]]:
    """
    Auto-detects campus, degree, branch, and graduation year from a valid Amrita Coimbatore email.
    """
    normalized = (email or "").strip().lower()
    if normalized.endswith(STAFF_DOMAIN) and STAFF_EMAIL_REGEX.match(normalized):
        return {"campus_name": AMRITA_CAMPUS_NAME}

    match = STRICT_STUDENT_REGEX.match(normalized)
    if not match:
        return {}

    prog_code = match.group("prog")
    dept_code = match.group("dept")
    yy = int(match.group("yy"))
    admit_year = 2000 + yy

    result: Dict[str, Optional[object]] = {"campus_name": AMRITA_CAMPUS_NAME}
    if prog_code in PROGRAM_MAP:
        degree, duration = PROGRAM_MAP[prog_code]
        if prog_code == "u4" and dept_code in ("agr", "fsn"):
            degree = "B.Sc. (4-Yr)"
        elif prog_code == "p2" and dept_code in ("cse", "aid", "sce"):
            degree = "M.Tech"
        elif prog_code == "p2" and dept_code == "asb":
            degree = "MBA"
        elif prog_code == "p2" and dept_code == "asd":
            degree = "M.Sc."
        elif prog_code == "p2" and dept_code == "cmn":
            degree = "M.A."
        result["degree"] = degree
        result["graduation_year"] = admit_year + duration
    elif prog_code.startswith(("d", "r")):
        result["degree"] = "Ph.D."
        result["graduation_year"] = admit_year + 4

    if dept_code in DEPT_MAP:
        result["branch"] = DEPT_MAP[dept_code]

    return result
