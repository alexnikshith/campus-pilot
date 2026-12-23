from typing import List, Optional
from fastapi import APIRouter, Depends, Query

from app.api.deps import get_current_active_user
from app.models.user import User
from app.schemas.coding import (
    CodeExecutionRequest,
    CodeExecutionResponse,
    CodingProblemDetail,
    CodingProblemSummary,
)
from app.schemas.common import ResponseEnvelope
from app.services.coding_service import coding_service

router = APIRouter(prefix="/coding", tags=["DSA Coding Practice Sandbox"])


@router.get("/problems", response_model=ResponseEnvelope[List[CodingProblemSummary]])
def list_coding_problems(
    difficulty: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_active_user),
):
    problems = coding_service.list_problems(
        user_id=current_user.id,
        difficulty=difficulty,
        topic=topic,
        search=search,
    )
    return ResponseEnvelope(success=True, data=problems, message="Coding problems retrieved successfully")


@router.get("/problems/{problem_id}", response_model=ResponseEnvelope[CodingProblemDetail])
def get_coding_problem(
    problem_id: str,
    current_user: User = Depends(get_current_active_user),
):
    detail = coding_service.get_problem_detail(current_user.id, problem_id)
    return ResponseEnvelope(success=True, data=detail, message="Problem details retrieved successfully")


@router.post("/problems/{problem_id}/run", response_model=ResponseEnvelope[CodeExecutionResponse])
def run_coding_solution(
    problem_id: str,
    payload: CodeExecutionRequest,
    current_user: User = Depends(get_current_active_user),
):
    result = coding_service.execute_code(current_user.id, problem_id, payload)
    return ResponseEnvelope(success=True, data=result, message=f"Execution verdict: {result.verdict}")
