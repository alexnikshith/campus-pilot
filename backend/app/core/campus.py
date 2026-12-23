import re

# Generic academic words excluded when deciding whether two campus strings refer to the same institution
_CAMPUS_STOPWORDS = {
    "of", "the", "and", "at", "in", "for",
    "university", "college", "institute", "institution", "school",
    "engineering", "technology", "technologies", "science", "sciences",
    "campus", "main", "vishwa", "vidyapeetham", "vidyapeeth", " deemed",
}


def normalize_campus_name(name: str) -> str:
    """Lowercase, strip punctuation, and collapse whitespace."""
    if not name:
        return ""
    cleaned = re.sub(r"[^a-z0-9\s]", " ", name.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def _distinctive_tokens(name: str) -> list[str]:
    norm = normalize_campus_name(name)
    return [tok for tok in norm.split() if len(tok) >= 2 and tok not in _CAMPUS_STOPWORDS]


def campuses_match(campus_a: str, campus_b: str) -> bool:
    """
    Smart campus equivalence check that handles casing, extra punctuation/spaces,
    and shortened institution names while keeping genuinely different campuses isolated.

    Examples:
      - "amrita" vs "amrita vishwa vidyapeetham , coimbatore" -> True
      - "Amrita Coimbatore" vs "amrita vishwa vidyapeetham, coimbatore" -> True
      - "Apex Campus" vs "Beta Campus" -> False
      - "IIT Delhi" vs "IIT Bombay" -> False
    """
    na = normalize_campus_name(campus_a)
    nb = normalize_campus_name(campus_b)
    if not na or not nb:
        return False
    if na == nb:
        return True

    ta = set(_distinctive_tokens(campus_a))
    tb = set(_distinctive_tokens(campus_b))
    if not ta or not tb:
        return False

    # Require the shorter distinctive token set to be completely contained in the longer one
    # AND share at least one meaningful identifier token (>= 4 chars)
    shorter, longer = (ta, tb) if len(ta) <= len(tb) else (tb, ta)
    if shorter.issubset(longer) and any(len(t) >= 4 for t in shorter):
        return True
    return False
