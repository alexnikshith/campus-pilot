import io
import os
import re
import uuid
from decimal import Decimal
from typing import Any, Dict, List, Tuple
from fastapi import UploadFile
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BadRequestException, EntityNotFoundException, ForbiddenException
from app.models.resume import Resume
from app.models.user import User
from app.schemas.resume import ResumeResponse, ResumeTextAnalyzeRequest

SKILL_KEYWORDS = [
    "Python", "Java", "C++", "C", "JavaScript", "TypeScript", "SQL", "Go", "Rust",
    "React", "Next.js", "Angular", "Vue", "Node.js", "Express", "FastAPI", "Django", "Flask", "Spring Boot",
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "Firebase",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Linux", "Git", "GitHub", "CI/CD",
    "Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "OOP", "System Design",
    "REST API", "GraphQL", "Tailwind CSS", "HTML", "CSS", "PyTorch", "TensorFlow", "Machine Learning", "Pandas", "NumPy",
]

ROLE_CORE_SKILLS: Dict[str, List[str]] = {
    "Software Development Engineer (SDE-1)": ["Data Structures", "Algorithms", "OOP", "SQL", "Git", "Python", "Java", "C++", "DBMS", "Operating Systems"],
    "Full Stack Developer": ["React", "TypeScript", "JavaScript", "Node.js", "SQL", "REST API", "Git", "Docker", "HTML", "CSS"],
    "Backend Engineer": ["Python", "FastAPI", "SQL", "PostgreSQL", "Docker", "REST API", "Redis", "Git", "System Design", "Linux"],
    "Data Science & ML Engineer": ["Python", "SQL", "Machine Learning", "Pandas", "NumPy", "PyTorch", "TensorFlow", "Git", "Algorithms"],
}

REQUIRED_SECTIONS = {
    "education": ["education", "b.tech", "b.e.", "cgpa", "university", "college", "degree"],
    "skills": ["skills", "technologies", "tech stack", "languages", "tools"],
    "projects": ["projects", "project", "github", "built", "developed"],
    "experience": ["experience", "internship", "intern", "work history", "employment", "hackathon"],
}


def analyze_resume_text(text: str, target_role: str) -> Tuple[List[str], Decimal, Dict[str, Any]]:
    """Deterministic ATS Rubric Engine (0 to 100 across 5 weighted dimensions)."""
    lower = text.lower()
    words = text.split()
    word_count = len(words)

    # 1. Contact Info (15 pts)
    has_email = bool(re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text))
    has_phone = bool(re.search(r"(\+?\d{1,3}[\s-]?)?\d{10}", re.sub(r"[()-]", "", text)))
    has_links = any(tok in lower for tok in ["github.com", "linkedin.com", "portfolio", "http://", "https://"])
    contact_score = (6 if has_email else 0) + (5 if has_phone else 0) + (4 if has_links else 0)

    # 2. Section Completeness (20 pts)
    found_sections = [
        sec for sec, kws in REQUIRED_SECTIONS.items() if any(kw in lower for kw in kws)
    ]
    missing_sections = [sec for sec in REQUIRED_SECTIONS if sec not in found_sections]
    section_score = int(round((len(found_sections) / len(REQUIRED_SECTIONS)) * 20))

    # 3. Skills Match vs Target Role (25 pts)
    extracted_skills: List[str] = []
    for sk in SKILL_KEYWORDS:
        pattern = r"(?<![a-zA-Z0-9])" + re.escape(sk.lower()) + r"(?![a-zA-Z0-9])"
        if re.search(pattern, lower):
            extracted_skills.append(sk)

    role_reqs = ROLE_CORE_SKILLS.get(target_role, ROLE_CORE_SKILLS["Software Development Engineer (SDE-1)"])
    matched_role_skills = [s for s in role_reqs if s in extracted_skills]
    missing_role_skills = [s for s in role_reqs if s not in extracted_skills]
    skills_score = min(25, int(round((len(matched_role_skills) / max(1, len(role_reqs))) * 20 + min(5, len(extracted_skills) * 0.5))))

    # 4. Quantified Impact & Action Verbs (20 pts)
    metrics_matches = re.findall(r"\b\d+(?:\.\d+)?%|\b\d+\+|\b\d+x\b|\$\d+|\b\d+\s*(?:ms|users|requests|projects|hrs|hours|days)\b", lower)
    action_verbs = ["built", "engineered", "designed", "implemented", "optimized", "reduced", "increased", "launched", "automated", "led", "architected", "deployed"]
    verbs_found = [v for v in action_verbs if re.search(rf"\b{v}\b", lower)]
    impact_score = min(10, len(metrics_matches) * 3) + min(10, len(verbs_found) * 2)

    # 5. Formatting & Length (20 pts)
    if 250 <= word_count <= 900:
        length_score = 12
    elif 120 <= word_count < 250 or 900 < word_count <= 1300:
        length_score = 8
    else:
        length_score = 4
    bullet_bonus = 8 if any(ch in text for ch in ["•", "- ", "* ", "\n"]) else 4
    format_score = length_score + bullet_bonus

    total = min(100, contact_score + section_score + skills_score + impact_score + format_score)

    strengths: List[str] = []
    improvements: List[str] = []

    if has_email and has_phone:
        strengths.append("Contact details (email and phone) are clearly detectable by ATS parsers.")
    else:
        improvements.append("Include both a professional email address and a 10-digit contact number.")

    if not has_links:
        improvements.append("Add clickable GitHub, LinkedIn, or live portfolio URLs.")
    else:
        strengths.append("External profile links (GitHub/LinkedIn/portfolio) detected.")

    if not missing_sections:
        strengths.append("All core engineering resume sections (Education, Skills, Projects, Experience) are present.")
    else:
        improvements.append(f"Add clearly labeled sections for: {', '.join(s.title() for s in missing_sections)}.")

    if len(metrics_matches) >= 2:
        strengths.append(f"Quantified impact metrics found ({len(metrics_matches)} measurable results).")
    else:
        improvements.append("Quantify project achievements with numbers (e.g., 'reduced API latency by 35%').")

    if missing_role_skills:
        improvements.append(
            f"Consider adding relevant {target_role} keywords you have experience with: {', '.join(missing_role_skills[:5])}."
        )

    analysis = {
        "target_role": target_role,
        "word_count": word_count,
        "dimension_scores": {
            "contact_info": {"score": contact_score, "max": 15},
            "section_completeness": {"score": section_score, "max": 20},
            "skills_match": {"score": skills_score, "max": 25},
            "quantified_impact": {"score": impact_score, "max": 20},
            "formatting_length": {"score": format_score, "max": 20},
        },
        "found_sections": found_sections,
        "missing_sections": missing_sections,
        "matched_role_skills": matched_role_skills,
        "missing_role_skills": missing_role_skills,
        "action_verbs_found": verbs_found,
        "metrics_detected_count": len(metrics_matches),
        "strengths": strengths,
        "improvements": improvements,
        "format_check": (
            "Optimal ATS word count and clean structure."
            if 250 <= word_count <= 900
            else f"Current word count is {word_count}. Aim for 300–850 words for a crisp 1-page engineering resume."
        ),
    }

    return extracted_skills, Decimal(f"{total:.2f}"), analysis


