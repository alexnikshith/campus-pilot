"""
Idempotent production content seeder for PlacementPilot.
Seeds ONLY public assessment questions (all 6 core placement subjects) and 3 assessments.
Does NOT create any hardcoded demo user or admin passwords.

Usage (PowerShell):
  $env:DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"
  .\backend\.venv\Scripts\python.exe backend\scripts\seed_production_content.py
"""
from datetime import datetime, timezone
from decimal import Decimal
import os
import sys

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import select
from app.db.session import SessionLocal
from app.models.assessment import Assessment, AssessmentQuestion, Question

PRODUCTION_QUESTIONS = [
    {
        "subject": "Data Structures & Algorithms",
        "topic": "Binary Search Trees",
        "difficulty": "medium",
        "question_text": "What is the worst-case time complexity of searching for an element in an unbalanced Binary Search Tree (BST) with n nodes?",
        "options": [{"id": "A", "text": "O(1)"}, {"id": "B", "text": "O(log n)"}, {"id": "C", "text": "O(n)"}, {"id": "D", "text": "O(n log n)"}],
        "correct_option": "C",
        "explanation": "An unbalanced BST can degenerate into a linked list of height n when keys are inserted in sorted order, yielding O(n) worst-case search.",
    },
    {
        "subject": "Data Structures & Algorithms",
        "topic": "Hash Maps & Linked Lists",
        "difficulty": "hard",
        "question_text": "Which combination of data structures provides O(1) average time complexity for both get and put operations in an LRU cache?",
        "options": [{"id": "A", "text": "Array and Binary Heap"}, {"id": "B", "text": "Hash Map and Doubly Linked List"}, {"id": "C", "text": "Singly Linked List and Stack"}, {"id": "D", "text": "Red-Black Tree and Queue"}],
        "correct_option": "B",
        "explanation": "A Hash Map gives O(1) node lookup and a Doubly Linked List gives O(1) insertion/eviction at head and tail.",
    },
    {
        "subject": "Programming Fundamentals",
        "topic": "Memory Management & Pointers",
        "difficulty": "medium",
        "question_text": "Which of the following conditions leads to a 'dangling pointer' in C/C++?",
        "options": [{"id": "A", "text": "A pointer assigned to NULL"}, {"id": "B", "text": "A pointer pointing to a deallocated memory block"}, {"id": "C", "text": "A pointer that has not been initialized"}, {"id": "D", "text": "A pointer holding a constant memory address"}],
        "correct_option": "B",
        "explanation": "A dangling pointer retains the address of memory that has already been freed or deallocated.",
    },
    {
        "subject": "Programming Fundamentals",
        "topic": "Object Copies & Mutability",
        "difficulty": "medium",
        "question_text": "What distinguishes a deep copy from a shallow copy when duplicating nested compound objects?",
        "options": [{"id": "A", "text": "Shallow copy duplicates recursively; deep copy copies references only"}, {"id": "B", "text": "Deep copy recursively duplicates nested child objects"}, {"id": "C", "text": "There is no functional difference"}, {"id": "D", "text": "Shallow copies are immutable"}],
        "correct_option": "B",
        "explanation": "Deep copying creates independent duplicates of nested objects so mutations do not leak back to the original.",
    },
    {
        "subject": "DBMS",
        "topic": "Normalization & Keys",
        "difficulty": "medium",
        "question_text": "A relation is in Boyce-Codd Normal Form (BCNF) if and only if for every non-trivial functional dependency X -> Y:",
        "options": [{"id": "A", "text": "Y is a prime attribute"}, {"id": "B", "text": "X is a super key"}, {"id": "C", "text": "X is a candidate key and Y is prime"}, {"id": "D", "text": "No multi-valued dependencies exist"}],
        "correct_option": "B",
        "explanation": "BCNF requires every non-trivial determinant X to be a super key.",
    },
    {
        "subject": "DBMS",
        "topic": "Transaction Isolation Levels",
        "difficulty": "hard",
        "question_text": "Which SQL isolation level prevents Dirty Reads and Non-Repeatable Reads, but may still permit Phantom Reads under ANSI SQL?",
        "options": [{"id": "A", "text": "Read Uncommitted"}, {"id": "B", "text": "Read Committed"}, {"id": "C", "text": "Repeatable Read"}, {"id": "D", "text": "Serializable"}],
        "correct_option": "C",
        "explanation": "ANSI Repeatable Read prevents dirty and non-repeatable reads, while Serializable is required to eliminate phantom reads.",
    },
    {
        "subject": "Operating Systems",
        "topic": "Deadlocks & Concurrency",
        "difficulty": "hard",
        "question_text": "Which of the following is NOT one of the four necessary Coffman conditions for a deadlock to occur?",
        "options": [{"id": "A", "text": "Mutual Exclusion"}, {"id": "B", "text": "Hold and Wait"}, {"id": "C", "text": "Preemption allowed"}, {"id": "D", "text": "Circular Wait"}],
        "correct_option": "C",
        "explanation": "Deadlocks require No Preemption. Allowing preemption lets the OS break deadlocks.",
    },
    {
        "subject": "Operating Systems",
        "topic": "Paging & Memory Management",
        "difficulty": "medium",
        "question_text": "Why do modern operating systems employ Multi-Level Paging on 64-bit systems?",
        "options": [{"id": "A", "text": "To eliminate TLBs"}, {"id": "B", "text": "To eliminate internal fragmentation"}, {"id": "C", "text": "To avoid allocating page table memory for unused virtual space"}, {"id": "D", "text": "To speed up page faults"}],
        "correct_option": "C",
        "explanation": "Multi-level paging allocates lower-level page tables only for active virtual memory regions.",
    },
    {
        "subject": "Computer Networks",
        "topic": "TCP/IP & Transport Layer",
        "difficulty": "easy",
        "question_text": "What is the primary role of the SYN flag during the TCP three-way handshake?",
        "options": [{"id": "A", "text": "Request graceful termination"}, {"id": "B", "text": "Synchronize initial sequence numbers"}, {"id": "C", "text": "Acknowledge receipt without payload"}, {"id": "D", "text": "Reset an invalid session"}],
        "correct_option": "B",
        "explanation": "SYN initiates connection establishment and synchronizes Initial Sequence Numbers (ISNs).",
    },
    {
        "subject": "Computer Networks",
        "topic": "Transport Layer Protocols",
        "difficulty": "easy",
        "question_text": "Which transport protocol guarantees in-order byte-stream delivery with flow and congestion control?",
        "options": [{"id": "A", "text": "UDP"}, {"id": "B", "text": "TCP"}, {"id": "C", "text": "ICMP"}, {"id": "D", "text": "ARP"}],
        "correct_option": "B",
        "explanation": "TCP provides reliable, ordered delivery with sliding-window flow control and congestion avoidance.",
    },
    {
        "subject": "Aptitude",
        "topic": "Time and Work",
        "difficulty": "medium",
        "question_text": "Person A finishes a job in 12 days and Person B in 24 days. How many days will they take working together?",
        "options": [{"id": "A", "text": "6 days"}, {"id": "B", "text": "8 days"}, {"id": "C", "text": "10 days"}, {"id": "D", "text": "16 days"}],
        "correct_option": "B",
        "explanation": "Combined rate = 1/12 + 1/24 = 3/24 = 1/8 per day, so 8 days.",
    },
    {
        "subject": "Aptitude",
        "topic": "Speed, Time & Distance",
        "difficulty": "medium",
        "question_text": "A train at 54 km/hr crosses a 180 m platform in 20 seconds. What is the train's length?",
        "options": [{"id": "A", "text": "100 meters"}, {"id": "B", "text": "120 meters"}, {"id": "C", "text": "150 meters"}, {"id": "D", "text": "200 meters"}],
        "correct_option": "B",
        "explanation": "Speed = 15 m/s. Distance in 20 s = 300 m. Train length = 300 - 180 = 120 m.",
    },
]


