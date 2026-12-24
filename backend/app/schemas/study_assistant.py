from datetime import datetime
from typing import Dict, List, Optional, Any
from pydantic import BaseModel, ConfigDict, Field


class LectureNoteCreateTextRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    subject: str = Field(min_length=2, max_length=100)
    content: str = Field(min_length=40, max_length=100000)


class NoteSummaryRequest(BaseModel):
    summary_type: str = Field(default="executive", pattern="^(executive|detailed|key_takeaways)$")


class NoteSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    note_id: int
    summary_type: str
    summary_content: str
    is_ai_generated: bool
    created_at: datetime


class FlashcardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    front_prompt: str
    back_solution: str
    mastery_level: int
    last_reviewed_at: Optional[datetime] = None


class FlashcardReviewRequest(BaseModel):
    mastery_level: int = Field(ge=0, le=5)


class FlashcardDeckResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    note_id: int
    user_id: int
    title: str
    card_count: int
    created_at: datetime
    cards: List[FlashcardResponse] = Field(default_factory=list)


class NoteMCQResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    note_id: int
    question_text: str
    options: List[Dict[str, Any]]
    correct_option: str
    explanation: str
    created_at: datetime


class NoteAskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)


class NoteAskResponse(BaseModel):
    note_id: int
    question: str
    answer: str
    relevant_excerpts: List[str] = Field(default_factory=list)
    confidence: float


class LectureNoteSummaryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    subject: str
    original_filename: str
    file_size_bytes: int
    page_count: int
    summary_count: int = 0
    flashcard_count: int = 0
    mcq_count: int = 0
    created_at: datetime
    updated_at: datetime


class LectureNoteDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    subject: str
    original_filename: str
    file_size_bytes: int
    extracted_text: str
    page_count: int
    summaries: List[NoteSummaryResponse] = Field(default_factory=list)
    flashcard_decks: List[FlashcardDeckResponse] = Field(default_factory=list)
    mcqs: List[NoteMCQResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class StudyChatStatusResponse(BaseModel):
    live_ai_enabled: bool
    active_provider: str  # gemini | groq | local
    has_gemini: bool
    has_groq: bool


class StudyChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    note_id: Optional[int] = None
    role: str
    content: str
    provider: str
    created_at: datetime


class StudyChatSendRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    note_id: Optional[int] = None


class StudyChatSendResponse(BaseModel):
    user_message: StudyChatMessageResponse
    assistant_message: StudyChatMessageResponse
    provider: str
