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

# Comprehensive multi-department technical & domain skill dictionary
SKILL_KEYWORDS = [
    # Programming Languages
    "Python", "Java", "C++", "C", "C#", "JavaScript", "TypeScript", "SQL", "Go", "Rust",
    "Kotlin", "Swift", "Dart", "R", "MATLAB", "Embedded C", "Verilog", "VHDL", "SystemVerilog",
    "Bash", "Shell Scripting", "Assembly", "HTML", "CSS", "PHP",
    # Web, Mobile & Backend
    "React", "Next.js", "Angular", "Vue", "Node.js", "Express", "FastAPI", "Django", "Flask",
    "Spring Boot", "Flutter", "React Native", "Android", "REST API", "GraphQL", "Tailwind CSS",
    "Microservices", "WebSockets", "Redux", "Bootstrap", "Firebase", "Supabase",
    # Databases
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "Oracle", "DynamoDB", "Elasticsearch",
    # Cloud, DevOps & SRE
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Linux", "Git", "GitHub", "CI/CD",
    "Terraform", "Ansible", "Jenkins", "GitHub Actions", "Nginx", "Prometheus", "Grafana",
    "Helm", "Load Balancing", "Networking", "Monitoring",
    # Core CS & Testing
    "Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "OOP",
    "System Design", "Selenium", "Cypress", "Playwright", "JUnit", "Pytest", "Postman",
    "API Testing", "Unit Testing", "Automation Testing", "Manual Testing", "SDLC", "Agile", "Scrum",
    # Data Science, AI & Analytics
    "PyTorch", "TensorFlow", "Scikit-learn", "Machine Learning", "Deep Learning", "NLP",
    "Computer Vision", "LLMs", "RAG", "LangChain", "OpenAI", "Hugging Face", "Prompt Engineering",
    "Vector Databases", "Pandas", "NumPy", "Statistics", "Excel", "Power BI", "Tableau",
    "Data Visualization", "ETL", "Spark", "Hadoop", "A/B Testing",
    # Cybersecurity
    "Cybersecurity", "Network Security", "SIEM", "Penetration Testing", "Ethical Hacking",
    "OWASP", "Firewalls", "Cryptography", "IDS/IPS", "Burp Suite", "Wireshark", "Kali Linux",
    "SOC", "Vulnerability Assessment", "Incident Response",
    # ECE — Embedded, VLSI, Signal Processing, IoT & Telecom
    "FPGA", "ASIC", "RTL Design", "CMOS", "VLSI", "Cadence", "Xilinx", "Vivado", "ModelSim",
    "Static Timing Analysis", "DFT", "ARM", "STM32", "ESP32", "Arduino", "Raspberry Pi",
    "Microcontrollers", "RTOS", "FreeRTOS", "SPI", "I2C", "UART", "CAN", "PWM", "ADC",
    "PCB Design", "KiCad", "Altium", "Eagle", "LTspice", "PSpice", "Oscilloscope",
    "Signal Processing", "DSP", "Simulink", "RF", "Antenna Design", "Wireless Communication",
    "LTE", "5G", "TCP/IP", "IoT", "MQTT", "BLE", "LoRaWAN", "Firmware", "Device Drivers",
    # EEE — Power Systems, Control, EV & Power Electronics
    "Power Systems", "Power Electronics", "Control Systems", "PLC", "SCADA", "DCS",
    "ETAP", "PSCAD", "LabVIEW", "AutoCAD Electrical", "Switchgear", "Transformers",
    "Protection Relays", "HVDC", "Substations", "Smart Grid", "Renewable Energy", "Solar PV",
    "Battery Management Systems", "BMS", "Electric Vehicles", "EV", "Motor Drives",
    "Inverters", "DC-DC Converters", "Circuit Analysis", "Electrical Machines", "HMI",
    "PID Control", "Power Quality",
    # Mechanical & Robotics
    "AutoCAD", "SolidWorks", "CATIA", "ANSYS", "Creo", "Fusion 360", "NX CAD",
    "GD&T", "FEA", "CFD", "CAD", "CAM", "CNC", "3D Printing", "Thermodynamics",
    "Fluid Mechanics", "Heat Transfer", "Strength of Materials", "Manufacturing",
    "ROS", "ROS2", "Kinematics", "Mechatronics", "Sensors", "Actuators",
    "Six Sigma", "Lean Manufacturing", "Quality Control", "HVAC",
    # Civil & Structural
    "Revit", "STAAD Pro", "ETABS", "SAP2000", "Civil 3D", "Structural Analysis",
    "Surveying", "Geotechnical", "Concrete Technology", "Primavera", "MS Project",
    "Quantity Surveying", "BIM", "AutoCAD Civil", "Estimation & Costing", "Hydrology",
    "Transportation Engineering", "Environmental Engineering",
    # Product, Business & Consulting
    "Jira", "Figma", "Wireframing", "Product Strategy", "Roadmapping", "User Research",
    "Stakeholder Management", "Business Analysis", "Market Research", "Financial Modeling",
    "PowerPoint", "Case Studies", "KPIs", "SQL Analytics",
]

