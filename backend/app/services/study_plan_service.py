from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.models.assessment import AssessmentAttempt
from app.models.study_plan import StudyPlan, StudyPlanTask
from app.models.user import StudentProfile, User
from app.schemas.study_plan import (
    StudyPlanGenerateRequest,
    StudyPlanOverviewStats,
    StudyPlanResponse,
    StudyPlanTaskCreate,
    StudyPlanTaskResponse,
)

# Deterministic curriculum bank keyed by subject across all 6 placement domains
CURRICULUM_BANK: Dict[str, List[Tuple[str, str, str, int]]] = {
    "Operating Systems": [
        ("Process Scheduling & CPU Algorithms", "Master FCFS, SJF, Round Robin, and multilevel feedback queues with turnaround time numericals.", "CPU Scheduling", 50),
        ("Process Synchronization & Semaphores", "Study critical section problem, mutex locks, Peterson's algorithm, and Producer-Consumer.", "Synchronization", 60),
        ("Deadlock Conditions & Banker's Algorithm", "Review Coffman conditions, Resource Allocation Graphs, deadlock prevention, and safe state checks.", "Deadlocks & Concurrency", 60),
        ("Virtual Memory, Paging & TLB", "Practice address translation, multi-level page tables, page fault handling, and thrashing.", "Paging & Memory Management", 55),
        ("Page Replacement Algorithms Drill", "Solve FIFO, LRU, and Optimal page replacement frame traces and Belady's anomaly.", "Virtual Memory", 45),
        ("OS Interview Sprint & Mock Quiz", "Complete 15 timed OS MCQs and review thread vs process context switching trade-offs.", "Operating Systems Review", 40),
    ],
    "Data Structures & Algorithms": [
        ("Arrays, Sliding Window & Two Pointers", "Practice prefix sums, Kadane's algorithm, and variable-size sliding window patterns.", "Arrays & Two Pointers", 60),
        ("Hashing, Maps & LRU Cache Design", "Combine hash maps with doubly linked lists for O(1) cache lookup and eviction.", "Hash Maps & Linked Lists", 55),
        ("Binary Trees & Binary Search Trees", "Implement DFS/BFS traversals, balanced vs unbalanced BST search complexity, and LCA.", "Binary Search Trees", 60),
        ("Heaps, Priority Queues & Top-K Patterns", "Review binary heapify complexity, median stream, and k-way merge patterns.", "Heaps & Priority Queues", 50),
        ("Graphs: BFS, DFS & Shortest Paths", "Practice topological sort, Dijkstra's algorithm, and connected components detection.", "Graph Algorithms", 65),
        ("Dynamic Programming Foundations", "Master memoization vs tabulation across 0/1 Knapsack, LIS, and Coin Change.", "Dynamic Programming", 65),
    ],
    "DBMS": [
        ("ER Modeling & Relational Keys", "Review super keys, candidate keys, primary/foreign keys, and referential integrity.", "Keys & Schema Design", 45),
        ("Normalization: 1NF, 2NF, 3NF & BCNF", "Practice functional dependencies, canonical cover, lossless-join, and dependency preservation.", "Normalization & Keys", 60),
        ("ACID Properties & Transaction States", "Deep dive into atomicity, durability, write-ahead logging, and shadow paging.", "Transactions & ACID", 45),
        ("Isolation Levels & Concurrency Control", "Compare Read Uncommitted through Serializable, dirty/phantom reads, and 2PL locking.", "Transaction Isolation Levels", 60),
        ("Indexing, B-Trees & B+ Trees", "Understand clustered vs non-clustered indexes, query plans, and disk block access.", "Indexing & Query Tuning", 50),
        ("SQL Joins, Window Functions & Subqueries", "Write analytical queries using GROUP BY, HAVING, CTEs, RANK(), and correlated subqueries.", "SQL Practice", 55),
    ],
    "Computer Networks": [
        ("OSI vs TCP/IP Model Fundamentals", "Map protocols, PDUs, and responsibilities across all 7 OSI and 4 TCP/IP layers.", "Network Architecture", 45),
        ("TCP Three-Way Handshake & Flow Control", "Master SYN/ACK/FIN flags, sequence numbers, sliding window, and congestion control.", "TCP/IP & Transport Layer", 55),
        ("TCP vs UDP & Transport Trade-offs", "Compare reliable byte streams vs low-latency datagrams for streaming and gaming.", "Transport Layer Protocols", 40),
        ("IPv4 Addressing, Subnetting & CIDR", "Practice subnet mask calculations, VLSM, NAT, and private IP ranges.", "IP & Subnetting", 50),
        ("HTTP/HTTPS, DNS & TLS Handshake", "Trace what happens when you type a URL in the browser end-to-end.", "Application Layer", 45),
    ],
    "Programming Fundamentals": [
        ("Memory Layout, Stack vs Heap & Pointers", "Master dangling pointers, memory leaks, pass-by-value vs reference, and RAII.", "Memory Management & Pointers", 50),
        ("OOP Pillars & SOLID Principles", "Apply encapsulation, inheritance, polymorphism, abstraction, and clean design.", "Object-Oriented Design", 55),
        ("Shallow vs Deep Copy & Mutability", "Avoid aliasing bugs in Python, Java, and C++ when cloning nested structures.", "Object Copies & Mutability", 40),
        ("Recursion, Time & Space Complexity", "Solve recurrence relations using the Master Theorem and analyze call-stack usage.", "Complexity Analysis", 50),
        ("Exception Handling & Clean Modular Code", "Practice defensive programming, resource cleanup, and unit testing basics.", "Software Craftsmanship", 40),
    ],
    "Aptitude": [
        ("Time, Work & Pipes Numericals", "Drill combined work rates, efficiency ratios, and alternating day work problems.", "Time and Work", 45),
        ("Speed, Time, Distance & Relative Speed", "Solve train crossing, boats & streams, and average speed placement sets.", "Speed, Time & Distance", 45),
        ("Percentages, Profit/Loss & Ratios", "Master quick fraction-to-percentage conversions and compound interest shortcuts.", "Quantitative Core", 45),
        ("Permutations, Combinations & Probability", "Practice Bayes' theorem, conditional probability, and circular arrangements.", "Combinatorics", 50),
        ("Logical Reasoning & Data Interpretation", "Work through seating arrangements, syllogisms, and multi-series chart analysis.", "Logical Reasoning", 45),
    ],
}


