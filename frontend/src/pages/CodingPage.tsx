import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  History,
  Lightbulb,
  Play,
  RotateCcw,
  Send,
  Terminal,
  XCircle,
  Search,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { codingService } from '../services/platformService';
import {
  CodeExecutionResult,
  CodingProblemDetail,
  CodingProblemSummary,
  CodingSubmissionRecord,
} from '../types/platform';

export const CodingPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [problems, setProblems] = useState<CodingProblemSummary[]>([]);
  const [selected, setSelected] = useState<CodingProblemDetail | null>(null);
  const [language, setLanguage] = useState<'python' | 'javascript' | 'java' | 'cpp'>('python');
  const [code, setCode] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [solvedFilter, setSolvedFilter] = useState<'all' | 'solved' | 'unsolved'>('all');
  const [allTopics, setAllTopics] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [showHints, setShowHints] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [submissions, setSubmissions] = useState<CodingSubmissionRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadProblems = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await codingService.listProblems({
        difficulty: difficulty !== 'all' ? difficulty : undefined,
        topic: topicFilter !== 'all' ? topicFilter : undefined,
        search: search.trim() || undefined,
      });
      if (topicFilter === 'all' && difficulty === 'all' && !search.trim()) {
        setAllTopics(Array.from(new Set(list.map((p) => p.topic))).sort());
      }
      const filteredList =
        solvedFilter === 'all'
          ? list
          : list.filter((p) => (solvedFilter === 'solved' ? p.solved : !p.solved));
      setProblems(filteredList);
      if (!selected && filteredList.length > 0) {
        const detail = await codingService.getProblem(filteredList[0].id);
        setSelected(detail);
        const restoredLang = (detail.saved_language as 'python' | 'javascript' | 'java' | 'cpp') || 'python';
        setLanguage(restoredLang);
        setCode(detail.saved_code ?? detail.starter_code[restoredLang] ?? detail.starter_code.python ?? '');
      }
    } catch {
      toastError('Failed to load coding problem catalog.');
    } finally {
      setLoadingList(false);
    }
  }, [difficulty, topicFilter, solvedFilter, search, selected, toastError]);

  useEffect(() => {
    loadProblems();
  }, [difficulty, topicFilter, solvedFilter, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectProblem = async (id: string) => {
    try {
      const detail = await codingService.getProblem(id);
      setSelected(detail);
      const restoredLang = (detail.saved_language as 'python' | 'javascript' | 'java' | 'cpp') || language;
      setLanguage(restoredLang);
      setCode(detail.saved_code ?? detail.starter_code[restoredLang] ?? detail.starter_code.python ?? '');
      setResult(null);
      setShowHints(false);
    } catch {
      toastError('Could not load problem details.');
    }
  };

  const handleSaveDraft = async () => {
    if (!selected) return;
    try {
      await codingService.saveDraft(selected.id, { language, source_code: code });
      toastSuccess('Code draft saved permanently to database!');
    } catch {
      toastError('Failed to save code draft.');
    }
  };

  const handleOpenHistory = async () => {
    if (!selected) return;
    setShowHistory(true);
    setLoadingHistory(true);
    try {
      const list = await codingService.listSubmissions(selected.id);
      setSubmissions(list);
    } catch {
      toastError('Could not load submission history.');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleResetCode = () => {
    if (!selected) return;
    setCode(selected.starter_code[language] || selected.starter_code.python || '');
    setResult(null);
    toastSuccess('Editor reset to starter template.');
  };

  const handleLanguageChange = (lang: 'python' | 'javascript' | 'java' | 'cpp') => {
    setLanguage(lang);
    if (selected) {
      setCode(selected.starter_code[lang] || '');
    }
    setResult(null);
  };

  const handleExecute = async (mode: 'run' | 'submit') => {
    if (!selected || !code.trim()) return;
    setRunning(true);
    try {
      const execResult = await codingService.runSolution(selected.id, {
        language,
        source_code: code,
        mode,
      });
      setResult(execResult);
      if (execResult.verdict === 'Accepted') {
        toastSuccess(`Accepted! ${execResult.passed_count}/${execResult.total_count} passed.`);
        if (mode === 'submit') {
          setProblems((prev) =>
            prev.map((p) => (p.id === selected.id ? { ...p, solved: true } : p))
          );
          setSelected({ ...selected, solved: true });
        }
      }
    } catch {
      toastError('Execution service failed.');
    } finally {
      setRunning(false);
    }
  };

  const diffBadge = (d: string) => {
    if (d === 'Easy') return <Badge variant="success">Easy</Badge>;
    if (d === 'Hard') return <Badge variant="danger">Hard</Badge>;
    return <Badge variant="warning">Medium</Badge>;
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Code2 className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">DSA Coding Practice Sandbox</h1>
          </div>
          <p className="text-sm text-slate-400">
            Solve curated placement problems with AST-guarded Python 3.12 live test execution.
          </p>
        </div>

        <Badge variant="brand">
          {problems.filter((p) => p.solved).length} / {problems.length} Solved
        </Badge>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Problem List Sidebar */}
        <div className="xl:col-span-4 space-y-3">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search problems or tags..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {['all', 'Easy', 'Medium', 'Hard'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                      difficulty === d ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-800 text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {d === 'all' ? 'All' : d}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-slate-100"
                >
                  <option value="all">All Topics</option>
                  {allTopics.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select
                  value={solvedFilter}
                  onChange={(e) => setSolvedFilter(e.target.value as any)}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-[11px] text-slate-100"
                >
                  <option value="all">All Status</option>
                  <option value="solved">Solved</option>
                  <option value="unsolved">Unsolved</option>
                </select>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {loadingList ? (
              <Skeleton className="h-24 w-full rounded-2xl" />
            ) : (
              problems.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProblem(p.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                    selected?.id === p.id
                      ? 'bg-brand-500/10 border-brand-500/50'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                      {p.solved && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      {p.title}
                    </span>
                    {diffBadge(p.difficulty)}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{p.topic}</span>
                    <span>{p.acceptance_rate}% acc</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Active Problem + Code Editor */}
        <div className="xl:col-span-8 space-y-4">
          {!selected ? (
            <Card>
              <CardContent className="p-10 text-center text-slate-400 text-sm">
                Select a problem from the catalog to begin coding.
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-100">{selected.title}</h2>
                      {diffBadge(selected.difficulty)}
                      {selected.solved && <Badge variant="success">Solved</Badge>}
                    </div>
                    <Button variant="ghost" size="sm" leftIcon={<Lightbulb className="w-3.5 h-3.5" />} onClick={() => setShowHints((v) => !v)}>
                      {showHints ? 'Hide Hints' : 'Hints'}
                    </Button>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed">{selected.description}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selected.examples.map((ex, i) => (
                      <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono space-y-1">
                        <span className="text-slate-400 font-sans font-semibold">Example {i + 1}</span>
                        <div className="text-slate-200">Input: {ex.input_display}</div>
                        <div className="text-emerald-400">Output: {ex.expected_output}</div>
                      </div>
                    ))}
                  </div>

                  {showHints && (
                    <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-xs text-amber-200 space-y-1">
                      <div className="font-bold text-amber-300">Hints & Optimal Target</div>
                      {selected.hints.map((h, idx) => (
                        <p key={idx}>• {h}</p>
                      ))}
                      <p className="text-slate-300 pt-1">
                        Target: Time <span className="font-mono">{selected.optimal_complexity.time}</span>, Space{' '}
                        <span className="font-mono">{selected.optimal_complexity.space}</span>
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Editor Panel */}
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-brand-400" />
                      <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value as any)}
                        className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-100"
                      >
                        <option value="python">Python 3.12 (Live Runner)</option>
                        <option value="javascript">JavaScript</option>
                        <option value="java">Java</option>
                        <option value="cpp">C++</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="ghost" size="sm" leftIcon={<History className="w-3.5 h-3.5" />} onClick={handleOpenHistory}>
                        History
                      </Button>
                      <Button variant="ghost" size="sm" leftIcon={<RotateCcw className="w-3.5 h-3.5" />} onClick={handleResetCode}>
                        Reset
                      </Button>
                      <Button variant="ghost" size="sm" onClick={handleSaveDraft}>
                        Save Draft
                      </Button>
                      <Button variant="outline" size="sm" isLoading={running} leftIcon={<Play className="w-3.5 h-3.5" />} onClick={() => handleExecute('run')}>
                        Run Samples
                      </Button>
                      <Button variant="success" size="sm" isLoading={running} leftIcon={<Send className="w-3.5 h-3.5" />} onClick={() => handleExecute('submit')}>
                        Submit
                      </Button>
                    </div>
                  </div>

                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={12}
                    spellCheck={false}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-4 font-mono text-xs text-emerald-300 leading-relaxed focus:outline-none focus:border-brand-500"
                  />

                  {result && (
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={result.verdict === 'Accepted' ? 'success' : result.verdict === 'Reviewed' ? 'brand' : 'danger'}>
                            {result.verdict}
                          </Badge>
                          <span className="text-xs text-slate-400">
                            {result.passed_count}/{result.total_count} passed • {result.runtime_ms} ms
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300">{result.feedback}</p>
                      {result.stdout && (
                        <div className="p-2 rounded bg-slate-900 text-[11px] font-mono text-slate-300">
                          stdout: {result.stdout}
                        </div>
                      )}
                      {result.test_results.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {result.test_results.map((tc) => (
                            <div
                              key={tc.case_index}
                              className={`p-2.5 rounded-lg border text-[11px] font-mono ${
                                tc.passed
                                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                                  : 'bg-rose-950/20 border-rose-500/30 text-rose-300'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span>Case #{tc.case_index} {tc.is_hidden ? '(Hidden)' : ''}</span>
                                {tc.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              </div>
                              <div>Expected: {tc.expected}</div>
                              <div>Actual: {tc.actual}</div>
                              {tc.error && <div className="text-rose-400 mt-0.5">{tc.error}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Submission History Modal */}
      <Modal
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        size="lg"
        title={`Submission History${selected ? ` — ${selected.title}` : ''}`}
        description="Restore code from any past run or submission stored in the database."
        footer={
          <div className="flex justify-end w-full">
            <Button variant="outline" size="sm" onClick={() => setShowHistory(false)}>
              Close
            </Button>
          </div>
        }
      >
        {loadingHistory ? (
          <Skeleton className="h-32 w-full rounded-xl" />
        ) : submissions.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">
            No saved submissions yet for this problem. Run or submit your code to record history.
          </p>
        ) : (
          <div className="space-y-2.5">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={sub.verdict === 'Accepted' ? 'success' : sub.verdict === 'Reviewed' ? 'brand' : 'danger'}>
                      {sub.verdict}
                    </Badge>
                    <Badge variant="outline" className="capitalize">{sub.language}</Badge>
                    <Badge variant="default" className="capitalize">{sub.mode}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {sub.passed_count}/{sub.total_count} passed • {sub.runtime_ms} ms •{' '}
                    {new Date(sub.created_at).toLocaleString()}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const lang = (sub.language as 'python' | 'javascript' | 'java' | 'cpp') || 'python';
                    setLanguage(lang);
                    setCode(sub.source_code);
                    setShowHistory(false);
                    toastSuccess('Loaded code from submission history.');
                  }}
                >
                  Load Code
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