class ResumeService:
    async def upload_and_analyze_pdf(
        self,
        db: Session,
        user: User,
        file: UploadFile,
        target_role: str = "Software Development Engineer (SDE-1)",
    ) -> ResumeResponse:
        if not file.filename or not file.filename.lower().endswith(".pdf"):
            raise BadRequestException("Only PDF (.pdf) resume files are accepted.")

        content = await file.read()
        if len(content) == 0:
            raise BadRequestException("Uploaded file is empty.")
        if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
            raise BadRequestException("Resume PDF exceeds the maximum allowed size of 5 MB.")
        if not content.startswith(b"%PDF"):
            raise BadRequestException("Invalid PDF file signature (magic-byte check failed).")

        try:
            reader = PdfReader(io.BytesIO(content))
            extracted_pages = [(page.extract_text() or "") for page in reader.pages]
            extracted_text = "\n".join(extracted_pages).strip()
        except Exception:
            raise BadRequestException("Could not parse text from PDF. Ensure the file is a valid text-based PDF.")

        if len(extracted_text) < 20:
            raise BadRequestException("PDF contains insufficient extractable text. Avoid image-only scanned PDFs.")

        storage_filename = f"{uuid.uuid4().hex}.pdf"
        # Persist file safely if writable filesystem exists (graceful fallback on serverless)
        try:
            resumes_dir = os.path.join(settings.STORAGE_DIR, "resumes")
            os.makedirs(resumes_dir, exist_ok=True)
            with open(os.path.join(resumes_dir, storage_filename), "wb") as f:
                f.write(content)
        except OSError:
            pass

        skills, score, analysis = analyze_resume_text(extracted_text, target_role)
        safe_original = os.path.basename(file.filename)[:250]

        resume = Resume(
            user_id=user.id,
            original_filename=safe_original,
            storage_filename=storage_filename,
            file_size_bytes=len(content),
            mime_type="application/pdf",
            extracted_text=extracted_text,
            extracted_skills=skills,
            ats_score=score,
            analysis_json=analysis,
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)
        return ResumeResponse.model_validate(resume)

    def analyze_raw_text(
        self,
        db: Session,
        user: User,
        payload: ResumeTextAnalyzeRequest,
    ) -> ResumeResponse:
        skills, score, analysis = analyze_resume_text(payload.resume_text, payload.target_role)
        safe_name = os.path.basename(payload.title)[:250]
        if not safe_name.lower().endswith((".pdf", ".txt")):
            safe_name = f"{safe_name}.txt"
        raw_bytes = payload.resume_text.encode("utf-8")

        resume = Resume(
            user_id=user.id,
            original_filename=safe_name,
            storage_filename=f"text_{uuid.uuid4().hex}.txt",
            file_size_bytes=len(raw_bytes),
            mime_type="text/plain",
            extracted_text=payload.resume_text,
            extracted_skills=skills,
            ats_score=score,
            analysis_json=analysis,
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)
        return ResumeResponse.model_validate(resume)

    def list_resumes(self, db: Session, user: User) -> List[ResumeResponse]:
        items = db.scalars(
            select(Resume)
            .where(Resume.user_id == user.id)
            .order_by(Resume.created_at.desc(), Resume.id.desc())
        ).all()
        return [ResumeResponse.model_validate(r) for r in items]

    def get_resume(self, db: Session, user: User, resume_id: int) -> ResumeResponse:
        resume = db.get(Resume, resume_id)
        if not resume:
            raise EntityNotFoundException("Resume", resume_id)
        if resume.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot access another student's resume.")
        return ResumeResponse.model_validate(resume)

    def delete_resume(self, db: Session, user: User, resume_id: int) -> None:
        resume = db.get(Resume, resume_id)
        if not resume:
            raise EntityNotFoundException("Resume", resume_id)
        if resume.user_id != user.id and user.role != "admin":
            raise ForbiddenException("You cannot delete another student's resume.")
        try:
            path = os.path.join(settings.STORAGE_DIR, "resumes", resume.storage_filename)
            if os.path.exists(path):
                os.remove(path)
        except OSError:
            pass
        db.delete(resume)
        db.commit()


resume_service = ResumeService()
