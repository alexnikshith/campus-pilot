import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Send, Sparkles, Video, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { interviewService } from '../services/platformService';
import {
  InterviewQuestionPrompt,
  MockInterviewRecord,
  MockInterviewStats,
} from '../types/platform';

const CATEGORIES = ['all', 'Technical Fundamentals', 'DBMS', 'Operating Systems', 'Computer Networks', 'Programming', 'Behavioral'];

export const MockInterviewsPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [questions, setQuestions] = useState<InterviewQuestionPrompt[]>([]);
  const [history, setHistory] = useState<MockInterviewRecord[]>([]);
  const [stats, setStats] = useState<MockInterviewStats | null>(null);
  const [category, setCategory] = useState('all');
  const [activeQ, setActiveQ] = useState<InterviewQuestionPrompt | null>(null);
  const [role, setRole] = useState('Software Development Engineer (SDE-1)');
  const [answer, setAnswer] = useState('');
  const [latestResult, setLatestResult] = useState<MockInterviewRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qs, hist, st] = await Promise.all([
        interviewService.listQuestions(category),
        interviewService.getHistory(),
        interviewService.getStats(),
      ]);
      setQuestions(qs);
      setHistory(hist);
      setStats(st);
      if (!activeQ && qs.length > 0) setActiveQ(qs[0]);
    } catch {
      toastError('Failed to load mock interview data.');
    } finally {
      setLoading(false);
    }
  }, [category, activeQ, toastError]);

  useEffect(() => {
    loadData();
  }, [category]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQ || answer.trim().length < 15) {
      toastError('Write at least 15 characters for a rubric evaluation.');
      return;
    }
    setSubmitting(true);
    try {
      const evaluated = await interviewService.submitSession({
        role,
        category: activeQ.category,
        question_text: activeQ.question_text,
        student_answer: answer.trim(),
      });
      setLatestResult(evaluated);
      setAnswer('');
      toastSuccess(`Answer scored ${evaluated.overall_score}/10!`);
      loadData();
    } catch {
      toastError('Could not evaluate interview answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await interviewService.remove(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      if (latestResult?.id === id) setLatestResult(null);
      toastSuccess('Session deleted.');
    } catch {
      toastError('Failed to delete session.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
            <Video className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Mock Interview Simulator</h1>
        </div>
        <p className="text-sm text-slate-400">
          Practice technical and STAR behavioral questions with instant rubric scoring and structured feedback.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Sessions Completed</p><p className="text-2xl font-black text-slate-100">{stats?.total_sessions ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Avg Overall Score</p><p className="text-2xl font-black text-brand-400">{stats?.average_overall_score ?? 0}<span className="text-xs text-slate-500"> /10</span></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Strongest Category</p><p className="text-sm font-bold text-emerald-400 truncate mt-1">{stats?.best_category || 'Take first drill'}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Focus Category</p><p className="text-sm font-bold text-amber-400 truncate mt-1">{stats?.focus_category || 'None yet'}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Prompts Selector */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                  category === c ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-800 text-slate-400 hover:text-slate-100'
                }`}
              >
                {c === 'all' ? 'All' : c}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              questions.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setActiveQ(q);
                    setLatestResult(null);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    activeQ?.id === q.id ? 'bg-brand-500/10 border-brand-500/50' : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <Badge variant="outline">{q.category}</Badge>
                    <Badge variant={q.difficulty === 'Hard' ? 'danger' : q.difficulty === 'Easy' ? 'success' : 'warning'}>
                      {q.difficulty}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{q.question_text}</p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Active Practice & Rubric */}
        <div className="xl:col-span-7 space-y-4">
          {activeQ && (
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="brand">{activeQ.category}</Badge>
                  <div className="w-64">
                    <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Target role" />
                  </div>
                </div>
                <p className="text-base font-semibold text-slate-100 leading-relaxed">{activeQ.question_text}</p>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={6}
                    placeholder="Type your structured interview response here..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-4 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{answer.trim().split(/\s+/).filter(Boolean).length} words</span>
                    <Button type="submit" variant="primary" size="sm" isLoading={submitting} leftIcon={<Send className="w-4 h-4" />}>
                      Evaluate Answer
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {latestResult && (
            <Card className="border-brand-500/40 bg-brand-950/15">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Award className="w-4 h-4 text-brand-400" /> Evaluation Scorecard
                  </h3>
                  <span className="text-2xl font-black text-brand-400">{latestResult.overall_score}/10</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800"><span className="text-[10px] text-slate-400 block">Technical</span><span className="text-base font-bold text-slate-100">{latestResult.technical_accuracy_score}</span></div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800"><span className="text-[10px] text-slate-400 block">Clarity</span><span className="text-base font-bold text-slate-100">{latestResult.clarity_score}</span></div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800"><span className="text-[10px] text-slate-400 block">Completeness</span><span className="text-base font-bold text-slate-100">{latestResult.completeness_score}</span></div>
                </div>
                <p className="text-xs text-slate-300">{latestResult.feedback_json?.summary}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-1">
                    <div className="font-bold text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Strengths</div>
                    {(latestResult.feedback_json?.strengths || []).map((s, i) => <p key={i} className="text-slate-300">• {s}</p>)}
                  </div>
                  <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/25 space-y-1">
                    <div className="font-bold text-amber-400 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> Next Improvements</div>
                    {(latestResult.feedback_json?.improvements || []).map((s, i) => <p key={i} className="text-slate-300">• {s}</p>)}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* History */}
          {history.length > 0 && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recent Sessions</h3>
                {history.slice(0, 6).map((h) => (
                  <div
                    key={h.id}
                    onClick={() => setLatestResult(h)}
                    className="p-3 rounded-xl bg-slate-850 border border-slate-800 hover:border-slate-700 cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">{h.question_text}</p>
                      <p className="text-[11px] text-slate-400">{h.category} • {new Date(h.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={Number(h.overall_score) >= 7 ? 'success' : 'warning'}>{h.overall_score}/10</Badge>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(h.id);
                        }}
                        className="p-1 text-slate-500 hover:text-rose-400"
                        aria-label="Delete session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
