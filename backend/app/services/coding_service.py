import ast
import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.exceptions import EntityNotFoundException
from app.models.coding import CodingProgress, CodingSubmission
from app.schemas.coding import (
    CodeDraftSaveRequest,
    CodeExecutionRequest,
    CodeExecutionResponse,
    CodingProblemDetail,
    CodingProblemSummary,
    CodingSubmissionRecord,
    CodingTestCasePublic,
    TestCaseResult,
)

EXECUTION_TIMEOUT_SECONDS = 2.0

# Isolated subprocess harness: runs student code with restricted builtins & zero inherited env vars
_SUBPROCESS_RUNNER = r'''
import json, sys, io

SAFE_BUILTINS = {
    "abs": abs, "all": all, "any": any, "bool": bool, "dict": dict,
    "enumerate": enumerate, "filter": filter, "float": float, "frozenset": frozenset,
    "int": int, "isinstance": isinstance, "len": len, "list": list, "map": map,
    "max": max, "min": min, "pow": pow, "range": range,
    "reversed": reversed, "round": round, "set": set, "sorted": sorted,
    "str": str, "sum": sum, "tuple": tuple, "zip": zip, "chr": chr, "ord": ord,
    "divmod": divmod, "hex": hex, "bin": bin, "ValueError": ValueError,
    "KeyError": KeyError, "IndexError": IndexError, "TypeError": TypeError,
    "ZeroDivisionError": ZeroDivisionError, "Exception": Exception,
}

def safe_import(name, globals_dict=None, locals_dict=None, fromlist=(), level=0):
    allowed = {"math", "collections", "heapq", "bisect", "itertools", "functools"}
    if name.split(".")[0] not in allowed:
        raise ImportError(f"Module '{name}' is not allowed in the coding sandbox.")
    return __import__(name, globals_dict, locals_dict, fromlist, level)

payload = json.loads(sys.stdin.read())
source = payload["source"]
fn_name = payload["fn_name"]
cases = payload["cases"]

stdout_lines = []
def capture_print(*args, **kwargs):
    sep = kwargs.get("sep", " ")
    stdout_lines.append(sep.join(str(a) for a in args))

builtins_copy = dict(SAFE_BUILTINS)
builtins_copy["print"] = capture_print
builtins_copy["__import__"] = safe_import
namespace = {"__builtins__": builtins_copy}

try:
    exec(compile(source, "<solution>", "exec"), namespace)
except Exception as exc:
    print(json.dumps({"load_error": f"{type(exc).__name__}: {exc}", "stdout": "\n".join(stdout_lines)[:1000]}))
    sys.exit(0)

fn = namespace.get(fn_name)
if not callable(fn):
    print(json.dumps({"load_error": f"Required function `{fn_name}` was not found or is not callable.", "stdout": "\n".join(stdout_lines)[:1000]}))
    sys.exit(0)

results = []
for idx, tc in enumerate(cases, start=1):
    is_hidden = bool(tc.get("hidden"))
    args = tc["args"]
    expected = tc["expected"]
    try:
        actual = fn(*args)
        passed = (actual == expected)
        results.append({
            "case_index": idx,
            "is_hidden": is_hidden,
            "passed": passed,
            "input_display": "Hidden test case" if is_hidden else ", ".join(repr(a) for a in args),
            "expected": "Hidden" if is_hidden else repr(expected),
            "actual": "Hidden" if is_hidden and passed else repr(actual),
            "error": None,
        })
    except Exception as exc:
        results.append({
            "case_index": idx,
            "is_hidden": is_hidden,
            "passed": False,
            "input_display": "Hidden test case" if is_hidden else ", ".join(repr(a) for a in args),
            "expected": "Hidden" if is_hidden else repr(expected),
            "actual": "Error",
            "error": f"{type(exc).__name__}: {exc}",
        })

print(json.dumps({"results": results, "stdout": "\n".join(stdout_lines)[:1000]}))
'''

# Strictly prohibited identifiers & modules inside sandboxed Python AST check
FORBIDDEN_IMPORTS = {
    "os", "sys", "subprocess", "shutil", "socket", "urllib", "http", "requests",
    "pathlib", "io", "builtins", "importlib", "ctypes", "multiprocessing", "threading",
    "pickle", "marshal", "tempfile", "glob", "signal", "resource",
}
FORBIDDEN_CALLS = {"open", "exec", "eval", "compile", "__import__", "input", "breakpoint", "globals", "locals", "vars", "getattr", "setattr", "delattr"}

