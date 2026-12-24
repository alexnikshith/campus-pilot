import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bot,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  Video,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { ChatMarkdown } from '../components/study/ChatMarkdown';
import { useToast } from '../context/ToastContext';
import { interviewService } from '../services/platformService';
import { MockInterviewRecord, MockInterviewStats } from '../types/platform';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

const ROLES = [
  'Software Development Engineer (SDE-1)',
  'Backend Engineer',
  'Frontend Developer',
  'Full-Stack Developer',
  'Data Science & ML Engineer',
  'Cloud & DevOps Engineer',
];

const CATEGORIES = [
  'Mixed Full Loop',
  'Technical DSA & CS',
  'System Design',
  'HR / Behavioral',
];

export const MockInterviewsPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  // Setup configuration
  const [role, setRole] = useState(ROLES[0]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [totalQuestions, setTotalQuestions] = useState(5);

  // Live session state
  const [sessionActive, setSessionActive] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [isComplete, setIsComplete] = useState(false);
  const [provider, setProvider] = useState<string>('');
  const [answer, setAnswer] = useState('');
  const [thinking, setThinking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  // History & results
  const [history, setHistory] = useState<MockInterviewRecord[]>([]);
  const [stats, setStats] = useState<MockInterviewStats | null>(null);
  const [latestResult, setLatestResult] = useState<MockInterviewRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hist, st] = await Promise.all([
        interviewService.getHistory(),
        interviewService.getStats(),
      ]);
      setHistory(hist);
      setStats(st);
    } catch {
      toastError('Failed to load interview history.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  const handleStart = async () => {
    setLatestResult(null);
    setMessages([]);
    setQuestionNumber(1);
    setIsComplete(false);
    setSessionActive(true);
    setThinking(true);
    try {
      const res = await interviewService.liveTurn({
        role,
        category,
        difficulty,
        total_questions: totalQuestions,
        question_number: 1,
        messages: [],
      });
      setMessages([{ role: 'assistant', content: res.reply }]);
      setProvider(res.provider);
    } catch {
      toastError('Could not start live interview.');
      setSessionActive(false);
    } finally {
      setThinking(false);
    }
  };

  const handleSendAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = answer.trim();
    if (!clean || thinking || isComplete) return;

    const updatedMessages: ChatTurn[] = [...messages, { role: 'user', content: clean }];
    const nextQ = questionNumber + 1;
    setMessages(updatedMessages);
    setAnswer('');
    setThinking(true);

    try {
      const res = await interviewService.liveTurn({
        role,
        category,
        difficulty,
        total_questions: totalQuestions,
        question_number: nextQ,
        messages: updatedMessages,
      });
      setMessages([...updatedMessages, { role: 'assistant', content: res.reply }]);
      setQuestionNumber(res.question_number);
      setIsComplete(res.is_complete);
      setProvider(res.provider);
    } catch {
      toastError('Interviewer reply failed. Try sending again.');
    } finally {
      setThinking(false);
    }
  };

  const handleFinishAndAnalyze = async () => {
    const userAnswers = messages.filter((m) => m.role === 'user');
    if (userAnswers.length === 0) {
      toastError('Answer at least one question before generating an analysis.');
      return;
    }
    setAnalyzing(true);
    try {
      const evaluated = await interviewService.liveFinish({
        role,
        category,
        difficulty,
        messages,
      });
      setLatestResult(evaluated);
      setSessionActive(false);
      setIsComplete(false);
      toastSuccess(`Interview analyzed! Score: ${evaluated.overall_score}/10`);
      loadData();
    } catch {
      toastError('Failed to analyze interview transcript.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await interviewService.remove(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      if (latestResult?.id === id) setLatestResult(null);
      toastSuccess('Interview deleted.');
    } catch {
      toastError('Failed to delete interview.');
    }
  };

  const verdictBadge = (verdict?: string) => {
    if (verdict === 'Strong Hire' || verdict === 'Hire') return <Badge variant="success">{verdict}</Badge>;
    if (verdict === 'Lean Hire') return <Badge variant="warning">{verdict}</Badge>;
    return <Badge variant="danger">{verdict || 'Needs Prep'}</Badge>;
  };

  const progressPct = Math.min(100, Math.round((Math.min(questionNumber, totalQuestions) / totalQuestions) * 100));

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <Video className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Live AI Mock Interviewer</h1>
          </div>
          <p className="text-sm text-slate-400">
            Real-time conversational interview agent that probes your answers and generates a full hiring-committee scorecard.
          </p>
        </div>

        {sessionActive && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                setSessionActive(false);
                setMessages([]);
                setIsComplete(false);
              }}
            >
              Exit
            </Button>
            <Button
              variant="success"
              size="sm"
              isLoading={analyzing}
              leftIcon={<Square className="w-3.5 h-3.5" />}
              onClick={handleFinishAndAnalyze}
            >
              End & Analyze
            </Button>
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Sessions Completed</p><p className="text-2xl font-black text-slate-100">{stats?.total_sessions ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Avg Overall Score</p><p className="text-2xl font-black text-brand-400">{stats?.average_overall_score ?? 0}<span className="text-xs text-slate-500"> /10</span></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Strongest Track</p><p className="text-sm font-bold text-emerald-400 truncate mt-1">{stats?.best_category || 'Take first interview'}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Focus Track</p><p className="text-sm font-bold text-amber-400 truncate mt-1">{stats?.focus_category || 'None yet'}</p></CardContent></Card>
      </div>

      {/* Active Live Interview Room */}
      {sessionActive ? (
        <div className="flex flex-col h-[580px] rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm">
          {/* Room Header */}
          <div className="px-4 py-3 bg-white border-b border-slate-800 space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-slate-100">Live Interview — {role}</span>
                <Badge variant="brand">{category}</Badge>
                <Badge variant="outline">{difficulty}</Badge>
              </div>
              <div className="flex items-center gap-2">
                {provider && <Badge variant="success">{provider === 'groq' ? 'Groq AI' : provider === 'gemini' ? 'Gemini AI' : 'Local'}</Badge>}
                <span className="text-xs font-semibold text-slate-300">
                  Q{Math.min(questionNumber, totalQuestions)} / {totalQuestions}
                </span>
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-brand-400 rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          {/* Conversation Transcript */}
          <div className="flex-1 overflow-y-auto sidebar-scroll p-4 space-y-3">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div key={idx} className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div className="w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      isUser
                        ? 'max-w-[78%] bg-brand-400 text-white rounded-tr-sm whitespace-pre-wrap'
                        : 'max-w-[85%] bg-white border border-slate-800 text-slate-100 rounded-tl-sm shadow-sm'
                    }`}
                  >
                    {isUser ? msg.content : <ChatMarkdown content={msg.content} />}
                  </div>
                  {isUser && (
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-800 text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {thinking && (
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-800 px-4 py-3 text-xs text-slate-400 flex items-center gap-2 shadow-sm">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-400" />
                  Interviewer is thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Answer Input / Complete CTA */}
          {isComplete ? (
            <div className="p-4 bg-white border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <p className="text-xs font-medium text-slate-200">Interview finished! Generate your detailed evaluation scorecard now.</p>
              <Button variant="primary" size="sm" isLoading={analyzing} leftIcon={<Award className="w-4 h-4" />} onClick={handleFinishAndAnalyze}>
                Generate Analysis & Score
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSendAnswer} className="p-3 bg-white border-t border-slate-800 flex items-end gap-2 shrink-0">
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendAnswer(e);
                  }
                }}
                rows={2}
                disabled={thinking}
                placeholder="Answer naturally as you would in a live interview (Enter to send, Shift+Enter for new line)..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-400 resize-none"
              />
              <Button type="submit" variant="primary" size="sm" isLoading={thinking} disabled={!answer.trim() || thinking} leftIcon={<Send className="w-3.5 h-3.5" />}>
                Reply
              </Button>
            </form>
          )}
        </div>
      ) : (
        /* Setup Panel */
        <Card className="border-t-4 border-t-brand-400">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-400" /> Configure Your Live Interview
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  The AI interviewer greets you, listens to each response, asks follow-ups, and scores you at the end.
                </p>
              </div>
              <Badge variant="brand">Live Agent</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Interview Type</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Difficulty</label>
                <div className="flex gap-1.5">
                  {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        difficulty === d ? 'bg-brand-400 text-white border-brand-400' : 'bg-white text-slate-300 border-slate-700 hover:border-brand-300'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Questions</label>
                <div className="flex gap-1.5">
                  {[3, 5, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTotalQuestions(n)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        totalQuestions === n ? 'bg-brand-400 text-white border-brand-400' : 'bg-white text-slate-300 border-slate-700 hover:border-brand-300'
                      }`}
                    >
                      {n} Qs
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="primary" leftIcon={<Play className="w-4 h-4" />} onClick={handleStart}>
                Start Live Interview
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Analysis Scorecard */}
      {latestResult && !sessionActive && (
        <Card className="border-t-4 border-t-emerald-500">
          <CardContent className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-brand-400" />
                  <h3 className="text-lg font-bold text-slate-100">Interview Analysis Scorecard</h3>
                  {verdictBadge((latestResult.feedback_json as any)?.hire_verdict || (latestResult.evaluation_rubric as any)?.hire_verdict)}
                </div>
                <p className="text-xs text-slate-400 mt-1">{latestResult.role} • {latestResult.category}</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-black text-brand-400">{latestResult.overall_score}</span>
                <span className="text-sm text-slate-500"> / 10</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { label: 'Technical Accuracy', score: latestResult.technical_accuracy_score },
                { label: 'Communication & Clarity', score: latestResult.clarity_score },
                { label: 'Depth & Completeness', score: latestResult.completeness_score },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">{m.label}</span>
                  <span className="text-xl font-black text-slate-100">{m.score ?? 0}<span className="text-xs font-normal text-slate-500">/10</span></span>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">{latestResult.feedback_json?.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="font-bold text-emerald-700 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Demonstrated Strengths</div>
                {(latestResult.feedback_json?.strengths || []).map((s, i) => <p key={i} className="text-slate-200">• {s}</p>)}
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="font-bold text-amber-700 flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> Focus Improvements</div>
                {(latestResult.feedback_json?.improvements || []).map((s, i) => <p key={i} className="text-slate-200">• {s}</p>)}
              </div>
            </div>

            {Array.isArray((latestResult.evaluation_rubric as any)?.question_reviews) &&
              (latestResult.evaluation_rubric as any).question_reviews.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Question-by-Question Review</h4>
                  {(latestResult.evaluation_rubric as any).question_reviews.map((qr: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                      <p className="font-semibold text-slate-100">Q{idx + 1}. {qr.question}</p>
                      <p className="text-slate-300">{qr.feedback}</p>
                    </div>
                  ))}
                </div>
              )}
          </CardContent>
        </Card>
      )}

      {/* Past Interview History */}
      <Card>
        <CardContent className="p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Past Interviews ({history.length})</h3>
          {loading ? (
            <Skeleton className="h-24 w-full rounded-xl" />
          ) : history.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No interviews yet. Start your first live AI interview above!</p>
          ) : (
            <div className="space-y-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  onClick={() => {
                    setLatestResult(h);
                    setSessionActive(false);
                  }}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-brand-300 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 truncate">{h.question_text}</p>
                    <p className="text-[11px] text-slate-400">{h.role} • {h.category} • {new Date(h.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={Number(h.overall_score) >= 7 ? 'success' : 'warning'}>{h.overall_score}/10</Badge>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(h.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-400"
                      aria-label="Delete interview"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
