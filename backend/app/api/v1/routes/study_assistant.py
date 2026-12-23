from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.study_assistant import (
    FlashcardDeckResponse,
    FlashcardResponse,
    FlashcardReviewRequest,
    LectureNoteCreateTextRequest,
    LectureNoteDetailResponse,
    LectureNoteSummaryItem,
    NoteAskRequest,
    NoteAskResponse,
    NoteMCQResponse,
    NoteSummaryRequest,
    NoteSummaryResponse,
)
from app.services.study_assistant_service import study_assistant_service

router = APIRouter(prefix="/study-assistant", tags=["AI Study Assistant"])


@router.get("/notes", response_model=ResponseEnvelope[List[LectureNoteSummaryItem]])
def list_notes(
    subject: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = study_assistant_service.list_notes(db, current_user, subject=subject)
    return ResponseEnvelope(success=True, data=items, message="Lecture notes retrieved successfully")


@router.post("/notes/upload", response_model=ResponseEnvelope[LectureNoteDetailResponse], status_code=status.HTTP_201_CREATED)
async def upload_note_pdf(
    file: UploadFile = File(...),
    title: str = Form(...),
    subject: str = Form("General"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    note = await study_assistant_service.upload_pdf_note(db, current_user, file, title, subject)
    return ResponseEnvelope(success=True, data=note, message="Lecture note PDF uploaded and indexed")


@router.post("/notes/create-text", response_model=ResponseEnvelope[LectureNoteDetailResponse], status_code=status.HTTP_201_CREATED)
def create_text_note(
    payload: LectureNoteCreateTextRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    note = study_assistant_service.create_text_note(db, current_user, payload)
    return ResponseEnvelope(success=True, data=note, message="Lecture note created successfully")


@router.get("/notes/{note_id}", response_model=ResponseEnvelope[LectureNoteDetailResponse])
def get_note_detail(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    note = study_assistant_service.get_note_detail(db, current_user, note_id)
    return ResponseEnvelope(success=True, data=note, message="Lecture note retrieved")


@router.delete("/notes/{note_id}", response_model=ResponseEnvelope[dict])
def delete_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    study_assistant_service.delete_note(db, current_user, note_id)
    return ResponseEnvelope(success=True, data={"deleted_id": note_id}, message="Lecture note deleted")


@router.post("/notes/{note_id}/summarize", response_model=ResponseEnvelope[NoteSummaryResponse], status_code=status.HTTP_201_CREATED)
def summarize_note(
    note_id: int,
    payload: NoteSummaryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    summary = study_assistant_service.summarize_note(db, current_user, note_id, payload.summary_type)
    return ResponseEnvelope(success=True, data=summary, message="Note summary generated")


@router.get("/notes/{note_id}/flashcards", response_model=ResponseEnvelope[List[FlashcardDeckResponse]])
def get_note_flashcards(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    decks = study_assistant_service.get_or_generate_flashcards(db, current_user, note_id, force_generate=False)
    return ResponseEnvelope(success=True, data=decks, message="Flashcard decks retrieved")


@router.post("/notes/{note_id}/flashcards/generate", response_model=ResponseEnvelope[List[FlashcardDeckResponse]], status_code=status.HTTP_201_CREATED)
def generate_note_flashcards(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    decks = study_assistant_service.get_or_generate_flashcards(db, current_user, note_id, force_generate=True)
    return ResponseEnvelope(success=True, data=decks, message="New flashcard deck generated")


@router.patch("/flashcards/{flashcard_id}/review", response_model=ResponseEnvelope[FlashcardResponse])
def review_flashcard(
    flashcard_id: int,
    payload: FlashcardReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    card = study_assistant_service.review_flashcard(db, current_user, flashcard_id, payload.mastery_level)
    return ResponseEnvelope(success=True, data=card, message="Flashcard mastery updated")


@router.post("/notes/{note_id}/generate-mcqs", response_model=ResponseEnvelope[List[NoteMCQResponse]], status_code=status.HTTP_201_CREATED)
def generate_note_mcqs(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    mcqs = study_assistant_service.generate_note_mcqs(db, current_user, note_id)
    return ResponseEnvelope(success=True, data=mcqs, message="Practice MCQs generated from notes")


@router.post("/notes/{note_id}/ask", response_model=ResponseEnvelope[NoteAskResponse])
def ask_note(
    note_id: int,
    payload: NoteAskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = study_assistant_service.ask_note(db, current_user, note_id, payload.question)
    return ResponseEnvelope(success=True, data=result, message="Grounded answer extracted from lecture notes")