SAFE_BUILTINS: Dict[str, Any] = {
    "abs": abs, "all": all, "any": any, "bool": bool, "dict": dict,
    "enumerate": enumerate, "filter": filter, "float": float, "frozenset": frozenset,
    "int": int, "isinstance": isinstance, "len": len, "list": list, "map": map,
    "max": max, "min": min, "pow": pow, "print": print, "range": range,
    "reversed": reversed, "round": round, "set": set, "sorted": sorted,
    "str": str, "sum": sum, "tuple": tuple, "zip": zip, "chr": chr, "ord": ord,
    "divmod": divmod, "hex": hex, "bin": bin, "ValueError": ValueError,
    "KeyError": KeyError, "IndexError": IndexError, "TypeError": TypeError,
    "ZeroDivisionError": ZeroDivisionError, "Exception": Exception,
}

# Curated DSA Problem Catalog with real executable test suites
PROBLEMS: List[Dict[str, Any]] = [
    {
        "id": "two-sum",
        "title": "Two Sum",
        "difficulty": "Easy",
        "topic": "Arrays & Hashing",
        "acceptance_rate": 54.2,
        "tags": ["Array", "Hash Table"],
        "function_name": "two_sum",
        "description": (
            "Given an array of integers `nums` and an integer `target`, return indices of the two numbers "
            "such that they add up to `target`. You may assume that each input would have exactly one solution, "
            "and you may not use the same element twice. Return the answer in ascending index order."
        ),
        "constraints": [
            "2 <= nums.length <= 10^4",
            "-10^9 <= nums[i] <= 10^9",
            "Only one valid answer exists.",
        ],
        "hints": [
            "A brute force approach takes O(n^2). Can you store previously visited numbers for O(1) lookup?",
            "Maintain a dictionary mapping each number to its index while checking if (target - num) already exists.",
        ],
        "optimal_complexity": {"time": "O(n)", "space": "O(n)"},
        "starter_code": {
            "python": "def two_sum(nums, target):\n    # Write your O(n) hash map solution here\n    seen = {}\n    for i, num in enumerate(nums):\n        pass\n",
            "javascript": "function twoSum(nums, target) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Write your solution here\n        return new int[]{};\n    }\n}\n",
            "cpp": "vector<int> twoSum(vector<int>& nums, int target) {\n    // Write your solution here\n    return {};\n}\n",
        },
        "test_cases": [
            {"args": [[2, 7, 11, 15], 9], "expected": [0, 1], "hidden": False, "explanation": "nums[0] + nums[1] = 2 + 7 = 9."},
            {"args": [[3, 2, 4], 6], "expected": [1, 2], "hidden": False, "explanation": "nums[1] + nums[2] = 2 + 4 = 6."},
            {"args": [[3, 3], 6], "expected": [0, 1], "hidden": True},
            {"args": [[-1, -2, -3, -4, -5], -8], "expected": [2, 4], "hidden": True},
        ],
    },
    {
        "id": "valid-parentheses",
        "title": "Valid Parentheses",
        "difficulty": "Easy",
        "topic": "Stacks & Queues",
        "acceptance_rate": 41.8,
        "tags": ["String", "Stack"],
        "function_name": "is_valid",
        "description": (
            "Given a string `s` containing just the characters '(', ')', '{', '}', '[' and ']', "
            "determine if the input string is valid. An input string is valid if open brackets are closed "
            "by the same type of brackets and in the correct order."
        ),
        "constraints": ["1 <= s.length <= 10^4", "s consists of parentheses only '()[]{}'."],
        "hints": [
            "Use a stack to keep track of opening brackets.",
            "Whenever you encounter a closing bracket, check that the stack is non-empty and its top matches.",
        ],
        "optimal_complexity": {"time": "O(n)", "space": "O(n)"},
        "starter_code": {
            "python": "def is_valid(s):\n    # Use a list as a stack\n    stack = []\n    pass\n",
            "javascript": "function isValid(s) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public boolean isValid(String s) {\n        return false;\n    }\n}\n",
            "cpp": "bool isValid(string s) {\n    return false;\n}\n",
        },
        "test_cases": [
            {"args": ["()[]{}"], "expected": True, "hidden": False, "explanation": "Every opening bracket matches its closing bracket."},
            {"args": ["(]"], "expected": False, "hidden": False, "explanation": "Mismatched bracket types."},
            {"args": ["({[]})"], "expected": True, "hidden": True},
            {"args": ["((("], "expected": False, "hidden": True},
        ],
    },
    {
        "id": "maximum-subarray",
        "title": "Maximum Subarray (Kadane's Algorithm)",
        "difficulty": "Medium",
        "topic": "Dynamic Programming",
        "acceptance_rate": 51.3,
        "tags": ["Array", "Divide and Conquer", "DP"],
        "function_name": "max_subarray",
        "description": (
            "Given an integer array `nums`, find the contiguous subarray with the largest sum, "
            "and return its sum."
        ),
        "constraints": ["1 <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
        "hints": [
            "At each index, decide whether to extend the current subarray or start fresh at nums[i].",
            "Track both current_sum and max_sum in a single pass.",
        ],
        "optimal_complexity": {"time": "O(n)", "space": "O(1)"},
        "starter_code": {
            "python": "def max_subarray(nums):\n    # Implement Kadane's algorithm\n    pass\n",
            "javascript": "function maxSubArray(nums) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int maxSubArray(int[] nums) {\n        return 0;\n    }\n}\n",
            "cpp": "int maxSubArray(vector<int>& nums) {\n    return 0;\n}\n",
        },
        "test_cases": [
            {"args": [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], "expected": 6, "hidden": False, "explanation": "[4, -1, 2, 1] has the largest sum 6."},
            {"args": [[1]], "expected": 1, "hidden": False, "explanation": "Single-element array."},
            {"args": [[-5, -2, -9]], "expected": -2, "hidden": True},
            {"args": [[5, 4, -1, 7, 8]], "expected": 23, "hidden": True},
        ],
    },
    {
        "id": "binary-search",
        "title": "Binary Search",
        "difficulty": "Easy",
        "topic": "Binary Search",
        "acceptance_rate": 58.6,
        "tags": ["Array", "Binary Search"],
        "function_name": "binary_search",
        "description": (
            "Given an array of integers `nums` which is sorted in ascending order, and an integer `target`, "
            "write a function to search `target` in `nums`. If `target` exists, return its index; otherwise return -1. "
            "Your algorithm must run in O(log n) time."
        ),
        "constraints": ["1 <= nums.length <= 10^4", "All integers in nums are unique and sorted ascending."],
        "hints": ["Maintain two pointers: left = 0, right = len(nums) - 1.", "Compute mid = left + (right - left) // 2."],
        "optimal_complexity": {"time": "O(log n)", "space": "O(1)"},
        "starter_code": {
            "python": "def binary_search(nums, target):\n    left, right = 0, len(nums) - 1\n    pass\n",
            "javascript": "function search(nums, target) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int search(int[] nums, int target) {\n        return -1;\n    }\n}\n",
            "cpp": "int search(vector<int>& nums, int target) {\n    return -1;\n}\n",
        },
        "test_cases": [
            {"args": [[-1, 0, 3, 5, 9, 12], 9], "expected": 4, "hidden": False, "explanation": "9 exists at index 4."},
            {"args": [[-1, 0, 3, 5, 9, 12], 2], "expected": -1, "hidden": False, "explanation": "2 does not exist in nums."},
            {"args": [[5], 5], "expected": 0, "hidden": True},
            {"args": [[1, 3, 5, 7, 9, 11], 11], "expected": 5, "hidden": True},
        ],
    },
    {
        "id": "valid-anagram",
        "title": "Valid Anagram",
        "difficulty": "Easy",
        "topic": "Strings & Hashing",
        "acceptance_rate": 65.1,
        "tags": ["Hash Table", "String", "Sorting"],
        "function_name": "is_anagram",
        "description": "Given two strings `s` and `t`, return `True` if `t` is an anagram of `s`, and `False` otherwise.",
        "constraints": ["1 <= s.length, t.length <= 5 * 10^4", "Strings consist of lowercase English letters."],
        "hints": ["Compare character frequency counts using a dictionary.", "Check lengths first as an O(1) fast path."],
        "optimal_complexity": {"time": "O(n)", "space": "O(1)"},
        "starter_code": {
            "python": "def is_anagram(s, t):\n    # Return True if t is an anagram of s\n    pass\n",
            "javascript": "function isAnagram(s, t) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public boolean isAnagram(String s, String t) {\n        return false;\n    }\n}\n",
            "cpp": "bool isAnagram(string s, string t) {\n    return false;\n}\n",
        },
        "test_cases": [
            {"args": ["anagram", "nagaram"], "expected": True, "hidden": False, "explanation": "Same character counts."},
            {"args": ["rat", "car"], "expected": False, "hidden": False, "explanation": "Different letters."},
            {"args": ["listen", "silent"], "expected": True, "hidden": True},
            {"args": ["a", "ab"], "expected": False, "hidden": True},
        ],
    },
    {
        "id": "climbing-stairs",
        "title": "Climbing Stairs",
        "difficulty": "Easy",
        "topic": "Dynamic Programming",
        "acceptance_rate": 53.0,
        "tags": ["Math", "Dynamic Programming", "Memoization"],
        "function_name": "climb_stairs",
        "description": (
            "You are climbing a staircase. It takes `n` steps to reach the top. "
            "Each time you can either climb 1 or 2 steps. In how many distinct ways can you climb to the top?"
        ),
        "constraints": ["1 <= n <= 45"],
        "hints": ["To reach step n, you must come from step n-1 or step n-2.", "This follows the Fibonacci recurrence with O(1) space."],
        "optimal_complexity": {"time": "O(n)", "space": "O(1)"},
        "starter_code": {
            "python": "def climb_stairs(n):\n    # Return distinct ways to reach step n\n    pass\n",
            "javascript": "function climbStairs(n) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int climbStairs(int n) {\n        return 0;\n    }\n}\n",
            "cpp": "int climbStairs(int n) {\n    return 0;\n}\n",
        },
        "test_cases": [
            {"args": [2], "expected": 2, "hidden": False, "explanation": "1+1 or 2."},
            {"args": [3], "expected": 3, "hidden": False, "explanation": "1+1+1, 1+2, or 2+1."},
            {"args": [5], "expected": 8, "hidden": True},
            {"args": [10], "expected": 89, "hidden": True},
        ],
    },
    {
        "id": "product-except-self",
        "title": "Product of Array Except Self",
        "difficulty": "Medium",
        "topic": "Arrays & Prefix Sums",
        "acceptance_rate": 66.4,
        "tags": ["Array", "Prefix Sum"],
        "function_name": "product_except_self",
        "description": (
            "Given an integer array `nums`, return an array `answer` such that `answer[i]` is equal to the "
            "product of all the elements of `nums` except `nums[i]`. Do NOT use division."
        ),
        "constraints": ["2 <= nums.length <= 10^5", "You must solve it in O(n) time without using division."],
        "hints": ["Perform a prefix product pass from left to right.", "Multiply by a suffix product pass from right to left."],
        "optimal_complexity": {"time": "O(n)", "space": "O(1)"},
        "starter_code": {
            "python": "def product_except_self(nums):\n    n = len(nums)\n    ans = [1] * n\n    pass\n",
            "javascript": "function productExceptSelf(nums) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int[] productExceptSelf(int[] nums) {\n        return new int[]{};\n    }\n}\n",
            "cpp": "vector<int> productExceptSelf(vector<int>& nums) {\n    return {};\n}\n",
        },
        "test_cases": [
            {"args": [[1, 2, 3, 4]], "expected": [24, 12, 8, 6], "hidden": False, "explanation": "Prefix * suffix products."},
            {"args": [[-1, 1, 0, -3, 3]], "expected": [0, 0, 9, 0, 0], "hidden": False, "explanation": "Zero zeroes out all other indices."},
            {"args": [[2, 3]], "expected": [3, 2], "hidden": True},
        ],
    },
    {
        "id": "coin-change",
        "title": "Coin Change (Min Coins)",
        "difficulty": "Hard",
        "topic": "Dynamic Programming",
        "acceptance_rate": 44.5,
        "tags": ["Array", "Dynamic Programming", "BFS"],
        "function_name": "coin_change",
        "description": (
            "You are given an integer array `coins` representing coins of different denominations and an integer `amount`. "
            "Return the fewest number of coins needed to make up that amount, or -1 if it cannot be made up."
        ),
        "constraints": ["1 <= coins.length <= 12", "0 <= amount <= 10^4"],
        "hints": ["Define dp[a] as the minimum coins needed to form amount a.", "Initialize dp with amount + 1 and dp[0] = 0."],
        "optimal_complexity": {"time": "O(amount * coins)", "space": "O(amount)"},
        "starter_code": {
            "python": "def coin_change(coins, amount):\n    # Bottom-up dynamic programming\n    pass\n",
            "javascript": "function coinChange(coins, amount) {\n  // Write your solution here\n}\n",
            "java": "class Solution {\n    public int coinChange(int[] coins, int amount) {\n        return -1;\n    }\n}\n",
            "cpp": "int coinChange(vector<int>& coins, int amount) {\n    return -1;\n}\n",
        },
        "test_cases": [
            {"args": [[1, 2, 5], 11], "expected": 3, "hidden": False, "explanation": "11 = 5 + 5 + 1."},
            {"args": [[2], 3], "expected": -1, "hidden": False, "explanation": "Cannot form 3 using only 2s."},
            {"args": [[1], 0], "expected": 0, "hidden": True},
            {"args": [[1, 3, 4], 6], "expected": 2, "hidden": True},
        ],
    },
]

# Merge expanded 100+ LeetCode-pattern problem bank without duplicating existing IDs
from app.data.coding_problems_bank import EXTRA_CODING_PROBLEMS as _EXTRA_CODING_PROBLEMS
_EXISTING_PROBLEM_IDS = {p["id"] for p in PROBLEMS}
for _prob in _EXTRA_CODING_PROBLEMS:
    if _prob["id"] not in _EXISTING_PROBLEM_IDS:
        PROBLEMS.append(_prob)
        _EXISTING_PROBLEM_IDS.add(_prob["id"])

# All coding progress and submissions are persisted in PostgreSQL (coding_progress & coding_submissions).


def _validate_python_ast(source_code: str) -> Optional[str]:
    """Static AST security guard blocking imports of dangerous modules, dunders, and unsafe builtins."""
    try:
        tree = ast.parse(source_code)
    except SyntaxError as exc:
        return f"SYNTAX_ERROR:{exc.msg} (line {exc.lineno})"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in FORBIDDEN_IMPORTS or root not in {"math", "collections", "heapq", "bisect", "itertools", "functools"}:
                    return f"SECURITY:Disallowed import '{alias.name}'."
        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root in FORBIDDEN_IMPORTS or root not in {"math", "collections", "heapq", "bisect", "itertools", "functools"}:
                return f"SECURITY:Disallowed import from '{node.module}'."
        elif isinstance(node, ast.Attribute):
            if node.attr.startswith("__") and node.attr.endswith("__"):
                return f"SECURITY:Dunder attribute access '{node.attr}' is prohibited in sandbox."
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in FORBIDDEN_CALLS:
                return f"SECURITY:Call to '{node.func.id}()' is prohibited in sandbox."
        elif isinstance(node, ast.Name):
            if node.id.startswith("__") and node.id.endswith("__"):
                return f"SECURITY:Access to '{node.id}' is prohibited in sandbox."
    return None


def _safe_import(name: str, globals_dict=None, locals_dict=None, fromlist=(), level=0):
    allowed = {"math", "collections", "heapq", "bisect", "itertools", "functools"}
    root = name.split(".")[0]
    if root not in allowed:
        raise ImportError(f"Module '{name}' is not allowed in the coding sandbox.")
    return __import__(name, globals_dict, locals_dict, fromlist, level)


class CodingService:
    def _find_problem(self, problem_id: str) -> Dict[str, Any]:
        for p in PROBLEMS:
            if p["id"] == problem_id:
                return p
        raise EntityNotFoundException("CodingProblem", problem_id)

    def _get_progress_map(self, db: Session, user_id: int) -> Dict[str, CodingProgress]:
        rows = db.scalars(select(CodingProgress).where(CodingProgress.user_id == user_id)).all()
        return {r.problem_id: r for r in rows}

    def _upsert_progress(self, db: Session, user_id: int, problem_id: str) -> CodingProgress:
        prog = db.scalar(
            select(CodingProgress).where(
                CodingProgress.user_id == user_id,
                CodingProgress.problem_id == problem_id,
            )
        )
        if not prog:
            prog = CodingProgress(user_id=user_id, problem_id=problem_id, attempts_count=0, is_solved=False)
            db.add(prog)
            db.flush()
        return prog

    def _record_execution(
        self,
        db: Session,
        user_id: int,
        problem_id: str,
        req: CodeExecutionRequest,
        resp: CodeExecutionResponse,
    ) -> CodeExecutionResponse:
        sub = CodingSubmission(
            user_id=user_id,
            problem_id=problem_id,
            language=req.language,
            mode=req.mode,
            source_code=req.source_code,
            verdict=resp.verdict,
            passed_count=resp.passed_count,
            total_count=resp.total_count,
            runtime_ms=resp.runtime_ms,
        )
        db.add(sub)
        prog = self._upsert_progress(db, user_id, problem_id)
        prog.attempts_count += 1
        prog.last_language = req.language
        prog.last_code = req.source_code
        prog.updated_at = datetime.now(timezone.utc)
        if resp.verdict == "Accepted" and req.mode == "submit":
            prog.is_solved = True
            if not prog.solved_at:
                prog.solved_at = datetime.now(timezone.utc)
            if prog.best_runtime_ms is None or resp.runtime_ms < prog.best_runtime_ms:
                prog.best_runtime_ms = resp.runtime_ms
        db.commit()
        return resp

    def save_draft(self, db: Session, user_id: int, problem_id: str, req: CodeDraftSaveRequest) -> dict:
        self._find_problem(problem_id)
        prog = self._upsert_progress(db, user_id, problem_id)
        prog.last_language = req.language
        prog.last_code = req.source_code
        prog.updated_at = datetime.now(timezone.utc)
        db.commit()
        return {"problem_id": problem_id, "language": prog.last_language, "saved": True}

    def list_submissions(self, db: Session, user_id: int, problem_id: str) -> List[CodingSubmissionRecord]:
        self._find_problem(problem_id)
        rows = db.scalars(
            select(CodingSubmission)
            .where(CodingSubmission.user_id == user_id, CodingSubmission.problem_id == problem_id)
            .order_by(CodingSubmission.created_at.desc(), CodingSubmission.id.desc())
            .limit(25)
        ).all()
        return [CodingSubmissionRecord.model_validate(r) for r in rows]

    def list_problems(
        self,
        db: Session,
        user_id: int,
        difficulty: Optional[str] = None,
        topic: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[CodingProblemSummary]:
        prog_map = self._get_progress_map(db, user_id)
        results: List[CodingProblemSummary] = []
        for p in PROBLEMS:
            if difficulty and difficulty.lower() != "all" and p["difficulty"].lower() != difficulty.lower():
                continue
            if topic and topic.lower() != "all" and topic.lower() not in p["topic"].lower():
                continue
            if search:
                q = search.lower()
                if q not in p["title"].lower() and q not in p["topic"].lower() and not any(q in t.lower() for t in p["tags"]):
                    continue
            prog = prog_map.get(p["id"])
            results.append(
                CodingProblemSummary(
                    id=p["id"],
                    title=p["title"],
                    difficulty=p["difficulty"],
                    topic=p["topic"],
                    acceptance_rate=p["acceptance_rate"],
                    tags=p["tags"],
                    solved=bool(prog.is_solved) if prog else False,
                    attempts_count=prog.attempts_count if prog else 0,
                    best_runtime_ms=prog.best_runtime_ms if prog else None,
                )
            )
        return results

    def get_problem_detail(self, db: Session, user_id: int, problem_id: str) -> CodingProblemDetail:
        p = self._find_problem(problem_id)
        prog = db.scalar(
            select(CodingProgress).where(
                CodingProgress.user_id == user_id,
                CodingProgress.problem_id == problem_id,
            )
        )
        public_examples = [
            CodingTestCasePublic(
                input_display=", ".join(repr(a) for a in tc["args"]),
                expected_output=repr(tc["expected"]),
                explanation=tc.get("explanation"),
            )
            for tc in p["test_cases"]
            if not tc.get("hidden")
        ]
        return CodingProblemDetail(
            id=p["id"],
            title=p["title"],
            difficulty=p["difficulty"],
            topic=p["topic"],
            acceptance_rate=p["acceptance_rate"],
            tags=p["tags"],
            solved=bool(prog.is_solved) if prog else False,
            attempts_count=prog.attempts_count if prog else 0,
            best_runtime_ms=prog.best_runtime_ms if prog else None,
            description=p["description"],
            constraints=p["constraints"],
            function_name=p["function_name"],
            examples=public_examples,
            starter_code=p["starter_code"],
            saved_code=prog.last_code if prog else None,
            saved_language=prog.last_language if prog else None,
            hints=p["hints"],
            optimal_complexity=p["optimal_complexity"],
            total_test_cases=len(p["test_cases"]),
        )

    def execute_code(
        self,
        db: Session,
        user_id: int,
        problem_id: str,
        req: CodeExecutionRequest,
    ) -> CodeExecutionResponse:
        p = self._find_problem(problem_id)

        if req.language != "python":
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Reviewed",
                passed_count=0,
                total_count=len(p["test_cases"]),
                runtime_ms=1.2,
                feedback=(
                    f"Code received in {req.language.upper()}. Live automated test execution runs in Python 3.12 "
                    f"in this sandbox; switch to Python to execute all {len(p['test_cases'])} test cases instantly."
                ),
                test_results=[],
            )

        check = _validate_python_ast(req.source_code)
        if check:
            if check.startswith("SYNTAX_ERROR:"):
                return CodeExecutionResponse(
                    problem_id=problem_id,
                    language=req.language,
                    verdict="Syntax Error",
                    passed_count=0,
                    total_count=len(p["test_cases"]),
                    runtime_ms=0.0,
                    feedback=check.replace("SYNTAX_ERROR:", "Syntax Error: "),
                    test_results=[],
                )
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Security Violation",
                passed_count=0,
                total_count=len(p["test_cases"]),
                runtime_ms=0.0,
                feedback=check.replace("SECURITY:", "Sandbox Policy: "),
                test_results=[],
            )

        cases = [tc for tc in p["test_cases"] if req.mode == "submit" or not tc.get("hidden")]
        stdin_payload = json.dumps({
            "source": req.source_code,
            "fn_name": p["function_name"],
            "cases": cases,
        })

        start = time.perf_counter()
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", _SUBPROCESS_RUNNER],
                input=stdin_payload,
                text=True,
                capture_output=True,
                timeout=EXECUTION_TIMEOUT_SECONDS,
                env={},
            )
        except subprocess.TimeoutExpired:
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Time Limit Exceeded",
                passed_count=0,
                total_count=len(cases),
                runtime_ms=round(EXECUTION_TIMEOUT_SECONDS * 1000, 2),
                feedback=f"Execution exceeded the {EXECUTION_TIMEOUT_SECONDS:.1f}s time limit. Check for infinite loops or optimize complexity.",
                test_results=[],
            )
        except Exception as exc:
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Runtime Error",
                passed_count=0,
                total_count=len(cases),
                runtime_ms=round((time.perf_counter() - start) * 1000, 2),
                feedback=f"Sandbox execution failed: {type(exc).__name__}",
                test_results=[],
            )

        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        if proc.returncode != 0 or not proc.stdout.strip():
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Runtime Error",
                passed_count=0,
                total_count=len(cases),
                runtime_ms=elapsed_ms,
                feedback=(proc.stderr.strip()[:400] or "Code exited abnormally without producing output."),
                test_results=[],
            )

        try:
            out = json.loads(proc.stdout.strip().splitlines()[-1])
        except json.JSONDecodeError:
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Runtime Error",
                passed_count=0,
                total_count=len(cases),
                runtime_ms=elapsed_ms,
                feedback="Failed to parse sandbox output.",
                test_results=[],
            )

        stdout_text = out.get("stdout", "")
        if out.get("load_error"):
            return CodeExecutionResponse(
                problem_id=problem_id,
                language=req.language,
                verdict="Runtime Error",
                passed_count=0,
                total_count=len(cases),
                runtime_ms=elapsed_ms,
                stdout=stdout_text,
                feedback=out["load_error"],
                test_results=[],
            )

        results = [TestCaseResult(**r) for r in out.get("results", [])]
        passed_count = sum(1 for r in results if r.passed)
        all_passed = passed_count == len(cases) and len(cases) > 0

        verdict = "Accepted" if all_passed else "Wrong Answer"
        if any(r.error for r in results):
            verdict = "Runtime Error"

        if all_passed:
            feedback = (
                f"All {passed_count}/{len(cases)} test cases passed! Optimal complexity target: "
                f"Time {p['optimal_complexity']['time']}, Space {p['optimal_complexity']['space']}."
            )
        else:
            feedback = f"Passed {passed_count}/{len(cases)} test cases. Review failing cases and edge conditions."

        resp = CodeExecutionResponse(
            problem_id=problem_id,
            language=req.language,
            verdict=verdict,
            passed_count=passed_count,
            total_count=len(cases),
            runtime_ms=elapsed_ms,
            stdout=stdout_text,
            feedback=feedback,
            test_results=results,
        )
        return self._record_execution(db, user_id, problem_id, req, resp)


coding_service = CodingService()
