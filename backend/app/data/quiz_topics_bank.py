"""
Idempotent expanded quiz topics & questions bank.
Adds 6 new placement & CS quiz topics (30 MCQs + 6 assessments) safely without duplicating rows.
"""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.assessment import Assessment, AssessmentQuestion, Question

EXPANDED_TOPIC_ASSESSMENTS: List[Dict] = [
    {
        "title": "System Design Fundamentals Quiz",
        "description": "Test scalability concepts: load balancing, caching, sharding, CAP theorem, and message queues.",
        "duration_minutes": 12,
        "passing_percentage": Decimal("60.0"),
        "subject": "System Design",
        "questions": [
            {
                "topic": "CAP Theorem",
                "difficulty": "medium",
                "question_text": "According to the CAP theorem, during a network partition a distributed data store must choose between:",
                "options": [{"id": "A", "text": "Consistency and Latency"}, {"id": "B", "text": "Consistency and Availability"}, {"id": "C", "text": "Durability and Atomicity"}, {"id": "D", "text": "Availability and Sharding"}],
                "correct_option": "B",
                "explanation": "Under a network partition (P), a system can guarantee either Consistency (CP) or Availability (AP), not both simultaneously.",
            },
            {
                "topic": "Caching",
                "difficulty": "easy",
                "question_text": "Which caching strategy checks the cache first, queries the database on a miss, and populates the cache before returning?",
                "options": [{"id": "A", "text": "Write-Through"}, {"id": "B", "text": "Cache-Aside (Lazy Loading)"}, {"id": "C", "text": "Write-Behind"}, {"id": "D", "text": "Read-Only Mirror"}],
                "correct_option": "B",
                "explanation": "In Cache-Aside, the application reads from cache first and populates it from the DB on cache misses.",
            },
            {
                "topic": "Load Balancing",
                "difficulty": "medium",
                "question_text": "Why is Consistent Hashing preferred over simple modulo hashing (`hash(key) % N`) in distributed caches?",
                "options": [{"id": "A", "text": "It removes the need for replication"}, {"id": "B", "text": "It minimizes key remapping when servers are added or removed"}, {"id": "C", "text": "It guarantees zero collisions"}, {"id": "D", "text": "It encrypts keys automatically"}],
                "correct_option": "B",
                "explanation": "Consistent hashing remaps only roughly K/N keys when a node joins or leaves instead of nearly all keys.",
            },
            {
                "topic": "Database Scaling",
                "difficulty": "medium",
                "question_text": "Splitting a very large table's rows across multiple independent database servers by a shard key is called:",
                "options": [{"id": "A", "text": "Vertical Partitioning"}, {"id": "B", "text": "Horizontal Sharding"}, {"id": "C", "text": "Normalization"}, {"id": "D", "text": "Indexing"}],
                "correct_option": "B",
                "explanation": "Horizontal sharding distributes rows across multiple database instances to scale write throughput and storage.",
            },
            {
                "topic": "Asynchronous Systems",
                "difficulty": "easy",
                "question_text": "Which component best decouples producers and consumers to absorb sudden traffic spikes without dropping requests?",
                "options": [{"id": "A", "text": "Message Queue"}, {"id": "B", "text": "DNS Resolver"}, {"id": "C", "text": "Static CDN"}, {"id": "D", "text": "ARP Table"}],
                "correct_option": "A",
                "explanation": "Message queues (e.g., Kafka, SQS, RabbitMQ) buffer asynchronous jobs and let consumers process at a sustainable rate.",
            },
        ],
    },
    {
        "title": "SQL & Database Queries Mastery",
        "description": "Sharpen joins, aggregations, window functions, indexing, and query execution order.",
        "duration_minutes": 12,
        "passing_percentage": Decimal("60.0"),
        "subject": "SQL & Databases",
        "questions": [
            {
                "topic": "Query Execution Order",
                "difficulty": "medium",
                "question_text": "In standard SQL logical query processing, which clause is evaluated BEFORE `SELECT`?",
                "options": [{"id": "A", "text": "ORDER BY"}, {"id": "B", "text": "HAVING"}, {"id": "C", "text": "LIMIT"}, {"id": "D", "text": "OFFSET"}],
                "correct_option": "B",
                "explanation": "Logical order is FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.",
            },
            {
                "topic": "Joins",
                "difficulty": "easy",
                "question_text": "Which SQL join returns all rows from the left table and matched rows from the right table (NULL when unmatched)?",
                "options": [{"id": "A", "text": "INNER JOIN"}, {"id": "B", "text": "LEFT OUTER JOIN"}, {"id": "C", "text": "RIGHT OUTER JOIN"}, {"id": "D", "text": "CROSS JOIN"}],
                "correct_option": "B",
                "explanation": "LEFT JOIN keeps every row from the left table and fills unmatched right columns with NULL.",
            },
            {
                "topic": "Window Functions",
                "difficulty": "hard",
                "question_text": "What is the key difference between `RANK()` and `DENSE_RANK()` when two rows tie for 1st place?",
                "options": [{"id": "A", "text": "RANK() assigns 1, 1, 3 while DENSE_RANK() assigns 1, 1, 2"}, {"id": "B", "text": "RANK() ignores ties"}, {"id": "C", "text": "DENSE_RANK() skips numbers"}, {"id": "D", "text": "There is no difference"}],
                "correct_option": "A",
                "explanation": "RANK() leaves gaps after ties; DENSE_RANK() assigns consecutive integers without gaps.",
            },
            {
                "topic": "Filtering",
                "difficulty": "easy",
                "question_text": "Which clause is used to filter grouped results produced by `GROUP BY`?",
                "options": [{"id": "A", "text": "WHERE"}, {"id": "B", "text": "HAVING"}, {"id": "C", "text": "DISTINCT"}, {"id": "D", "text": "PARTITION BY"}],
                "correct_option": "B",
                "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups.",
            },
            {
                "topic": "Indexing",
                "difficulty": "medium",
                "question_text": "Which data structure underlies most default relational database indexes supporting range queries efficiently?",
                "options": [{"id": "A", "text": "Hash Table"}, {"id": "B", "text": "B+ Tree"}, {"id": "C", "text": "Stack"}, {"id": "D", "text": "Bloom Filter"}],
                "correct_option": "B",
                "explanation": "B+ Trees keep sorted keys with linked leaf nodes, making both point and range lookups fast.",
            },
        ],
    },
    {
        "title": "OOP & Design Patterns Quiz",
        "description": "Core object-oriented principles, SOLID design, and classic Gang of Four patterns.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "OOP & Design Patterns",
        "questions": [
            {
                "topic": "SOLID Principles",
                "difficulty": "medium",
                "question_text": "Which SOLID principle states that classes should be open for extension but closed for modification?",
                "options": [{"id": "A", "text": "Single Responsibility Principle"}, {"id": "B", "text": "Open/Closed Principle"}, {"id": "C", "text": "Liskov Substitution Principle"}, {"id": "D", "text": "Interface Segregation Principle"}],
                "correct_option": "B",
                "explanation": "The Open/Closed Principle encourages extending behavior via abstractions rather than modifying stable code.",
            },
            {
                "topic": "Design Patterns",
                "difficulty": "easy",
                "question_text": "Which creational design pattern ensures a class has only one instance and provides a global access point to it?",
                "options": [{"id": "A", "text": "Factory Method"}, {"id": "B", "text": "Singleton"}, {"id": "C", "text": "Observer"}, {"id": "D", "text": "Adapter"}],
                "correct_option": "B",
                "explanation": "Singleton restricts instantiation of a class to a single shared instance.",
            },
            {
                "topic": "Polymorphism",
                "difficulty": "easy",
                "question_text": "Method overriding in subclasses resolved at runtime is known as:",
                "options": [{"id": "A", "text": "Compile-time polymorphism"}, {"id": "B", "text": "Dynamic (runtime) polymorphism"}, {"id": "C", "text": "Encapsulation"}, {"id": "D", "text": "Operator overloading"}],
                "correct_option": "B",
                "explanation": "Runtime polymorphism dispatches overridden method calls based on the actual object type.",
            },
            {
                "topic": "Behavioral Patterns",
                "difficulty": "medium",
                "question_text": "Which pattern allows multiple dependents to be notified automatically when a subject's state changes?",
                "options": [{"id": "A", "text": "Observer"}, {"id": "B", "text": "Decorator"}, {"id": "C", "text": "Builder"}, {"id": "D", "text": "Facade"}],
                "correct_option": "A",
                "explanation": "Observer establishes a one-to-many publish/subscribe dependency between objects.",
            },
            {
                "topic": "Composition",
                "difficulty": "medium",
                "question_text": "Why do software engineers generally prefer 'composition over inheritance'?",
                "options": [{"id": "A", "text": "Inheritance is slower at CPU level"}, {"id": "B", "text": "Composition keeps coupling lower and behavior more flexible at runtime"}, {"id": "C", "text": "Composition prevents unit testing"}, {"id": "D", "text": "Inheritance cannot use constructors"}],
                "correct_option": "B",
                "explanation": "Composition avoids rigid class hierarchies and lets you swap behaviors cleanly.",
            },
        ],
    },
    {
        "title": "Cloud & DevOps Basics Quiz",
        "description": "Docker, Kubernetes, CI/CD pipelines, and cloud-native architecture fundamentals.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Cloud & DevOps",
        "questions": [
            {
                "topic": "Containers",
                "difficulty": "easy",
                "question_text": "How does a Docker container differ primarily from a traditional Virtual Machine?",
                "options": [{"id": "A", "text": "Containers share the host OS kernel and are much lighter"}, {"id": "B", "text": "Containers require a separate hypervisor per process"}, {"id": "C", "text": "Containers only run on Windows"}, {"id": "D", "text": "VMs cannot run Linux"}],
                "correct_option": "A",
                "explanation": "Containers isolate processes via namespaces/cgroups while sharing the host kernel.",
            },
            {
                "topic": "CI/CD",
                "difficulty": "easy",
                "question_text": "What is the main goal of Continuous Integration (CI)?",
                "options": [{"id": "A", "text": "Manually copy code to production once a quarter"}, {"id": "B", "text": "Automatically build and test code changes frequently on merge"}, {"id": "C", "text": "Disable version control"}, {"id": "D", "text": "Replace databases with static files"}],
                "correct_option": "B",
                "explanation": "CI catches integration bugs early via automated builds and test suites on every push/PR.",
            },
            {
                "topic": "Kubernetes",
                "difficulty": "medium",
                "question_text": "What is the smallest deployable computing unit in Kubernetes?",
                "options": [{"id": "A", "text": "Cluster"}, {"id": "B", "text": "Node"}, {"id": "C", "text": "Pod"}, {"id": "D", "text": "Ingress"}],
                "correct_option": "C",
                "explanation": "A Pod wraps one or more tightly coupled containers sharing network and storage.",
            },
            {
                "topic": "Cloud Services",
                "difficulty": "easy",
                "question_text": "Serverless functions (like AWS Lambda or Vercel Functions) scale primarily by:",
                "options": [{"id": "A", "text": "Running a fixed VM 24/7"}, {"id": "B", "text": "Spinning up instances automatically on demand per request"}, {"id": "C", "text": "Buying physical racks"}, {"id": "D", "text": "Manual SSH restarts"}],
                "correct_option": "B",
                "explanation": "Serverless runtimes scale automatically from zero to match incoming request volume.",
            },
            {
                "topic": "Infrastructure",
                "difficulty": "medium",
                "question_text": "Managing servers and cloud resources via version-controlled config files (e.g., Terraform) is called:",
                "options": [{"id": "A", "text": "Blue-Green Clicking"}, {"id": "B", "text": "Infrastructure as Code (IaC)"}, {"id": "C", "text": "Monolithic Scaling"}, {"id": "D", "text": "DNS Hijacking"}],
                "correct_option": "B",
                "explanation": "IaC makes infrastructure reproducible, auditable, and easy to roll back.",
            },
        ],
    },
    {
        "title": "Web Development & REST APIs Quiz",
        "description": "HTTP methods, status codes, CORS, JWT authentication, and modern frontend basics.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Web & REST APIs",
        "questions": [
            {
                "topic": "HTTP Methods",
                "difficulty": "easy",
                "question_text": "Which HTTP method is designed to be idempotent for replacing an existing resource at a known URI?",
                "options": [{"id": "A", "text": "POST"}, {"id": "B", "text": "PUT"}, {"id": "C", "text": "CONNECT"}, {"id": "D", "text": "TRACE"}],
                "correct_option": "B",
                "explanation": "PUT replaces the target resource and repeating the same PUT request leaves the same final state.",
            },
            {
                "topic": "HTTP Status Codes",
                "difficulty": "easy",
                "question_text": "Which HTTP status code means the request succeeded authentication but the user lacks permission?",
                "options": [{"id": "A", "text": "401 Unauthorized"}, {"id": "B", "text": "403 Forbidden"}, {"id": "C", "text": "404 Not Found"}, {"id": "D", "text": "409 Conflict"}],
                "correct_option": "B",
                "explanation": "401 indicates missing/invalid authentication; 403 indicates authenticated but unauthorized access.",
            },
            {
                "topic": "Browser Security",
                "difficulty": "medium",
                "question_text": "What does CORS (Cross-Origin Resource Sharing) control?",
                "options": [{"id": "A", "text": "Database indexing speed"}, {"id": "B", "text": "Which external origins a browser allows to read API responses"}, {"id": "C", "text": "Password hashing algorithm"}, {"id": "D", "text": "TLS certificate expiry"}],
                "correct_option": "B",
                "explanation": "CORS uses HTTP headers to tell browsers whether cross-origin frontend scripts may access a response.",
            },
            {
                "topic": "JWT",
                "difficulty": "medium",
                "question_text": "What are the three Base64URL-encoded parts of a standard JWT?",
                "options": [{"id": "A", "text": "Key, Salt, Hash"}, {"id": "B", "text": "Header, Payload, Signature"}, {"id": "C", "text": "User, Role, Password"}, {"id": "D", "text": "Scheme, Host, Path"}],
                "correct_option": "B",
                "explanation": "A JWT is formatted as `header.payload.signature`.",
            },
            {
                "topic": "React",
                "difficulty": "easy",
                "question_text": "Why should list items in React carry a stable unique `key` prop?",
                "options": [{"id": "A", "text": "To encrypt DOM elements"}, {"id": "B", "text": "To help React reconcile which items changed, added, or removed"}, {"id": "C", "text": "To enable CSS grid"}, {"id": "D", "text": "To replace useState"}],
                "correct_option": "B",
                "explanation": "Stable keys allow accurate virtual DOM diffing without unnecessary remounts or stale state.",
            },
        ],
    },
    {
        "title": "Cybersecurity Basics Quiz",
        "description": "OWASP essentials: SQL injection, XSS, CSRF, password hashing, and TLS fundamentals.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Cybersecurity",
        "questions": [
            {
                "topic": "SQL Injection",
                "difficulty": "easy",
                "question_text": "What is the single most effective defense against SQL Injection attacks?",
                "options": [{"id": "A", "text": "Parameterized queries / prepared statements"}, {"id": "B", "text": "Hiding SQL tables with CSS"}, {"id": "C", "text": "Base64 encoding passwords"}, {"id": "D", "text": "Using HTTP instead of HTTPS"}],
                "correct_option": "A",
                "explanation": "Parameterized queries separate SQL code from user input data so input cannot alter query syntax.",
            },
            {
                "topic": "Password Security",
                "difficulty": "easy",
                "question_text": "Why should user passwords be stored using Argon2id/bcrypt instead of plain SHA-256?",
                "options": [{"id": "A", "text": "SHA-256 is too slow"}, {"id": "B", "text": "Argon2id/bcrypt are intentionally slow and salted to resist brute-force attacks"}, {"id": "C", "text": "Argon2id allows decrypting passwords"}, {"id": "D", "text": "SHA-256 cannot hash letters"}],
                "correct_option": "B",
                "explanation": "Password KDFs include per-user salt and tunable work factors making GPU cracking impractical.",
            },
            {
                "topic": "XSS",
                "difficulty": "medium",
                "question_text": "Which vulnerability occurs when an attacker injects malicious JavaScript that executes in victims' browsers?",
                "options": [{"id": "A", "text": "Cross-Site Scripting (XSS)"}, {"id": "B", "text": "Buffer Overrun"}, {"id": "C", "text": "ARP Spoofing"}, {"id": "D", "text": "DNS Amplification"}],
                "correct_option": "A",
                "explanation": "XSS runs attacker-controlled scripts in a trusted site's browser origin unless output is properly escaped.",
            },
            {
                "topic": "Transport Security",
                "difficulty": "easy",
                "question_text": "What primary security guarantees does HTTPS (TLS) provide?",
                "options": [{"id": "A", "text": "Encryption, integrity, and server authentication"}, {"id": "B", "text": "Automatic SQL backups"}, {"id": "C", "text": "DDoS immunity"}, {"id": "D", "text": "Zero bugs in code"}],
                "correct_option": "A",
                "explanation": "TLS encrypts traffic in transit, prevents tampering, and authenticates the server via certificates.",
            },
            {
                "topic": "Least Privilege",
                "difficulty": "medium",
                "question_text": "The Principle of Least Privilege recommends that a user or service should:",
                "options": [{"id": "A", "text": "Always run as root/admin"}, {"id": "B", "text": "Have only the minimum permissions necessary to perform its task"}, {"id": "C", "text": "Share one global password"}, {"id": "D", "text": "Disable audit logging"}],
                "correct_option": "B",
                "explanation": "Minimizing permissions limits blast radius if an account or service is compromised.",
            },
        ],
    },
]

