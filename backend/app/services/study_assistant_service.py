import io
import os
import re
import uuid
from collections import Counter
from datetime import datetime, timezone
from typing import List, Optional, Tuple
from fastapi import UploadFile
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.exceptions import BadRequestException, EntityNotFoundException, ForbiddenException
from app.models.study_assistant import Flashcard, FlashcardDeck, LectureNote, NoteMCQ, NoteSummary
from app.models.user import User
from app.schemas.study_assistant import (
    FlashcardDeckResponse,
    FlashcardResponse,
    LectureNoteCreateTextRequest,
    LectureNoteDetailResponse,
    LectureNoteSummaryItem,
    NoteAskResponse,
    NoteMCQResponse,
    NoteSummaryResponse,
)

MAX_NOTE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB
STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were", "has",
    "have", "had", "not", "but", "can", "will", "into", "their", "about", "which",
    "when", "where", "what", "how", "why", "is", "in", "on", "at", "of", "to", "by",
    "an", "as", "be", "or", "if", "it", "its", "they", "them", "these", "those", "also",
    "such", "than", "then", "more", "most", "some", "any", "each", "both", "only",
}


def _split_sentences(text: str) -> List[str]:
    clean = re.sub(r"\s+", " ", text).strip()
    parts = re.split(r"(?<=[.!?])\s+", clean)
    return [p.strip() for p in parts if len(p.strip()) >= 20]


def _word_tokens(text: str) -> List[str]:
    return [w for w in re.findall(r"[a-zA-Z]{3,}", text.lower()) if w not in STOP_WORDS]


def _summarize_text(text: str, summary_type: str) -> str:
    sentences = _split_sentences(text)
    if not sentences:
        return text.strip()[:600]

    freq = Counter(_word_tokens(text))
    scored: List[Tuple[float, int, str]] = []
    for idx, sent in enumerate(sentences):
        toks = _word_tokens(sent)
        if not toks:
            continue
        score = sum(freq[t] for t in toks) / (len(toks) ** 0.5)
        # Mild positional boost for intro/definition sentences
        if idx == 0:
            score *= 1.15
        scored.append((score, idx, sent))

    if summary_type == "executive":
        top = sorted(scored, key=lambda x: -x[0])[:3]
        top.sort(key=lambda x: x[1])
        return " ".join(s[2] for s in top)
    elif summary_type == "key_takeaways":
        top = sorted(scored, key=lambda x: -x[0])[:5]
        top.sort(key=lambda x: x[1])
        return "\n".join(f"{i+1}. {s[2]}" for i, s in enumerate(top))
    else:  # detailed
        top = sorted(scored, key=lambda x: -x[0])[: min(8, len(scored))]
        top.sort(key=lambda x: x[1])
        return "\n\n".join(s[2] for s in top)


def _extract_flashcards(text: str, title: str) -> List[Tuple[str, str]]:
    sentences = _split_sentences(text)
    cards: List[Tuple[str, str]] = []

    for sent in sentences:
        # Look for definitional sentences like "X is ...", "X refers to ...", "X means ..."
        match = re.match(r"^([A-Z][A-Za-z0-9\s\-()/]{2,45}?)\s+(?:is|are|refers to|means|guarantees|ensures|represents)\s+(.+)$", sent)
        if match:
            term = match.group(1).strip()
            definition = sent
            if len(term.split()) <= 6:
                cards.append((f"Define or explain: {term}", definition))
        if len(cards) >= 6:
            break

    # Backfill using salient sentences with key terms
    if len(cards) < 3:
        freq = Counter(_word_tokens(text))
        for sent in sentences:
            toks = _word_tokens(sent)
            if not toks:
                continue
            key_term = max(toks, key=lambda t: freq[t]).title()
            front = f"What key concept from '{title}' relates to '{key_term}'?"
            if all(c[1] != sent for c in cards):
                cards.append((front, sent))
            if len(cards) >= 5:
                break

    if not cards:
        cards.append((f"Summarize the core idea of '{title}'", text.strip()[:280]))
    return cards