def _to_plan_response(plan: StudyPlan) -> StudyPlanResponse:
    tasks = sorted(plan.tasks, key=lambda t: (t.scheduled_date, t.id))
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == "completed")
    pct = round((completed / total) * 100.0, 1) if total > 0 else 0.0
    return StudyPlanResponse(
        id=plan.id,
        user_id=plan.user_id,
        target_role=plan.target_role,
        title=plan.title,
        start_date=plan.start_date,
        end_date=plan.end_date,
        status=plan.status,
        total_tasks=total,
        completed_tasks=completed,
        completion_percentage=pct,
        recommendation_rules=plan.recommendation_rules,
        tasks=[StudyPlanTaskResponse.model_validate(t) for t in tasks],
        created_at=plan.created_at,
        updated_at=plan.updated_at,
    )


class StudyPlanService:
    def _rank_subjects_from_attempt(
        self,
        attempt: Optional[AssessmentAttempt],
        focus_override: Optional[List[str]] = None,
    ) -> Tuple[List[str], Dict[str, dict]]:
        all_subjects = list(CURRICULUM_BANK.keys())
        meta: Dict[str, dict] = {
            "source": "default_balanced_curriculum",
            "weak_subjects": [],
            "competent_subjects": [],
            "proficient_subjects": [],
            "priority_topics": [],
        }

        if focus_override:
            valid = [s for s in focus_override if s in CURRICULUM_BANK]
            if valid:
                remaining = [s for s in all_subjects if s not in valid]
                meta["source"] = "custom_focus_override"
                meta["weak_subjects"] = valid
                return valid + remaining, meta

        if not attempt or not attempt.subject_breakdown or not isinstance(attempt.subject_breakdown, dict):
            return all_subjects, meta

        meta["source"] = f"assessment_attempt_{attempt.id}"
        scored_list: List[Tuple[float, str]] = []
        for subj, data in attempt.subject_breakdown.items():
            if subj not in CURRICULUM_BANK:
                continue
            pct = float(data.get("percentage", 0))
            status = data.get("status")
            if not status:
                status = "proficient" if pct >= 75 else "competent" if pct >= 50 else "needs_focus"
            topics = data.get("topics_needing_work", []) or []
            if status == "needs_focus":
                meta["weak_subjects"].append(subj)
                meta["priority_topics"].extend(topics)
            elif status == "competent":
                meta["competent_subjects"].append(subj)
                meta["priority_topics"].extend(topics[:1])
            else:
                meta["proficient_subjects"].append(subj)
            scored_list.append((pct, subj))

        scored_list.sort(key=lambda item: (item[0], item[1]))
        ordered = [s for _, s in scored_list]
        for s in all_subjects:
            if s not in ordered:
                ordered.append(s)
        return ordered, meta

    def generate_plan(
        self,
        db: Session,
        user: User,
        req: StudyPlanGenerateRequest,
    ) -> StudyPlanResponse:
        # Fetch student profile for target role & weekly hours
        profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user.id))
        target_role = req.target_role
        if not target_role and profile and profile.target_roles:
            target_role = profile.target_roles[0]
        target_role = target_role or "Software Development Engineer (SDE-1)"

        weekly_hours = profile.prep_hours_week if profile and profile.prep_hours_week else 14
        daily_minutes = req.daily_minutes or max(45, min(180, int((weekly_hours * 60) / 7)))

        # Locate diagnostic assessment attempt
        attempt: Optional[AssessmentAttempt] = None
        if req.assessment_attempt_id:
            attempt = db.scalar(
                select(AssessmentAttempt).where(
                    AssessmentAttempt.id == req.assessment_attempt_id,
                    AssessmentAttempt.user_id == user.id,
                    AssessmentAttempt.status == "completed",
                )
            )
            if not attempt:
                raise EntityNotFoundException("AssessmentAttempt", req.assessment_attempt_id)
        else:
            attempt = db.scalar(
                select(AssessmentAttempt)
                .where(
                    AssessmentAttempt.user_id == user.id,
                    AssessmentAttempt.status == "completed",
                )
                .order_by(AssessmentAttempt.submitted_at.desc(), AssessmentAttempt.id.desc())
            )

        ranked_subjects, rules_meta = self._rank_subjects_from_attempt(attempt, req.focus_subjects)

        # Archive existing active plans so the new plan becomes active
        existing_active = db.scalars(
            select(StudyPlan).where(StudyPlan.user_id == user.id, StudyPlan.status == "active")
        ).all()
        for p in existing_active:
            p.status = "archived"

        start_dt = date.today()
        end_dt = start_dt + timedelta(days=req.duration_days - 1)

        # Build prioritized task queue giving weak subjects 2-3x weight deterministically
        task_queue: List[Tuple[str, str, str, str, int]] = []
        weak_set = set(rules_meta["weak_subjects"])
        comp_set = set(rules_meta["competent_subjects"])

        priority_topics = set(rules_meta.get("priority_topics", []))

        for subj in ranked_subjects:
            modules = list(CURRICULUM_BANK[subj])
            # Move modules matching exact missed assessment topics to front
            modules.sort(key=lambda m: (0 if m[2] in priority_topics else 1))
            if subj in weak_set:
                selected = modules[:4]
            elif subj in comp_set:
                selected = modules[:2]
            else:
                selected = modules[:1] if attempt else modules[:2]

            for title, desc, topic, mins in selected:
                task_queue.append((subj, title, desc, topic, mins))

        # Ensure sufficient tasks for longer durations by adding remaining curriculum items
        if len(task_queue) < req.duration_days:
            used_titles = {t[1] for t in task_queue}
            for subj in ranked_subjects:
                for title, desc, topic, mins in CURRICULUM_BANK[subj]:
                    if title not in used_titles:
                        task_queue.append((subj, title, desc, topic, mins))
                        used_titles.add(title)
                    if len(task_queue) >= req.duration_days * 2:
                        break

        # Schedule tasks deterministically across days respecting daily_minutes cap
        scheduled_tasks: List[StudyPlanTask] = []
        day_idx = 0
        minutes_today = 0
        for subj, title, desc, topic, mins in task_queue:
            if day_idx >= req.duration_days:
                break
            if minutes_today > 0 and minutes_today + mins > daily_minutes:
                day_idx += 1
                minutes_today = 0
                if day_idx >= req.duration_days:
                    break
            scheduled_tasks.append(
                StudyPlanTask(
                    title=title,
                    description=desc,
                    subject=subj,
                    topic=topic,
                    scheduled_date=start_dt + timedelta(days=day_idx),
                    estimated_minutes=mins,
                    status="pending",
                )
            )
            minutes_today += mins

        primary_focus = ranked_subjects[0]
        plan_title = (
            f"{primary_focus} Priority & {target_role.split('(')[0].strip()} Roadmap"
            if weak_set
            else f"{req.duration_days}-Day {target_role.split('(')[0].strip()} Placement Roadmap"
        )

        rules_meta.update({
            "duration_days": req.duration_days,
            "daily_minutes_target": daily_minutes,
            "recommended_weekly_hours": round((daily_minutes * 7) / 60, 1),
            "ranked_subjects": ranked_subjects,
        })

        plan = StudyPlan(
            user_id=user.id,
            target_role=target_role,
            title=plan_title[:200],
            start_date=start_dt,
            end_date=end_dt,
            status="active",
            total_tasks=len(scheduled_tasks),
            completed_tasks=0,
            recommendation_rules=rules_meta,
        )
        db.add(plan)
        db.flush()

        for task in scheduled_tasks:
            task.study_plan_id = plan.id
            db.add(task)

        db.commit()
        return self.get_plan_by_id(db, user, plan.id)

    def get_active_plan(self, db: Session, user: User) -> Optional[StudyPlanResponse]:
        plan = db.scalars(
            select(StudyPlan)
            .options(joinedload(StudyPlan.tasks))
            .where(StudyPlan.user_id == user.id, StudyPlan.status == "active")
            .order_by(StudyPlan.created_at.desc(), StudyPlan.id.desc())
        ).unique().first()
        return _to_plan_response(plan) if plan else None

    def list_plans(self, db: Session, user: User) -> List[StudyPlanResponse]:
        plans = db.scalars(
            select(StudyPlan)
            .options(joinedload(StudyPlan.tasks))
            .where(StudyPlan.user_id == user.id)
            .order_by(StudyPlan.created_at.desc(), StudyPlan.id.desc())
        ).unique().all()
        return [_to_plan_response(p) for p in plans]

    def get_plan_by_id(self, db: Session, user: User, plan_id: int) -> StudyPlanResponse:
        plan = db.scalars(
            select(StudyPlan)
            .options(joinedload(StudyPlan.tasks))
            .where(StudyPlan.id == plan_id)
        ).unique().first()
        if not plan:
            raise EntityNotFoundException("StudyPlan", plan_id)
        if plan.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot access another student's study plan.")
        return _to_plan_response(plan)

    def add_task(
        self,
        db: Session,
        user: User,
        plan_id: int,
        payload: StudyPlanTaskCreate,
    ) -> StudyPlanTaskResponse:
        plan = db.get(StudyPlan, plan_id)
        if not plan:
            raise EntityNotFoundException("StudyPlan", plan_id)
        if plan.user_id != user.id:
            raise ForbiddenException("You can only add tasks to your own study plan.")

        task = StudyPlanTask(
            study_plan_id=plan.id,
            title=payload.title,
            description=payload.description,
            subject=payload.subject,
            topic=payload.topic,
            scheduled_date=payload.scheduled_date,
            estimated_minutes=payload.estimated_minutes,
            status="pending",
        )
        db.add(task)
        plan.total_tasks += 1
        if plan.status == "completed":
            plan.status = "active"
        db.commit()
        db.refresh(task)
        return StudyPlanTaskResponse.model_validate(task)

    def toggle_task(self, db: Session, user: User, task_id: int) -> StudyPlanTaskResponse:
        task = db.scalars(
            select(StudyPlanTask)
            .options(joinedload(StudyPlanTask.study_plan))
            .where(StudyPlanTask.id == task_id)
        ).first()
        if not task:
            raise EntityNotFoundException("StudyPlanTask", task_id)

        plan = task.study_plan
        if plan.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot modify another student's study plan task.")

        if task.status == "completed":
            task.status = "pending"
            task.completed_at = None
        else:
            task.status = "completed"
            task.completed_at = datetime.now(timezone.utc)

        db.flush()
        all_tasks = db.scalars(
            select(StudyPlanTask).where(StudyPlanTask.study_plan_id == plan.id)
        ).all()
        plan.total_tasks = len(all_tasks)
        plan.completed_tasks = sum(1 for t in all_tasks if t.status == "completed")
        if plan.total_tasks > 0 and plan.completed_tasks == plan.total_tasks:
            plan.status = "completed"
        elif plan.status == "completed" and plan.completed_tasks < plan.total_tasks:
            plan.status = "active"

        db.commit()
        db.refresh(task)
        return StudyPlanTaskResponse.model_validate(task)

    def delete_plan(self, db: Session, user: User, plan_id: int) -> None:
        plan = db.get(StudyPlan, plan_id)
        if not plan:
            raise EntityNotFoundException("StudyPlan", plan_id)
        if plan.user_id != user.id and user.role != "admin":
            raise ForbiddenException("You cannot delete another student's study plan.")
        db.delete(plan)
        db.commit()

    def get_stats(self, db: Session, user: User) -> StudyPlanOverviewStats:
        plans = db.scalars(
            select(StudyPlan)
            .options(joinedload(StudyPlan.tasks))
            .where(StudyPlan.user_id == user.id)
            .order_by(StudyPlan.created_at.desc())
        ).unique().all()

        active = next((p for p in plans if p.status == "active"), None)
        if not active:
            return StudyPlanOverviewStats(total_plans=len(plans))

        today = date.today()
        tasks = active.tasks
        total = len(tasks)
        completed = sum(1 for t in tasks if t.status == "completed")
        today_tasks = [t for t in tasks if t.scheduled_date == today]
        today_completed = sum(1 for t in today_tasks if t.status == "completed")

        completed_dates = {
            t.completed_at.date() for t in tasks if t.completed_at is not None
        }
        streak = 0
        cursor = today
        while cursor in completed_dates:
            streak += 1
            cursor -= timedelta(days=1)

        return StudyPlanOverviewStats(
            has_active_plan=True,
            active_plan_id=active.id,
            total_tasks=total,
            completed_tasks=completed,
            pending_tasks=total - completed,
            completion_percentage=round((completed / total) * 100.0, 1) if total > 0 else 0.0,
            today_tasks_count=len(today_tasks),
            today_completed_count=today_completed,
            streak_days=streak,
            total_plans=len(plans),
        )


study_plan_service = StudyPlanService()