def seed_production() -> None:
    db = SessionLocal()
    try:
        existing_title = db.scalar(
            select(Assessment).where(Assessment.title == "Comprehensive Technical Placement Readiness Diagnostic (2026)")
        )
        if existing_title:
            print("[SKIP] Production assessment content already exists. Nothing duplicated.")
            return

        now = datetime.now(timezone.utc)
        q_objs = []
        for qd in PRODUCTION_QUESTIONS:
            existing_q = db.scalar(select(Question).where(Question.question_text == qd["question_text"]))
            if existing_q:
                q_objs.append(existing_q)
                continue
            q = Question(
                subject=qd["subject"],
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
            )
            db.add(q)
            q_objs.append(q)
        db.flush()

        assessments_spec = [
            (
                "Comprehensive Technical Placement Readiness Diagnostic (2026)",
                "All-in-one evaluation covering DSA, Programming Fundamentals, DBMS, Operating Systems, Networks, and Aptitude.",
                "diagnostic",
                45,
                Decimal("60.00"),
                q_objs,
            ),
            (
                "Data Structures & Algorithms Rapid Mastery Mock",
                "Targeted sprint testing BSTs, LRU caches, memory management, and deep vs shallow copies.",
                "subject_mock",
                30,
                Decimal("70.00"),
                [q_objs[0], q_objs[1], q_objs[2], q_objs[3]],
            ),
            (
                "Core Systems & Database Engineering Assessment",
                "Deep dive on BCNF, transaction isolation, deadlocks, multi-level paging, and TCP/IP.",
                "subject_mock",
                35,
                Decimal("65.00"),
                [q_objs[4], q_objs[5], q_objs[6], q_objs[7], q_objs[8], q_objs[9]],
            ),
        ]

        for title, desc, atype, duration, pass_pct, qs in assessments_spec:
            a = Assessment(
                title=title,
                description=desc,
                assessment_type=atype,
                duration_minutes=duration,
                pass_percentage=pass_pct,
                is_active=True,
                created_at=now,
            )
            db.add(a)
            db.flush()
            for idx, q in enumerate(qs, start=1):
                db.add(AssessmentQuestion(assessment_id=a.id, question_id=q.id, order_index=idx, marks=1))

        db.commit()
        print(f"[SUCCESS] Seeded {len(q_objs)} questions and {len(assessments_spec)} assessments (no demo user accounts created).")
    except Exception as exc:
        db.rollback()
        print(f"[ERROR] Production seeding failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_production()
