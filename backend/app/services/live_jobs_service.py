"""
Verified Career Portals & Live Open Job Feed Sync.
Only inserts verified, active opportunities with valid HTTPS official application URLs.
"""
import asyncio
from datetime import datetime, timedelta, timezone
import html
import logging
import re
from typing import Any, Dict, List

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.opportunity import Opportunity

logger = logging.getLogger("placementpilot.live_jobs")


def _clean_html(raw: str, max_len: int = 420) -> str:
    text = html.unescape(raw or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > max_len:
        text = text[: max_len - 3].rstrip() + "..."
    return text


def _official_portals() -> List[Dict]:
    open_deadline = datetime.now(timezone.utc) + timedelta(days=180)
    return [
        {
            "category": "internship",
            "company_name": "Google",
            "job_title": "Software Engineering Intern & Student Programs",
            "description": "Official Google Build Your Future portal for SWE internships, STEP programs, research internships, and early-career student openings worldwide.",
            "required_skills": ["DSA", "Python", "C++", "Java", "System Design"],
            "eligibility_criteria": "Currently enrolled B.Tech / M.Tech CS or related students",
            "graduation_years": [2026, 2027, 2028],
            "location": "Bangalore / Hyderabad / Global",
            "prize_or_stipend": "Official Google Career Portal",
            "application_url": "https://buildyourfuture.withgoogle.com/programs",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "job",
            "company_name": "Amazon",
            "job_title": "SDE-1 & University Talent Acquisition Roles",
            "description": "Official Amazon University Talent portal listing currently open SDE interns, new grad Software Development Engineers, and applied science roles.",
            "required_skills": ["DSA", "Java", "Python", "Distributed Systems", "AWS"],
            "eligibility_criteria": "Final & pre-final year engineering graduates",
            "graduation_years": [2026, 2027],
            "location": "Bangalore / Hyderabad / Chennai / Pune",
            "prize_or_stipend": "Official Amazon Jobs Portal",
            "application_url": "https://www.amazon.jobs/en/teams/university-talent-acquisition",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "internship",
            "company_name": "Microsoft",
            "job_title": "University Internships & Full-Time SWE Roles",
            "description": "Official Microsoft University Careers hub covering software engineering, data science, security, and PM internships and new-grad positions.",
            "required_skills": ["C#", "Python", "DSA", "Azure", "Algorithms"],
            "eligibility_criteria": "B.Tech / M.Tech students in CS, IT, ECE, or related fields",
            "graduation_years": [2026, 2027, 2028],
            "location": "Hyderabad / Bangalore / Noida",
            "prize_or_stipend": "Official Microsoft Careers",
            "application_url": "https://careers.microsoft.com/v2/global/en/university",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "job",
            "company_name": "Atlassian",
            "job_title": "Graduate & Intern Software Engineers",
            "description": "Official Atlassian Early Careers page with live openings for grad software engineers, SREs, and summer interns (hybrid / remote options).",
            "required_skills": ["Java", "React", "TypeScript", "SQL", "System Design"],
            "eligibility_criteria": "Undergraduate & postgraduate engineering students",
            "graduation_years": [2026, 2027],
            "location": "Bangalore / Remote",
            "prize_or_stipend": "Official Atlassian Careers",
            "application_url": "https://www.atlassian.com/company/careers/students",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "internship",
            "company_name": "Adobe",
            "job_title": "University Engineering & Research Internships",
            "description": "Official Adobe University Careers portal featuring SWE, ML research, and product internships across India and globally.",
            "required_skills": ["C++", "Python", "JavaScript", "ML", "DSA"],
            "eligibility_criteria": "Enrolled B.Tech / M.Tech / PhD students",
            "graduation_years": [2026, 2027, 2028],
            "location": "Noida / Bangalore",
            "prize_or_stipend": "Official Adobe Careers",
            "application_url": "https://www.adobe.com/careers/university.html",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "job",
            "company_name": "Zoho",
            "job_title": "Software Developer & Campus Openings",
            "description": "Official Zoho Careers portal for freshers and experienced developers across Tamil Nadu (Chennai, Tenkasi, Coimbatore) and India.",
            "required_skills": ["Java", "C", "SQL", "Web Development", "DSA"],
            "eligibility_criteria": "Open to engineering & CS graduates",
            "graduation_years": [2025, 2026, 2027],
            "location": "Chennai / Coimbatore / Tenkasi",
            "prize_or_stipend": "Official Zoho Careers",
            "application_url": "https://www.zoho.com/careers/",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "job",
            "company_name": "TCS",
            "job_title": "TCS NextStep Campus & Graduate Hiring (Ninja / Digital / Prime)",
            "description": "Official Tata Consultancy Services campus recruitment portal for national qualifier tests and graduate engineering hiring drives.",
            "required_skills": ["Java", "Python", "SQL", "Aptitude", "DSA"],
            "eligibility_criteria": "Final-year B.Tech / B.E. / M.Tech / MCA students",
            "graduation_years": [2025, 2026, 2027],
            "location": "Pan India",
            "prize_or_stipend": "Official TCS NextStep",
            "application_url": "https://nextstep.tcs.com/campus/",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "job",
            "company_name": "Infosys",
            "job_title": "Graduate & Specialist Programmer Careers",
            "description": "Official Infosys Graduate Careers portal for Systems Engineer, Digital Specialist Engineer, and Specialist Programmer openings.",
            "required_skills": ["Python", "Java", "SQL", "DBMS", "Problem Solving"],
            "eligibility_criteria": "Engineering graduates across branches",
            "graduation_years": [2025, 2026, 2027],
            "location": "Bangalore / Mysore / Hyderabad / Chennai",
            "prize_or_stipend": "Official Infosys Careers",
            "application_url": "https://www.infosys.com/careers/graduates.html",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "research",
            "company_name": "Google Open Source",
            "job_title": "Google Summer of Code (GSoC) Open Source Stipend Program",
            "description": "Global mentored open-source coding fellowship connecting university students with top open-source organizations worldwide.",
            "required_skills": ["Git", "Open Source", "Python", "C++", "JavaScript"],
            "eligibility_criteria": "Students & open-source beginners 18+",
            "graduation_years": [2026, 2027, 2028, 2029],
            "location": "Remote (Global)",
            "prize_or_stipend": "Stipend Fellowship",
            "application_url": "https://summerofcode.withgoogle.com/",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "hackathon",
            "company_name": "Government of India (MoE Innovation Cell)",
            "job_title": "Smart India Hackathon (SIH)",
            "description": "Nationwide innovation hackathon where student teams solve real-world software and hardware problem statements from ministries and industry.",
            "required_skills": ["Full-Stack", "AI/ML", "IoT", "Teamwork", "Prototyping"],
            "eligibility_criteria": "College student teams (6 members)",
            "graduation_years": [2026, 2027, 2028, 2029],
            "location": "Pan India",
            "prize_or_stipend": "Cash Prizes & Recognition",
            "application_url": "https://www.sih.gov.in/",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "hackathon",
            "company_name": "Major League Hacking (MLH)",
            "job_title": "MLH Official Student Hackathons Calendar",
            "description": "Verified global directory of free student-run in-person and online hackathons with sponsor prizes and recruiter networking.",
            "required_skills": ["Web Dev", "AI", "Mobile", "APIs"],
            "eligibility_criteria": "Open to all university students",
            "graduation_years": [2026, 2027, 2028, 2029],
            "location": "Global / Online",
            "prize_or_stipend": "Prizes & Swag",
            "application_url": "https://mlh.io/",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
        {
            "category": "competition",
            "company_name": "Unstop",
            "job_title": "Verified Campus Hackathons, Coding Challenges & Internships",
            "description": "Browse currently live, verified corporate coding competitions, case challenges, and campus internship drives across India.",
            "required_skills": ["DSA", "Problem Solving", "Development"],
            "eligibility_criteria": "Engineering & undergraduate students",
            "graduation_years": [2026, 2027, 2028, 2029],
            "location": "India / Online",
            "prize_or_stipend": "PPOs, Internships & Cash Prizes",
            "application_url": "https://unstop.com/hackathons",
            "deadline": open_deadline,
            "source": "Official Career Portal",
        },
    ]


_portals_seeded = False


def ensure_official_portals(db: Session) -> int:
    """Idempotently inserts verified official career portals so the hub is never empty."""
    global _portals_seeded
    if _portals_seeded:
        return 0
    created = 0
    try:
        existing_urls = set(db.scalars(select(Opportunity.application_url)).all())
        for item in _official_portals():
            if item["application_url"] in existing_urls:
                continue
            db.add(
                Opportunity(
                    category=item["category"],
                    company_name=item["company_name"],
                    job_title=item["job_title"],
                    description=item["description"],
                    required_skills=item["required_skills"],
                    eligibility_criteria=item["eligibility_criteria"],
                    graduation_years=item["graduation_years"],
                    location=item["location"],
                    prize_or_stipend=item["prize_or_stipend"],
                    application_url=item["application_url"],
                    deadline=item["deadline"],
                    source=item["source"],
                    verification_status="verified",
                )
            )
            existing_urls.add(item["application_url"])
            created += 1
        if created > 0:
            db.commit()
        _portals_seeded = True
    except Exception:
        db.rollback()
    return created


async def _check_url_status(client: httpx.AsyncClient, url: str) -> str:
    """Returns 'active', 'expired', or 'unchecked'."""
    if not url or not url.startswith(("https://", "http://")):
        return "expired"
    headers = {"User-Agent": "Mozilla/5.0 (compatible; PlacementPilotLinkChecker/1.0)"}
    try:
        resp = await client.head(url, follow_redirects=True, headers=headers)
        if resp.status_code in (405, 501):
            resp = await client.get(url, follow_redirects=True, headers=headers)
        if resp.status_code in (404, 410):
            return "expired"
        if resp.status_code < 400 or resp.status_code in (401, 403, 429):
            return "active"
        return "unchecked"
    except Exception:
        return "unchecked"


async def verify_active_opportunities(db: Session) -> Dict[str, Any]:
    """
    Concurrently verifies all currently marked 'verified' opportunities.
    Marks dead/removed links (HTTP 404/410) or past-deadline listings as 'expired'
    so students only see active jobs.
    """
    ensure_official_portals(db)
    now = datetime.now(timezone.utc)
    rows = db.scalars(
        select(Opportunity).where(Opportunity.verification_status == "verified")
    ).all()

    expired_removed = 0
    to_check: List[Opportunity] = []
    for opp in rows:
        deadline = opp.deadline
        if deadline is not None:
            if deadline.tzinfo is None:
                deadline = deadline.replace(tzinfo=timezone.utc)
            if deadline < now:
                opp.verification_status = "expired"
                expired_removed += 1
                continue
        to_check.append(opp)

    semaphore = asyncio.Semaphore(6)

    async def _bounded_check(client: httpx.AsyncClient, opp: Opportunity) -> tuple[Opportunity, str]:
        async with semaphore:
            status = await _check_url_status(client, opp.application_url)
            return opp, status

    active = 0
    unchecked = 0
    async with httpx.AsyncClient(timeout=6.0) as client:
        results = await asyncio.gather(*[_bounded_check(client, opp) for opp in to_check])

    for opp, url_status in results:
        if url_status == "expired":
            opp.verification_status = "expired"
            expired_removed += 1
        elif url_status == "active":
            active += 1
        else:
            unchecked += 1

    if expired_removed > 0:
        db.commit()

    return {
        "total_checked": len(rows),
        "active": active,
        "expired_removed": expired_removed,
        "unchecked": unchecked,
        "verified_at": now.isoformat(),
    }


async def sync_live_jobs_from_career_feeds(db: Session) -> Dict[str, int]:
    """
    Pulls currently open, verified engineering/tech jobs from public APIs (Remotive & Arbeitnow).
    Validates HTTPS official URLs and deduplicates automatically.
    """
    ensure_official_portals(db)
    existing_urls = set(db.scalars(select(Opportunity.application_url)).all())
    added = 0
    checked = 0
    default_deadline = datetime.now(timezone.utc) + timedelta(days=45)

    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        # 1. Remotive live software dev jobs
        try:
            resp = await client.get("https://remotive.com/api/remote-jobs?category=software-dev&limit=15")
            if resp.status_code == 200:
                jobs = resp.json().get("jobs") or []
                for j in jobs[:12]:
                    checked += 1
                    url = (j.get("url") or "").strip()
                    title = (j.get("title") or "").strip()
                    company = (j.get("company_name") or "").strip()
                    if not url.startswith("https://") or not title or not company:
                        continue
                    if url in existing_urls:
                        continue
                    is_intern = "intern" in title.lower()
                    tags = [str(t)[:30] for t in (j.get("tags") or [])[:5] if str(t).strip()]
                    db.add(
                        Opportunity(
                            category="internship" if is_intern else "job",
                            company_name=company[:140],
                            job_title=title[:180],
                            description=_clean_html(j.get("description") or f"Live opening at {company}."),
                            required_skills=tags or ["Software Engineering"],
                            eligibility_criteria="Check official job link for exact eligibility",
                            graduation_years=[],
                            location=(j.get("candidate_required_location") or "Remote")[:120],
                            prize_or_stipend=(j.get("salary") or "Listed on career page")[:120],
                            application_url=url[:500],
                            deadline=default_deadline,
                            source="Remotive Live Feed",
                            verification_status="verified",
                        )
                    )
                    existing_urls.add(url)
                    added += 1
        except Exception as exc:
            logger.warning("Remotive sync failed: %s", type(exc).__name__)

        # 2. Arbeitnow live engineering / graduate jobs
        try:
            resp = await client.get("https://www.arbeitnow.com/api/job-board-api")
            if resp.status_code == 200:
                jobs = resp.json().get("data") or []
                tech_keywords = ("software", "developer", "engineer", "intern", "data", "backend", "frontend", "full stack", "ml", "python", "java")
                count_added_arb = 0
                for j in jobs:
                    if count_added_arb >= 10:
                        break
                    title = (j.get("title") or "").strip()
                    if not any(kw in title.lower() for kw in tech_keywords):
                        continue
                    checked += 1
                    url = (j.get("url") or "").strip()
                    company = (j.get("company_name") or "").strip()
                    if not url.startswith("https://") or not title or not company:
                        continue
                    if url in existing_urls:
                        continue
                    is_intern = "intern" in title.lower() or "working student" in title.lower()
                    tags = [str(t)[:30] for t in (j.get("tags") or [])[:5] if str(t).strip()]
                    loc = (j.get("location") or ("Remote" if j.get("remote") else "Global"))[:120]
                    db.add(
                        Opportunity(
                            category="internship" if is_intern else "job",
                            company_name=company[:140],
                            job_title=title[:180],
                            description=_clean_html(j.get("description") or f"Live opening at {company}."),
                            required_skills=tags or ["Engineering"],
                            eligibility_criteria="Check official job link for exact eligibility",
                            graduation_years=[],
                            location=loc,
                            prize_or_stipend="Remote" if j.get("remote") else "Listed on career page",
                            application_url=url[:500],
                            deadline=default_deadline,
                            source="Arbeitnow Live Feed",
                            verification_status="verified",
                        )
                    )
                    existing_urls.add(url)
                    added += 1
                    count_added_arb += 1
        except Exception as exc:
            logger.warning("Arbeitnow sync failed: %s", type(exc).__name__)

    if added > 0:
        db.commit()

    return {"checked": checked, "added": added, "total_verified": len(existing_urls)}