# Grouped role catalog with core required skills per department
ROLE_CATALOG: List[Dict[str, Any]] = [
    # CSE / IT & Software
    {
        "department": "CSE / IT & Software",
        "role": "Software Development Engineer (SDE-1)",
        "skills": ["Data Structures", "Algorithms", "OOP", "SQL", "Git", "Python", "Java", "C++", "DBMS", "Operating Systems"],
    },
    {
        "department": "CSE / IT & Software",
        "role": "Full Stack Developer",
        "skills": ["React", "TypeScript", "JavaScript", "Node.js", "SQL", "REST API", "Git", "Docker", "HTML", "CSS"],
    },
    {
        "department": "CSE / IT & Software",
        "role": "Backend Engineer",
        "skills": ["Python", "FastAPI", "SQL", "PostgreSQL", "Docker", "REST API", "Redis", "Git", "System Design", "Linux"],
    },
    {
        "department": "CSE / IT & Software",
        "role": "Frontend Developer",
        "skills": ["React", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Redux", "REST API", "Git", "Next.js"],
    },
    {
        "department": "CSE / IT & Software",
        "role": "Mobile App Developer (Android / Flutter)",
        "skills": ["Flutter", "Dart", "Kotlin", "Android", "React Native", "REST API", "Firebase", "Git", "OOP", "SQL"],
    },
    {
        "department": "CSE / IT & Software",
        "role": "QA / Test Automation Engineer",
        "skills": ["Selenium", "Cypress", "Playwright", "Python", "Java", "API Testing", "Postman", "Pytest", "SQL", "Git", "Agile"],
    },
    # Data, AI & Cybersecurity
    {
        "department": "Data, AI & Security",
        "role": "Data Science & ML Engineer",
        "skills": ["Python", "SQL", "Machine Learning", "Pandas", "NumPy", "Scikit-learn", "PyTorch", "TensorFlow", "Statistics", "Git"],
    },
    {
        "department": "Data, AI & Security",
        "role": "AI / GenAI Engineer",
        "skills": ["Python", "LLMs", "RAG", "LangChain", "PyTorch", "Hugging Face", "Prompt Engineering", "FastAPI", "Vector Databases", "Docker"],
    },
    {
        "department": "Data, AI & Security",
        "role": "Data Analyst / BI Engineer",
        "skills": ["SQL", "Python", "Excel", "Power BI", "Tableau", "Pandas", "Statistics", "Data Visualization", "ETL", "A/B Testing"],
    },
    {
        "department": "Data, AI & Security",
        "role": "Cybersecurity Analyst",
        "skills": ["Cybersecurity", "Network Security", "Linux", "Wireshark", "SIEM", "OWASP", "Penetration Testing", "Cryptography", "Firewalls", "Python"],
    },
    # Cloud & DevOps
    {
        "department": "Cloud & DevOps",
        "role": "Cloud & DevOps Engineer",
        "skills": ["Docker", "Kubernetes", "AWS", "Linux", "CI/CD", "Terraform", "Git", "GitHub Actions", "Bash", "Monitoring"],
    },
    {
        "department": "Cloud & DevOps",
        "role": "Site Reliability Engineer (SRE)",
        "skills": ["Linux", "Kubernetes", "Docker", "Prometheus", "Grafana", "Python", "Bash", "AWS", "CI/CD", "Networking"],
    },
    # ECE (Electronics & Communication)
    {
        "department": "ECE (Electronics & Comm.)",
        "role": "Embedded Systems Engineer (ECE)",
        "skills": ["Embedded C", "C", "C++", "Microcontrollers", "ARM", "STM32", "RTOS", "SPI", "I2C", "UART"],
    },
    {
        "department": "ECE (Electronics & Comm.)",
        "role": "VLSI / RTL Design Engineer (ECE)",
        "skills": ["Verilog", "SystemVerilog", "VHDL", "RTL Design", "FPGA", "CMOS", "VLSI", "Cadence", "Vivado", "Static Timing Analysis"],
    },
    {
        "department": "ECE (Electronics & Comm.)",
        "role": "Signal Processing & Telecom Engineer (ECE)",
        "skills": ["MATLAB", "Simulink", "DSP", "Signal Processing", "Python", "RF", "Wireless Communication", "LTE", "5G", "TCP/IP"],
    },
    {
        "department": "ECE (Electronics & Comm.)",
        "role": "IoT & Firmware Engineer (ECE)",
        "skills": ["Embedded C", "C", "ESP32", "Arduino", "Raspberry Pi", "IoT", "MQTT", "I2C", "SPI", "PCB Design"],
    },
    # EEE (Electrical & Electronics)
    {
        "department": "EEE (Electrical & Electronics)",
        "role": "Power Systems Engineer (EEE)",
        "skills": ["Power Systems", "ETAP", "PSCAD", "MATLAB", "Simulink", "Transformers", "Switchgear", "Protection Relays", "Smart Grid", "AutoCAD Electrical"],
    },
    {
        "department": "EEE (Electrical & Electronics)",
        "role": "Electrical Design & Control Engineer (EEE)",
        "skills": ["Control Systems", "PLC", "SCADA", "AutoCAD Electrical", "MATLAB", "Simulink", "PID Control", "Electrical Machines", "Circuit Analysis", "LabVIEW"],
    },
    {
        "department": "EEE (Electrical & Electronics)",
        "role": "EV & Power Electronics Engineer (EEE)",
        "skills": ["Power Electronics", "BMS", "Electric Vehicles", "EV", "Inverters", "DC-DC Converters", "Motor Drives", "MATLAB", "Simulink", "CAN"],
    },
    # Mechanical & Robotics
    {
        "department": "Mechanical & Robotics",
        "role": "Mechanical Design Engineer (CAD/CAE)",
        "skills": ["SolidWorks", "AutoCAD", "CATIA", "ANSYS", "Creo", "GD&T", "FEA", "CFD", "Thermodynamics", "Strength of Materials"],
    },
    {
        "department": "Mechanical & Robotics",
        "role": "Robotics & Automation Engineer",
        "skills": ["ROS", "Python", "C++", "Mechatronics", "Kinematics", "Control Systems", "Sensors", "Actuators", "MATLAB", "Arduino"],
    },
    # Civil & Structural
    {
        "department": "Civil & Structural",
        "role": "Civil & Structural Engineer",
        "skills": ["AutoCAD", "STAAD Pro", "ETABS", "Revit", "Structural Analysis", "Concrete Technology", "Surveying", "Geotechnical", "BIM", "MS Project"],
    },
    # Product & Consulting
    {
        "department": "Product & Business",
        "role": "Product Analyst / Associate PM",
        "skills": ["SQL", "Excel", "Product Strategy", "A/B Testing", "Jira", "Figma", "Wireframing", "User Research", "Agile", "KPIs"],
    },
    {
        "department": "Product & Business",
        "role": "Business / Technology Consultant",
        "skills": ["Excel", "PowerPoint", "SQL", "Power BI", "Business Analysis", "Stakeholder Management", "Market Research", "Case Studies", "Agile", "KPIs"],
    },
]

ROLE_CORE_SKILLS: Dict[str, List[str]] = {entry["role"]: entry["skills"] for entry in ROLE_CATALOG}
ROLE_DEPARTMENT_MAP: Dict[str, str] = {entry["role"]: entry["department"] for entry in ROLE_CATALOG}

# Skill synonyms so resumes phrased differently still get fair credit
SKILL_ALIASES: Dict[str, List[str]] = {
    "Data Structures": ["dsa", "data structure", "data structures and algorithms"],
    "Algorithms": ["dsa", "algorithm", "algorithms"],
    "OOP": ["object oriented programming", "object-oriented", "oops"],
    "DBMS": ["database management", "dbms"],
    "Operating Systems": ["operating system", "os concepts"],
    "Computer Networks": ["computer network", "cn"],
    "Machine Learning": ["ml", "machine learning"],
    "Deep Learning": ["dl", "deep learning"],
    "Natural Language Processing": ["nlp"],
    "REST API": ["rest", "restful", "rest apis"],
    "CI/CD": ["ci/cd", "cicd", "continuous integration"],
    "Embedded C": ["embedded c", "embedded programming"],
    "BMS": ["bms", "battery management"],
    "EV": ["ev", "electric vehicle", "electric vehicles"],
    "Electric Vehicles": ["ev", "electric vehicle", "electric vehicles"],
    "DSP": ["dsp", "digital signal processing"],
    "VLSI": ["vlsi", "very large scale integration"],
    "PCB Design": ["pcb", "printed circuit board"],
    "STAAD Pro": ["staad", "staad.pro", "staad pro"],
    "Power Electronics": ["power electronics", "power electronic"],
    "Power Systems": ["power systems", "power system"],
    "Control Systems": ["control systems", "control system"],
    "GD&T": ["gd&t", "geometric dimensioning"],
    "Static Timing Analysis": ["sta", "static timing"],
    "A/B Testing": ["a/b test", "ab testing"],
}

REQUIRED_SECTIONS = {
    "education": ["education", "b.tech", "b.e.", "m.tech", "cgpa", "university", "college", "degree"],
    "skills": ["skills", "technologies", "tech stack", "languages", "tools", "technical skills"],
    "projects": ["projects", "project", "github", "built", "developed", "capstone"],
    "experience": ["experience", "internship", "intern", "work history", "employment", "hackathon", "training"],
}


def _extract_skills(text: str) -> List[str]:
    lower = text.lower()
    found: List[str] = []
    for sk in SKILL_KEYWORDS:
        candidates = [sk.lower()] + [a.lower() for a in SKILL_ALIASES.get(sk, [])]
        matched = False
        for cand in candidates:
            pattern = r"(?<![a-zA-Z0-9])" + re.escape(cand) + r"(?![a-zA-Z0-9])"
            if re.search(pattern, lower):
                matched = True
                break
        if matched and sk not in found:
            found.append(sk)
    return found


def analyze_resume_text(text: str, target_role: str) -> Tuple[List[str], Decimal, Dict[str, Any]]:
    """Role-specific ATS Rubric Engine (0 to 100 across 5 weighted dimensions)."""
    lower = text.lower()
    words = text.split()
    word_count = len(words)

    resolved_role = target_role if target_role in ROLE_CORE_SKILLS else "Software Development Engineer (SDE-1)"
    department = ROLE_DEPARTMENT_MAP.get(resolved_role, "CSE / IT & Software")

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

    # 3. Skills Match vs Target Role (30 pts) — core comparison engine!
    extracted_skills = _extract_skills(text)
    role_reqs = ROLE_CORE_SKILLS[resolved_role]
    matched_role_skills = [s for s in role_reqs if s in extracted_skills]
    missing_role_skills = [s for s in role_reqs if s not in extracted_skills]
    extra_skills = [s for s in extracted_skills if s not in role_reqs]
    role_skill_match_pct = int(round((len(matched_role_skills) / max(1, len(role_reqs))) * 100))

    # 25 pts strictly from role-required skill overlap + up to 5 pts for breadth of additional relevant skills
    skills_score = min(
        30,
        int(round((len(matched_role_skills) / max(1, len(role_reqs))) * 25 + min(5, len(extra_skills) * 0.5))),
    )

    if role_skill_match_pct >= 75:
        fit_verdict = "Strong Match"
    elif role_skill_match_pct >= 50:
        fit_verdict = "Good Match"
    elif role_skill_match_pct >= 25:
        fit_verdict = "Moderate Match"
    else:
        fit_verdict = "Needs Upskilling"

    # 4. Quantified Impact & Action Verbs (20 pts)
    metrics_matches = re.findall(
        r"\b\d+(?:\.\d+)?%|\b\d+\+|\b\d+x\b|\$\d+|\b\d+\s*(?:ms|users|requests|projects|hrs|hours|days|watts|kv|mhz|ghz)\b",
        lower,
    )
    action_verbs = [
        "built", "engineered", "designed", "implemented", "optimized", "reduced",
        "increased", "launched", "automated", "led", "architected", "deployed",
        "simulated", "fabricated", "tested", "validated", "modeled", "analyzed",
    ]
    verbs_found = [v for v in action_verbs if re.search(rf"\b{v}\b", lower)]
    impact_score = min(10, len(metrics_matches) * 3) + min(10, len(verbs_found) * 2)

    # 5. Formatting & Length (15 pts)
    if 250 <= word_count <= 900:
        length_score = 10
    elif 120 <= word_count < 250 or 900 < word_count <= 1300:
        length_score = 6
    else:
        length_score = 3
    bullet_bonus = 5 if any(ch in text for ch in ["•", "- ", "* ", "\n"]) else 2
    format_score = length_score + bullet_bonus

    total = min(100, contact_score + section_score + skills_score + impact_score + format_score)

    strengths: List[str] = []
    improvements: List[str] = []

    if role_skill_match_pct >= 60:
        strengths.append(
            f"Strong role alignment for {resolved_role}: {len(matched_role_skills)}/{len(role_reqs)} core skills matched ({role_skill_match_pct}%)."
        )
    elif matched_role_skills:
        strengths.append(
            f"Matched {len(matched_role_skills)}/{len(role_reqs)} core skills for {resolved_role}: {', '.join(matched_role_skills[:5])}."
        )
    else:
        improvements.append(
            f"Very low skill overlap with {resolved_role}. Your resume may be tailored for a different department/role — try re-scoring against another role."
        )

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
        improvements.append("Quantify project achievements with numbers (e.g., 'reduced latency by 35%' or 'improved efficiency by 18%').")

    if missing_role_skills:
        improvements.append(
            f"To boost your {resolved_role} score, add genuine experience/keywords for: {', '.join(missing_role_skills[:6])}."
        )

    analysis = {
        "target_role": resolved_role,
        "department": department,
        "fit_verdict": fit_verdict,
        "role_skill_match_pct": role_skill_match_pct,
        "role_required_skills": role_reqs,
        "extra_skills": extra_skills,
        "word_count": word_count,
        "dimension_scores": {
            "contact_info": {"score": contact_score, "max": 15},
            "section_completeness": {"score": section_score, "max": 20},
            "skills_match": {"score": skills_score, "max": 30},
            "quantified_impact": {"score": impact_score, "max": 20},
            "formatting_length": {"score": format_score, "max": 15},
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
    def list_roles(self) -> List[Dict[str, Any]]:
        return ROLE_CATALOG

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

    def reanalyze_resume(
        self,
        db: Session,
        user: User,
        resume_id: int,
        target_role: str,
    ) -> ResumeResponse:
        resume = db.get(Resume, resume_id)
        if not resume:
            raise EntityNotFoundException("Resume", resume_id)
        if resume.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot re-analyze another student's resume.")
        text = (resume.extracted_text or "").strip()
        if len(text) < 20:
            raise BadRequestException("Stored resume text is too short to re-analyze. Please re-upload.")

        skills, score, analysis = analyze_resume_text(text, target_role)
        resume.extracted_skills = skills
        resume.ats_score = score
        resume.analysis_json = analysis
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