def _generate_mcqs(text: str, subject: str) -> List[dict]:
    sentences = _split_sentences(text)
    freq = Counter(_word_tokens(text))
    vocab = [w for w, _ in freq.most_common(40) if len(w) >= 4]
    mcqs: List[dict] = []

    for sent in sentences:
        toks = [w for w in re.findall(r"\b[a-zA-Z]{4,}\b", sent) if w.lower() not in STOP_WORDS]
        if len(toks) < 3:
            continue
        target = max(toks, key=lambda w: freq[w.lower()])
        blanked = re.sub(rf"\b{re.escape(target)}\b", "______", sent, count=1)

        distractors = [v.capitalize() for v in vocab if v.lower() != target.lower()][:3]
        while len(distractors) < 3:
            distractors.append(["Abstraction", "Concurrency", "Serialization", "Encapsulation"][len(distractors)])

        # Rotate correct option letter deterministically across A/B/C/D
        idx = len(mcqs) % 4
        letters = ["A", "B", "C", "D"]
        opt_texts = list(distractors)
        opt_texts.insert(idx, target.capitalize() if target[0].isupper() else target)

        mcqs.append({
            "question_text": f"[{subject}] Fill in the blank from your lecture notes: \"{blanked}\"",
            "options": [{"id": letters[i], "text": opt_texts[i]} for i in range(4)],
            "correct_option": letters[idx],
            "explanation": f"Grounded directly in your notes: {sent}",
        })
        if len(mcqs) >= 4:
            break

    return mcqs


