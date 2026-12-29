from app.core.amrita_email import is_allowed_amrita_email, parse_amrita_email


def test_amrita_email_validation_allows_valid_formats():
    valid_emails = [
        "cb.sc.u4cse23620@cb.students.amrita.edu",
        "cb.en.u4ece22105@cb.students.amrita.edu",
        "cb.en.p2cse24001@cb.students.amrita.edu",
        "cb.sc.i5phy21010@cb.students.amrita.edu",
        "cb.p5mat22003@cb.students.amrita.edu",
        "cb.sc.r1cse23001@cb.students.amrita.edu",
        "faculty.name@cb.amrita.edu",
    ]
    for email in valid_emails:
        allowed, err = is_allowed_amrita_email(email)
        assert allowed, f"Expected {email} to be allowed, got: {err}"


def test_amrita_email_validation_rejects_outsiders():
    invalid_emails = [
        "student@gmail.com",
        "nikshith@yahoo.com",
        "bl.en.u4cse23001@bl.students.amrita.edu",
        "hacker@cb.students.amrita.edu",
        "fake@othercollege.edu",
    ]
    for email in invalid_emails:
        allowed, err = is_allowed_amrita_email(email)
        assert not allowed, f"Expected {email} to be rejected"
        assert err


def test_amrita_email_auto_detects_degree_branch_and_batch():
    ug = parse_amrita_email("cb.sc.u4cse23620@cb.students.amrita.edu")
    assert ug["campus_name"] == "Amrita Vishwa Vidyapeetham, Coimbatore"
    assert ug["degree"] == "B.Tech"
    assert ug["branch"] == "Computer Science and Engineering"
    assert ug["graduation_year"] == 2027

    ece = parse_amrita_email("cb.en.u4ece22105@cb.students.amrita.edu")
    assert ece["degree"] == "B.Tech"
    assert ece["branch"] == "Electronics and Communication Engineering"
    assert ece["graduation_year"] == 2026

    pg = parse_amrita_email("cb.en.p2cse24001@cb.students.amrita.edu")
    assert pg["degree"] == "M.Tech / PG"
    assert pg["graduation_year"] == 2026

    intg = parse_amrita_email("cb.sc.i5phy21010@cb.students.amrita.edu")
    assert intg["degree"] == "Integrated M.Sc / 5-Yr"
    assert intg["branch"] == "Physics"
    assert intg["graduation_year"] == 2026
