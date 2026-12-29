from app.core.amrita_email import is_allowed_amrita_email, parse_amrita_email


def test_strict_amrita_email_allows_all_official_programmes():
    valid_emails = [
        # UG
        "cb.en.u4aee23001@cb.students.amrita.edu",
        "cb.en.u4aid23001@cb.students.amrita.edu",
        "cb.en.u4are23001@cb.students.amrita.edu",
        "cb.en.u4che23001@cb.students.amrita.edu",
        "cb.en.u4cvl23001@cb.students.amrita.edu",
        "cb.en.u4cse23001@cb.students.amrita.edu",
        "cb.sc.u4cse23620@cb.students.amrita.edu",
        "cb.en.u4cys23001@cb.students.amrita.edu",
        "cb.en.u4cce23001@cb.students.amrita.edu",
        "cb.en.u4ece23001@cb.students.amrita.edu",
        "cb.en.u4eee23001@cb.students.amrita.edu",
        "cb.en.u4elc23001@cb.students.amrita.edu",
        "cb.en.u4mee23001@cb.students.amrita.edu",
        "cb.ag.u4agr23001@cb.students.amrita.edu",
        "cb.ps.u4fsn23001@cb.students.amrita.edu",
        "cb.mc.u3mac23001@cb.students.amrita.edu",
        "cb.ah.u3cmn23001@cb.students.amrita.edu",
        # Integrated
        "cb.sc.i5mat23001@cb.students.amrita.edu",
        "cb.sc.i5das23001@cb.students.amrita.edu",
        "cb.sc.i5che23001@cb.students.amrita.edu",
        "cb.sc.i5phy23001@cb.students.amrita.edu",
        # PG
        "cb.en.p2cse23001@cb.students.amrita.edu",
        "cb.en.p2aid23001@cb.students.amrita.edu",
        "cb.en.p2sce23001@cb.students.amrita.edu",
        "cb.bu.p2asb23001@cb.students.amrita.edu",
        "cb.ps.p2asd23001@cb.students.amrita.edu",
        "cb.ah.p2cmn23001@cb.students.amrita.edu",
        # Ph.D.
        "cb.en.d2cse23001@cb.students.amrita.edu",
        "cb.en.d1cys23001@cb.students.amrita.edu",
        "cb.sc.d2che23001@cb.students.amrita.edu",
        "cb.sc.d2phy23001@cb.students.amrita.edu",
        "cb.en.d2cvl23001@cb.students.amrita.edu",
        # Faculty / Staff
        "faculty.name@cb.amrita.edu",
    ]
    for email in valid_emails:
        allowed, err = is_allowed_amrita_email(email)
        assert allowed, f"Expected {email} to be allowed, got: {err}"


def test_strict_amrita_email_rejects_all_fake_patterns():
    invalid_emails = [
        "cb.ep.u7sss555@cb.students.amrita.edu",
        "nikshith@cb.students.amrita.edu",
        "cb.sc.u4cse23222@cb.students.edu",
        "student@gmail.com",
        "bl.en.u4cse23001@bl.students.amrita.edu",
        "cb.en.u4cse23@cb.students.amrita.edu",
        "cb.en.u4zzz23001@cb.students.amrita.edu",
        "cb.en.u4cse99001@cb.students.amrita.edu",
    ]
    for email in invalid_emails:
        allowed, err = is_allowed_amrita_email(email)
        assert not allowed, f"Expected {email} to be rejected"
        assert err


def test_strict_amrita_email_auto_detects_official_programmes():
    ug = parse_amrita_email("cb.en.u4cse23001@cb.students.amrita.edu")
    assert ug["branch"] == "Computer Science and Engineering"
    assert ug["graduation_year"] == 2027

    mba = parse_amrita_email("cb.bu.p2asb23001@cb.students.amrita.edu")
    assert mba["degree"] == "MBA"
    assert mba["graduation_year"] == 2025

    phd = parse_amrita_email("cb.sc.d2phy23001@cb.students.amrita.edu")
    assert phd["degree"] == "Ph.D."
    assert phd["branch"] == "Physics"
    assert phd["graduation_year"] == 2027

    assert parse_amrita_email("cb.ep.u7sss555@cb.students.amrita.edu") == {}
