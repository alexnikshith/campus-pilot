from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.db.session import engine, get_db
from app.models.study_assistant import LectureNote, StudyChatMessage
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
    StudyChatMessageResponse,
    StudyChatSendRequest,
    StudyChatSendResponse,
    StudyChatStatusResponse,
)
from app.services.ai_chat_service import generate_chat_reply, get_ai_status
from app.services.study_assistant_service import study_assistant_service

router = APIRouter(prefix="/study-assistant", tags=["AI Study Assistant"])

_chat_table_verified = False


def _ensure_chat_table(db: Session) -> None:
    global _chat_table_verified
    if _chat_table_verified:
        return
    try:
        StudyChatMessage.__table__.create(bind=engine, checkfirst=True)
        _chat_table_verified = True
    except Exception:
        try:
            StudyChatMessage.__table__.create(bind=db.get_bind(), checkfirst=True)
            _chat_table_verified = True
        except Exception:
            pass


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


@router.get("/chat/status", response_model=ResponseEnvelope[StudyChatStatusResponse])
def get_chat_status(
    current_user: User = Depends(get_current_active_user),
):
    return ResponseEnvelope(
        success=True,
        data=StudyChatStatusResponse(**get_ai_status()),
        message="AI chat provider status retrieved",
    )


@router.get("/chat/history", response_model=ResponseEnvelope[List[StudyChatMessageResponse]])
def get_chat_history(
    note_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_chat_table(db)
    stmt = select(StudyChatMessage).where(StudyChatMessage.user_id == current_user.id)
    if note_id is not None:
        stmt = stmt.where(StudyChatMessage.note_id == note_id)
    else:
        stmt = stmt.where(StudyChatMessage.note_id.is_(None))
    stmt = stmt.order_by(StudyChatMessage.created_at.asc(), StudyChatMessage.id.asc())
    messages = db.scalars(stmt).all()
    return ResponseEnvelope(
        success=True,
        data=[StudyChatMessageResponse.model_validate(m) for m in messages],
        message="Chat history retrieved",
    )


@router.post("/chat", response_model=ResponseEnvelope[StudyChatSendResponse])
async def send_chat_message(
    payload: StudyChatSendRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_chat_table(db)
    note: Optional[LectureNote] = None
    if payload.note_id is not None:
        note = db.get(LectureNote, payload.note_id)
        if not note:
            raise EntityNotFoundException("LectureNote", payload.note_id)
        if note.user_id != current_user.id and current_user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You do not have access to this lecture note.")

    # Load recent conversation history for multi-turn context
    hist_stmt = select(StudyChatMessage).where(StudyChatMessage.user_id == current_user.id)
    if note is not None:
        hist_stmt = hist_stmt.where(StudyChatMessage.note_id == note.id)
    else:
        hist_stmt = hist_stmt.where(StudyChatMessage.note_id.is_(None))
    hist_stmt = hist_stmt.order_by(StudyChatMessage.id.desc()).limit(12)
    recent_rows = list(reversed(db.scalars(hist_stmt).all()))
    history = [{"role": r.role, "content": r.content} for r in recent_rows]

    user_msg = StudyChatMessage(
        user_id=current_user.id,
        note_id=note.id if note else None,
        role="user",
        content=payload.message.strip(),
        provider="user",
    )
    db.add(user_msg)
    db.flush()

    reply_text, provider = await generate_chat_reply(
        user_message=payload.message.strip(),
        history=history,
        note_title=note.title if note else None,
        note_subject=note.subject if note else None,
        note_text=note.extracted_text if note else None,
    )

    assistant_msg = StudyChatMessage(
        user_id=current_user.id,
        note_id=note.id if note else None,
        role="assistant",
        content=reply_text,
        provider=provider,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return ResponseEnvelope(
        success=True,
        data=StudyChatSendResponse(
            user_message=StudyChatMessageResponse.model_validate(user_msg),
            assistant_message=StudyChatMessageResponse.model_validate(assistant_msg),
            provider=provider,
        ),
        message=f"Reply generated via {provider}",
    )


@router.delete("/chat/history", response_model=ResponseEnvelope[dict])
def clear_chat_history(
    note_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_chat_table(db)
    stmt = select(StudyChatMessage).where(StudyChatMessage.user_id == current_user.id)
    if note_id is not None:
        stmt = stmt.where(StudyChatMessage.note_id == note_id)
    else:
        stmt = stmt.where(StudyChatMessage.note_id.is_(None))
    rows = db.scalars(stmt).all()
    count = len(rows)
    for r in rows:
        db.delete(r)
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_count": count},
        message="Chat history cleared",
    )
