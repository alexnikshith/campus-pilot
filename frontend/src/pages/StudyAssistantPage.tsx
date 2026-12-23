import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  FileUp,
  HelpCircle,
  Layers,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { studyAssistantService } from '../services/platformService';
import {
  LectureNoteDetail,
  LectureNoteSummaryItem,
  NoteAskResult,
} from '../types/platform';

export const StudyAssistantPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [notes, setNotes] = useState<LectureNoteSummaryItem[]>([]);
  const [selected, setSelected] = useState<LectureNoteDetail | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'flashcards' | 'mcqs' | 'qa'>('summary');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Add Note modal
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('DBMS');
  const [newContent, setNewContent] = useState('');
  const [addMode, setAddMode] = useState<'text' | 'pdf'>('text');

  // Flashcard flip state
  const [flippedIds, setFlippedIds] = useState<Set<number>>(new Set());
  // MCQ answer state
  const [mcqChoices, setMcqChoices] = useState<Record<number, string>>({});
  // Q&A state
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<NoteAskResult | null>(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await studyAssistantService.listNotes();
      setNotes(list);
      if (list.length > 0 && !selected) {
        const detail = await studyAssistantService.getNote(list[0].id);
        setSelected(detail);
      }
    } catch {
      toastError('Failed to load lecture notes.');
    } finally {
      setLoading(false);
    }
  }, [selected, toastError]);

  useEffect(() => {
    loadNotes();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openNote = async (id: number) => {
    try {
      const detail = await studyAssistantService.getNote(id);
      setSelected(detail);
      setQaResult(null);
      setMcqChoices({});
    } catch {
      toastError('Could not load note details.');
    }
  };

  const handleCreateText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newTitle.trim() || newContent.trim().length < 40) {
      toastError('Enter a note title and at least 40 characters of lecture notes.');
      return;
    }
    setBusy(true);
    try {
      const created = await studyAssistantService.createTextNote({
        title: newTitle.trim(),
        subject: newSubject.trim(),
        content: newContent.trim(),
      });
      setSelected(created);
      setShowAdd(false);
      setNewTitle('');
      setNewContent('');
      toastSuccess('Lecture note indexed!');
      loadNotes();
    } catch {
      toastError('Failed to save lecture note.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !newTitle.trim()) {
      toastError('Provide a title before uploading the PDF.');
      return;
    }
    setBusy(true);
    try {
      const created = await studyAssistantService.uploadPdf(file, newTitle.trim(), newSubject.trim());
      setSelected(created);
      setShowAdd(false);
      setNewTitle('');
      toastSuccess('PDF uploaded and extracted!');
      loadNotes();
    } catch {
      toastError('Failed to upload PDF note (max 15 MB, text-based PDF).');
    } finally {
      setBusy(false);
    }
  };

  const handleSummarize = async (type: 'executive' | 'detailed' | 'key_takeaways') => {
    if (!selected) return;
    setBusy(true);
    try {
      await studyAssistantService.summarize(selected.id, type);
      await openNote(selected.id);
      toastSuccess('Summary generated from your notes.');
    } catch {
      toastError('Could not generate summary.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenFlashcards = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await studyAssistantService.generateFlashcards(selected.id);
      await openNote(selected.id);
      toastSuccess('Flashcard deck generated!');
    } catch {
      toastError('Failed to generate flashcards.');
    } finally {
      setBusy(false);
    }
  };

  const handleMastery = async (cardId: number, level: number) => {
    try {
      await studyAssistantService.reviewFlashcard(cardId, level);
      if (selected) await openNote(selected.id);
      toastSuccess(`Mastery updated to ${level}/5`);
    } catch {
      toastError('Failed to update mastery.');
    }
  };

  const handleGenMcqs = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await studyAssistantService.generateMcqs(selected.id);
      await openNote(selected.id);
      toastSuccess('Practice MCQs generated!');
    } catch {
      toastError('Failed to generate MCQs.');
    } finally {
      setBusy(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !question.trim()) return;
    setBusy(true);
    try {
      const res = await studyAssistantService.ask(selected.id, question.trim());
      setQaResult(res);
    } catch {
      toastError('Could not answer question.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNote = async (id: number) => {
    try {
      await studyAssistantService.remove(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (selected?.id === id) setSelected(null);
      toastSuccess('Note deleted.');
    } catch {
      toastError('Failed to delete note.');
    }
  };

  const allCards = selected ? selected.flashcard_decks.flatMap((d) => d.cards) : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Sparkles className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">AI Study Assistant</h1>
          </div>
          <p className="text-sm text-slate-400">
            Turn lecture PDFs and notes into summaries, spaced flashcards, practice MCQs, and grounded Q&A.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowAdd(true)}>
          Add Lecture Note
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Notes Sidebar */}
        <div className="xl:col-span-4 space-y-2">
          {loading ? (
            <Skeleton className="h-28 w-full rounded-2xl" />
          ) : notes.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center space-y-3">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-400">No lecture notes uploaded yet.</p>
                <Button variant="primary" size="sm" onClick={() => setShowAdd(true)}>Upload First Note</Button>
              </CardContent>
            </Card>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                onClick={() => openNote(n.id)}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  selected?.id === n.id ? 'bg-brand-500/10 border-brand-500/50' : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Badge variant="outline" className="mb-1.5">{n.subject}</Badge>
                    <h4 className="text-sm font-semibold text-slate-100 truncate">{n.title}</h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {n.summary_count} summaries • {n.flashcard_count} cards • {n.mcq_count} MCQs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNote(n.id);
                    }}
                    className="p-1 text-slate-500 hover:text-rose-400"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Workspace Panel */}
        <div className="xl:col-span-8">
          {!selected ? (
            <Card>
              <CardContent className="p-12 text-center text-sm text-slate-400">
                Select or add a lecture note to generate study aids.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                  <div>
                    <Badge variant="brand" className="mb-1">{selected.subject}</Badge>
                    <h2 className="text-lg font-bold text-slate-100">{selected.title}</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'summary', label: 'Summaries', icon: BookOpen },
                      { id: 'flashcards', label: 'Flashcards', icon: Layers },
                      { id: 'mcqs', label: 'MCQs', icon: HelpCircle },
                      { id: 'qa', label: 'Ask Note', icon: MessageSquare },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          activeTab === t.id ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-800 text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        <t.icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeTab === 'summary' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" isLoading={busy} onClick={() => handleSummarize('executive')}>Executive Summary</Button>
                      <Button variant="outline" size="sm" isLoading={busy} onClick={() => handleSummarize('key_takeaways')}>Key Takeaways</Button>
                      <Button variant="outline" size="sm" isLoading={busy} onClick={() => handleSummarize('detailed')}>Detailed Breakdown</Button>
                    </div>
                    {selected.summaries.length === 0 ? (
                      <p className="text-xs text-slate-400 py-6 text-center">Click a button above to generate a summary from this note.</p>
                    ) : (
                      selected.summaries.map((s) => (
                        <div key={s.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                          <Badge variant="brand">{s.summary_type.replace('_', ' ')}</Badge>
                          <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">{s.summary_content}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'flashcards' && (
                  <div className="space-y-4">
                    <Button variant="primary" size="sm" isLoading={busy} onClick={handleGenFlashcards} leftIcon={<Sparkles className="w-4 h-4" />}>
                      Generate Flashcard Deck
                    </Button>
                    {allCards.length === 0 ? (
                      <p className="text-xs text-slate-400 py-6 text-center">No flashcards generated yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {allCards.map((c) => {
                          const flipped = flippedIds.has(c.id);
                          return (
                            <div
                              key={c.id}
                              onClick={() =>
                                setFlippedIds((prev) => {
                                  const next = new Set(prev);
                                  next.has(c.id) ? next.delete(c.id) : next.add(c.id);
                                  return next;
                                })
                              }
                              className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-brand-500/40 cursor-pointer space-y-3"
                            >
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-brand-400 font-bold uppercase">{flipped ? 'Answer' : 'Prompt (click to flip)'}</span>
                                <Badge variant={c.mastery_level >= 4 ? 'success' : 'warning'}>Mastery {c.mastery_level}/5</Badge>
                              </div>
                              <p className="text-xs text-slate-200 leading-relaxed min-h-[48px]">
                                {flipped ? c.back_solution : c.front_prompt}
                              </p>
                              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                                {[1, 2, 3, 4, 5].map((lv) => (
                                  <button
                                    key={lv}
                                    type="button"
                                    onClick={() => handleMastery(c.id, lv)}
                                    className={`flex-1 py-1 rounded text-[10px] font-bold border ${
                                      c.mastery_level >= lv ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-500'
                                    }`}
                                  >
                                    {lv}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'mcqs' && (
                  <div className="space-y-4">
                    <Button variant="primary" size="sm" isLoading={busy} onClick={handleGenMcqs} leftIcon={<Sparkles className="w-4 h-4" />}>
                      Generate Practice MCQs
                    </Button>
                    {selected.mcqs.map((m, idx) => {
                      const picked = mcqChoices[m.id];
                      return (
                        <div key={m.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                          <p className="text-xs font-semibold text-slate-100">Q{idx + 1}. {m.question_text}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {m.options.map((opt) => {
                              const isPicked = picked === opt.id;
                              const isCorrect = opt.id === m.correct_option;
                              let cls = 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700';
                              if (picked && isCorrect) cls = 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200';
                              else if (isPicked && !isCorrect) cls = 'bg-rose-500/15 border-rose-500/50 text-rose-200';
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setMcqChoices((prev) => ({ ...prev, [m.id]: opt.id }))}
                                  className={`p-2.5 rounded-lg border text-left text-xs ${cls}`}
                                >
                                  <span className="font-bold mr-2">{opt.id}.</span>{opt.text}
                                </button>
                              );
                            })}
                          </div>
                          {picked && (
                            <p className="text-[11px] text-brand-300 bg-brand-950/20 p-2 rounded-lg border border-brand-500/20">
                              {m.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeTab === 'qa' && (
                  <div className="space-y-4">
                    <form onSubmit={handleAsk} className="flex gap-2">
                      <input
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Ask a question grounded in your lecture note..."
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
                      />
                      <Button type="submit" variant="primary" size="sm" isLoading={busy} leftIcon={<Send className="w-3.5 h-3.5" />}>
                        Ask
                      </Button>
                    </form>
                    {qaResult && (
                      <div className="p-4 rounded-xl bg-slate-950 border border-brand-500/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge variant="brand">Grounded Answer</Badge>
                          <span className="text-[11px] text-slate-400">Confidence {Math.round(qaResult.confidence * 100)}%</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{qaResult.answer}</p>
                        {qaResult.relevant_excerpts.length > 0 && (
                          <div className="pt-2 border-t border-slate-800 space-y-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400">Source Excerpts</span>
                            {qaResult.relevant_excerpts.map((ex, i) => (
                              <p key={i} className="text-[11px] text-slate-400 italic">&ldquo;{ex}&rdquo;</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Add Lecture Note Modal */}
      <Modal
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add Lecture Note"
        footer={
          addMode === 'text' ? (
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button variant="primary" size="sm" isLoading={busy} onClick={handleCreateText}>Save Note</Button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button type="button" onClick={() => setAddMode('text')} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${addMode === 'text' ? 'bg-brand-400 text-white font-semibold' : 'text-slate-400'}`}>Paste Notes</button>
            <button type="button" onClick={() => setAddMode('pdf')} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${addMode === 'pdf' ? 'bg-brand-400 text-white font-semibold' : 'text-slate-400'}`}>Upload PDF</button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Note Title" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., OS Deadlocks Lecture 4" />
            <Input label="Subject" required value={newSubject} onChange={(e) => setNewSubject(e.target.value)} placeholder="e.g., Operating Systems" />
          </div>
          {addMode === 'text' ? (
            <textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              rows={7}
              placeholder="Paste your lecture content, definitions, and theorems here..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
            />
          ) : (
            <label className="block border-2 border-dashed border-slate-700 hover:border-brand-500 rounded-2xl p-6 text-center cursor-pointer">
              <FileUp className="w-7 h-7 text-brand-400 mx-auto mb-2" />
              <p className="text-xs text-slate-100 font-semibold">{busy ? 'Extracting PDF...' : 'Select PDF Lecture File (max 15 MB)'}</p>
              <input type="file" accept=".pdf" onChange={handleUploadPdf} disabled={busy} className="hidden" />
            </label>
          )}
        </div>
      </Modal>
    </div>
  );
};