class StudyAssistantService:
    def _get_note_owned(self, db: Session, user: User, note_id: int, with_relations: bool = False) -> LectureNote:
        stmt = select(LectureNote).where(LectureNote.id == note_id)
        if with_relations:
            stmt = stmt.options(
                joinedload(LectureNote.summaries),
                joinedload(LectureNote.flashcard_decks).joinedload(FlashcardDeck.cards),
                joinedload(LectureNote.mcqs),
            )
        note = db.scalars(stmt).unique().first()
        if not note:
            raise EntityNotFoundException("LectureNote", note_id)
        if note.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot access another student's lecture notes.")
        return note

    async def upload_pdf_note(
        self,
        db: Session,
        user: User,
        file: UploadFile,
        title: str,
        subject: str,
    ) -> LectureNoteDetailResponse:
        if not file.filename or not file.filename.lower().endswith(".pdf"):
            raise BadRequestException("Only PDF (.pdf) lecture note files are accepted.")
        content = await file.read()
        if len(content) == 0:
            raise BadRequestException("Uploaded PDF file is empty.")
        if len(content) > MAX_NOTE_SIZE_BYTES:
            raise BadRequestException("Lecture note PDF exceeds the maximum allowed size of 15 MB.")
        if not content.startswith(b"%PDF"):
            raise BadRequestException("Invalid PDF file signature.")

        try:
            reader = PdfReader(io.BytesIO(content))
            page_count = max(1, len(reader.pages))
            extracted_text = "\n".join((p.extract_text() or "") for p in reader.pages).strip()
        except Exception:
            raise BadRequestException("Failed to extract text from PDF. Please upload a valid text-based PDF.")

        if len(extracted_text) < 20:
            raise BadRequestException("PDF contains insufficient extractable text.")

        storage_filename = f"note_{uuid.uuid4().hex}.pdf"
        try:
            notes_dir = os.path.join(settings.STORAGE_DIR, "notes")
            os.makedirs(notes_dir, exist_ok=True)
            with open(os.path.join(notes_dir, storage_filename), "wb") as f:
                f.write(content)
        except OSError:
            pass

        note = LectureNote(
            user_id=user.id,
            title=title.strip()[:200],
            subject=subject.strip()[:100],
            original_filename=os.path.basename(file.filename)[:250],
            storage_filename=storage_filename,
            file_size_bytes=len(content),
            extracted_text=extracted_text,
            page_count=page_count,
        )
        db.add(note)
        db.commit()
        return self.get_note_detail(db, user, note.id)

    def create_text_note(
        self,
        db: Session,
        user: User,
        payload: LectureNoteCreateTextRequest,
    ) -> LectureNoteDetailResponse:
        raw_bytes = payload.content.encode("utf-8")
        pages = max(1, len(payload.content) // 1800 + 1)
        note = LectureNote(
            user_id=user.id,
            title=payload.title.strip(),
            subject=payload.subject.strip(),
            original_filename=f"{re.sub(r'[^a-zA-Z0-9_-]', '_', payload.title)[:60]}.txt",
            storage_filename=f"text_note_{uuid.uuid4().hex}.txt",
            file_size_bytes=len(raw_bytes),
            extracted_text=payload.content.strip(),
            page_count=pages,
        )
        db.add(note)
        db.commit()
        return self.get_note_detail(db, user, note.id)

    def list_notes(self, db: Session, user: User, subject: Optional[str] = None) -> List[LectureNoteSummaryItem]:
        stmt = (
            select(LectureNote)
            .options(
                joinedload(LectureNote.summaries),
                joinedload(LectureNote.flashcard_decks).joinedload(FlashcardDeck.cards),
                joinedload(LectureNote.mcqs),
            )
            .where(LectureNote.user_id == user.id)
        )
        if subject and subject.lower() != "all":
            stmt = stmt.where(LectureNote.subject == subject)
        stmt = stmt.order_by(LectureNote.created_at.desc(), LectureNote.id.desc())
        notes = db.scalars(stmt).unique().all()
        return [
            LectureNoteSummaryItem(
                id=n.id,
                user_id=n.user_id,
                title=n.title,
                subject=n.subject,
                original_filename=n.original_filename,
                file_size_bytes=n.file_size_bytes,
                page_count=n.page_count,
                summary_count=len(n.summaries),
                flashcard_count=sum(len(d.cards) for d in n.flashcard_decks),
                mcq_count=len(n.mcqs),
                created_at=n.created_at,
                updated_at=n.updated_at,
            )
            for n in notes
        ]

    def get_note_detail(self, db: Session, user: User, note_id: int) -> LectureNoteDetailResponse:
        note = self._get_note_owned(db, user, note_id, with_relations=True)
        return LectureNoteDetailResponse(
            id=note.id,
            user_id=note.user_id,
            title=note.title,
            subject=note.subject,
            original_filename=note.original_filename,
            file_size_bytes=note.file_size_bytes,
            extracted_text=note.extracted_text,
            page_count=note.page_count,
            summaries=[NoteSummaryResponse.model_validate(s) for s in sorted(note.summaries, key=lambda x: x.created_at, reverse=True)],
            flashcard_decks=[
                FlashcardDeckResponse(
                    id=d.id,
                    note_id=d.note_id,
                    user_id=d.user_id,
                    title=d.title,
                    card_count=len(d.cards),
                    created_at=d.created_at,
                    cards=[FlashcardResponse.model_validate(c) for c in d.cards],
                )
                for d in note.flashcard_decks
            ],
            mcqs=[NoteMCQResponse.model_validate(m) for m in note.mcqs],
            created_at=note.created_at,
            updated_at=note.updated_at,
        )

    def summarize_note(self, db: Session, user: User, note_id: int, summary_type: str) -> NoteSummaryResponse:
        note = self._get_note_owned(db, user, note_id)
        content = _summarize_text(note.extracted_text, summary_type)
        summary = NoteSummary(
            note_id=note.id,
            summary_type=summary_type,
            summary_content=content,
            is_ai_generated=False,
        )
        db.add(summary)
        db.commit()
        db.refresh(summary)
        return NoteSummaryResponse.model_validate(summary)

    def get_or_generate_flashcards(self, db: Session, user: User, note_id: int, force_generate: bool = False) -> List[FlashcardDeckResponse]:
        note = self._get_note_owned(db, user, note_id, with_relations=True)
        if note.flashcard_decks and not force_generate:
            return [
                FlashcardDeckResponse(
                    id=d.id,
                    note_id=d.note_id,
                    user_id=d.user_id,
                    title=d.title,
                    card_count=len(d.cards),
                    created_at=d.created_at,
                    cards=[FlashcardResponse.model_validate(c) for c in d.cards],
                )
                for d in note.flashcard_decks
            ]

        card_pairs = _extract_flashcards(note.extracted_text, note.title)
        deck = FlashcardDeck(
            note_id=note.id,
            user_id=user.id,
            title=f"{note.title[:160]} — Key Concepts Deck",
            card_count=len(card_pairs),
        )
        db.add(deck)
        db.flush()
        created_cards = []
        for front, back in card_pairs:
            c = Flashcard(deck_id=deck.id, front_prompt=front, back_solution=back, mastery_level=0)
            db.add(c)
            created_cards.append(c)
        db.commit()
        db.refresh(deck)
        return [
            FlashcardDeckResponse(
                id=deck.id,
                note_id=deck.note_id,
                user_id=deck.user_id,
                title=deck.title,
                card_count=len(created_cards),
                created_at=deck.created_at,
                cards=[FlashcardResponse.model_validate(c) for c in created_cards],
            )
        ]

    def review_flashcard(self, db: Session, user: User, flashcard_id: int, mastery_level: int) -> FlashcardResponse:
        card = db.scalars(
            select(Flashcard)
            .options(joinedload(Flashcard.deck))
            .where(Flashcard.id == flashcard_id)
        ).first()
        if not card:
            raise EntityNotFoundException("Flashcard", flashcard_id)
        if card.deck.user_id != user.id and user.role != "admin":
            raise ForbiddenException("You cannot review another student's flashcard.")
        card.mastery_level = mastery_level
        card.last_reviewed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(card)
        return FlashcardResponse.model_validate(card)

    def generate_note_mcqs(self, db: Session, user: User, note_id: int) -> List[NoteMCQResponse]:
        note = self._get_note_owned(db, user, note_id)
        raw_mcqs = _generate_mcqs(note.extracted_text, note.subject)
        created: List[NoteMCQ] = []
        for item in raw_mcqs:
            m = NoteMCQ(
                note_id=note.id,
                question_text=item["question_text"],
                options=item["options"],
                correct_option=item["correct_option"],
                explanation=item["explanation"],
            )
            db.add(m)
            created.append(m)
        db.commit()
        for m in created:
            db.refresh(m)
        return [NoteMCQResponse.model_validate(m) for m in created]

    def ask_note(self, db: Session, user: User, note_id: int, question: str) -> NoteAskResponse:
        note = self._get_note_owned(db, user, note_id)
        q_tokens = set(_word_tokens(question))
        sentences = _split_sentences(note.extracted_text)

        scored: List[Tuple[float, str]] = []
        for sent in sentences:
            s_tokens = set(_word_tokens(sent))
            if not s_tokens or not q_tokens:
                continue
            overlap = len(q_tokens & s_tokens)
            if overlap > 0:
                score = overlap / len(q_tokens)
                scored.append((score, sent))

        scored.sort(key=lambda x: -x[0])
        if not scored:
            return NoteAskResponse(
                note_id=note.id,
                question=question,
                answer=(
                    "I could not find a direct match for that question inside the uploaded lecture notes. "
                    "Try rephrasing with key terms from the document."
                ),
                relevant_excerpts=[],
                confidence=0.0,
            )

        top = scored[:3]
        excerpts = [t[1] for t in top]
        confidence = round(min(0.98, top[0][0] * 0.9 + 0.1), 2)
        return NoteAskResponse(
            note_id=note.id,
            question=question,
            answer=f"Based on your lecture notes for {note.subject}: {' '.join(excerpts[:2])}",
            relevant_excerpts=excerpts,
            confidence=confidence,
        )

    def delete_note(self, db: Session, user: User, note_id: int) -> None:
        note = self._get_note_owned(db, user, note_id)
        if note.user_id != user.id and user.role != "admin":
            raise ForbiddenException("You cannot delete another student's lecture note.")
        try:
            path = os.path.join(settings.STORAGE_DIR, "notes", note.storage_filename)
            if os.path.exists(path):
                os.remove(path)
        except OSError:
            pass
        db.delete(note)
        db.commit()


study_assistant_service = StudyAssistantService()
