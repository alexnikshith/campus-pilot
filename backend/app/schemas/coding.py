from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field


class CodingTestCasePublic(BaseModel):
    input_display: str
    expected_output: str
    explanation: Optional[str] = None


class CodingProblemSummary(BaseModel):
    id: str
    title: str
    difficulty: str  # Easy, Medium, Hard
    topic: str
    acceptance_rate: float
    tags: List[str] = Field(default_factory=list)
    solved: bool = False


class CodingProblemDetail(CodingProblemSummary):
    description: str
    constraints: List[str]
    function_name: str
    examples: List[CodingTestCasePublic]
    starter_code: Dict[str, str]
    hints: List[str] = Field(default_factory=list)
    optimal_complexity: Dict[str, str]
    total_test_cases: int


class CodeExecutionRequest(BaseModel):
    language: str = Field(default="python", pattern="^(python|javascript|java|cpp)$")
    source_code: str = Field(min_length=1, max_length=25000)
    mode: str = Field(default="run", pattern="^(run|submit)$")


class TestCaseResult(BaseModel):
    case_index: int
    is_hidden: bool = False
    passed: bool
    input_display: str
    expected: str
    actual: str
    error: Optional[str] = None


class CodeExecutionResponse(BaseModel):
    problem_id: str
    language: str
    verdict: str  # Accepted, Wrong Answer, Runtime Error, Security Violation, Syntax Error, Reviewed
    passed_count: int
    total_count: int
    runtime_ms: float
    stdout: str = ""
    feedback: str
    test_results: List[TestCaseResult] = Field(default_factory=list)