_expanded_quiz_seeded = False


def ensure_expanded_quiz_content(db: Session) -> int:
    """
    Idempotently inserts the 6 new topic assessments & 30 questions if missing.
    Safe to call on cold start — never duplicates existing questions or assessments.
    """
    global _expanded_quiz_seeded
    if _expanded_quiz_seeded:
        return 0

    created_count = 0
    now = datetime.now(timezone.utc)
    try:
        for block in EXPANDED_TOPIC_ASSESSMENTS:
            existing_a = db.scalar(select(Assessment).where(Assessment.title == block["title"]))
            if existing_a:
                continue

            q_objs: List[Question] = []
            for qd in block["questions"]:
                existing_q = db.scalar(select(Question).where(Question.question_text == qd["question_text"]))
                if existing_q:
                    q_objs.append(existing_q)
                else:
                    q = Question(
                        subject=block["subject"],
                        topic=qd["topic"],
                        difficulty=qd["difficulty"],
                        question_text=qd["question_text"],
                        question_type="mcq",
                        options=qd["options"],
                        correct_option=qd["correct_option"],
                        explanation=qd["explanation"],
                        marks=1,
                        is_active=True,
                        created_at=now,
                        updated_at=now,
                    )
                    db.add(q)
                    db.flush()
                    q_objs.append(q)

            assessment = Assessment(
                title=block["title"],
                description=block["description"],
                assessment_type="subject_mock",
                duration_minutes=block["duration_minutes"],
                total_marks=len(q_objs),
                passing_percentage=block["passing_percentage"],
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(assessment)
            db.flush()

            for idx, q in enumerate(q_objs, start=1):
                db.add(
                    AssessmentQuestion(
                        assessment_id=assessment.id,
                        question_id=q.id,
                        order_index=idx,
                        marks=1,
                    )
                )
            created_count += 1

        if created_count > 0:
            db.commit()
        _expanded_quiz_seeded = True
    except Exception:
        db.rollback()
    return created_count
