import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bot,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { ChatMarkdown } from '../components/study/ChatMarkdown';
import { useToast } from '../context/ToastContext';
import { interviewService } from '../services/platformService';
import {
  InterviewDeliveryMetrics,
  MockInterviewRecord,
  MockInterviewStats,
  QuestionReviewItem,
} from '../types/platform';
import {
  countFillerWords,
  useSpeechRecognition,
  useSpeechSynthesis,
  useWebcamRecorder,
} from '../hooks/useVoiceInterview';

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

const COMPANY_PRESETS = [
  { id: 'general', label: 'Standard Loop', hint: 'Balanced technical & communication round' },
  { id: 'google', label: 'Google Style', hint: 'Optimal complexity, edge cases & scalability' },
  { id: 'amazon', label: 'Amazon LP Style', hint: 'Technical depth + STAR Leadership Principles' },
  { id: 'microsoft', label: 'Microsoft Style', hint: 'Practical design, OOP & debugging mindset' },
  { id: 'tcs_infosys', label: 'TCS / Infosys', hint: 'Campus CS fundamentals, projects & HR fit' },
  { id: 'startup', label: 'Startup Full-Stack', hint: 'Pragmatic API/DB trade-offs & ownership' },
];

const formatSeconds = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
};

export const MockInterviewsPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  // Setup configuration
  const [role, setRole] = useState(ROLES[0]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(120);
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState(true);
  const [recordCameraOnStart, setRecordCameraOnStart] = useState(false);
  const [companyStyle, setCompanyStyle] = useState('general');
  const [useResume, setUseResume] = useState(true);
  const [activeResumeUsed, setActiveResumeUsed] = useState<string | null>(null);

  // Live session state
  const [sessionActive, setSessionActive] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [isComplete, setIsComplete] = useState(false);
  const [provider, setProvider] = useState<string>('');
  const [answer, setAnswer] = useState('');
  const [thinking, setThinking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [turnElapsedSec, setTurnElapsedSec] = useState(0);
  const [turnUsedVoice, setTurnUsedVoice] = useState(false);

  // Aggregated delivery metrics for the active session
  const [sessionStats, setSessionStats] = useState<{
    durationSec: number;
    words: number;
    fillerTotal: number;
    fillerBreakdown: Record<string, number>;
    voiceTurns: number;
    totalTurns: number;
  }>({
    durationSec: 0,
    words: 0,
    fillerTotal: 0,
    fillerBreakdown: {},
    voiceTurns: 0,
    totalTurns: 0,
  });

  // History & results
  const [history, setHistory] = useState<MockInterviewRecord[]>([]);
  const [stats, setStats] = useState<MockInterviewStats | null>(null);
  const [latestResult, setLatestResult] = useState<MockInterviewRecord | null>(null);
  const [expandedReviewIdx, setExpandedReviewIdx] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  // Voice & camera hooks
  const appendTranscript = useCallback((chunk: string) => {
    setTurnUsedVoice(true);
    setAnswer((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
  }, []);

  const speech = useSpeechRecognition(appendTranscript);
  const tts = useSpeechSynthesis();
  const webcam = useWebcamRecorder();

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

  // Per-question answer timer
  useEffect(() => {
    if (!sessionActive || isComplete || thinking) return;
    const id = window.setInterval(() => {
      setTurnElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [sessionActive, isComplete, thinking, questionNumber]);

  // Live metrics for the current draft answer
  const currentDraftStats = useMemo(() => {
    const combined = [answer, speech.interimText].filter(Boolean).join(' ').trim();
    const words = combined ? combined.split(/\s+/).length : 0;
    const wpm = turnElapsedSec >= 5 && words > 0 ? Math.round((words / turnElapsedSec) * 60) : 0;
    const fillers = countFillerWords(combined);
    return { words, wpm, fillers };
  }, [answer, speech.interimText, turnElapsedSec]);

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i].content;
    }
    return '';
  }, [messages]);

  const handleStart = async () => {
    setLatestResult(null);
    setMessages([]);
    setAnswer('');
    setQuestionNumber(1);
    setIsComplete(false);
    setTurnElapsedSec(0);
    setTurnUsedVoice(false);
    setActiveResumeUsed(null);
    setSessionStats({
      durationSec: 0,
      words: 0,
      fillerTotal: 0,
      fillerBreakdown: {},
      voiceTurns: 0,
      totalTurns: 0,
    });
    webcam.clearRecording();
    setSessionActive(true);
    setThinking(true);

    if (recordCameraOnStart) {
      await webcam.startCamera();
    }

    try {
      const res = await interviewService.liveTurn({
        role,
        category,
        difficulty,
        total_questions: totalQuestions,
        question_number: 1,
        messages: [],
        company_style: companyStyle,
        use_resume: useResume,
      });
      setMessages([{ role: 'assistant', content: res.reply }]);
      setProvider(res.provider);
      setActiveResumeUsed(res.resume_used || null);
      if (aiVoiceEnabled) {
        tts.speak(res.reply);
      }
    } catch {
      toastError('Could not start live interview.');
      setSessionActive(false);
      webcam.stopCamera();
    } finally {
      setThinking(false);
    }
  };

  const handleExit = () => {
    speech.stopRecording();
    tts.stop();
    webcam.stopCamera();
    setSessionActive(false);
    setMessages([]);
    setIsComplete(false);
    setAnswer('');
  };

  const handleSendAnswer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    speech.stopRecording();
    tts.stop();

    const clean = [answer, speech.interimText].filter(Boolean).join(' ').trim();
    if (!clean || thinking || isComplete) return;

    // Record delivery stats for this turn
    const turnWords = clean.split(/\s+/).length;
    const turnFillers = countFillerWords(clean);
    const turnDur = Math.max(1, turnElapsedSec);
    setSessionStats((prev) => {
      const mergedBreakdown = { ...prev.fillerBreakdown };
      for (const [k, v] of Object.entries(turnFillers.breakdown)) {
        mergedBreakdown[k] = (mergedBreakdown[k] || 0) + v;
      }
      return {
        durationSec: prev.durationSec + turnDur,
        words: prev.words + turnWords,
        fillerTotal: prev.fillerTotal + turnFillers.total,
        fillerBreakdown: mergedBreakdown,
        voiceTurns: prev.voiceTurns + (turnUsedVoice ? 1 : 0),
        totalTurns: prev.totalTurns + 1,
      };
    });

    const updatedMessages: ChatTurn[] = [...messages, { role: 'user', content: clean }];
    const nextQ = questionNumber + 1;
    setMessages(updatedMessages);
    setAnswer('');
    setTurnElapsedSec(0);
    setTurnUsedVoice(false);
    setActiveResumeUsed(null);
    setThinking(true);

    try {
      const res = await interviewService.liveTurn({
        role,
        category,
        difficulty,
        total_questions: totalQuestions,
        question_number: nextQ,
        messages: updatedMessages,
        company_style: companyStyle,
        use_resume: useResume,
      });
      setMessages([...updatedMessages, { role: 'assistant', content: res.reply }]);
      setQuestionNumber(res.question_number);
      setIsComplete(res.is_complete);
      setProvider(res.provider);
      if (res.resume_used) setActiveResumeUsed(res.resume_used);
      if (aiVoiceEnabled) {
        tts.speak(res.reply);
      }
    } catch {
      toastError('Interviewer reply failed. Try sending again.');
    } finally {
      setThinking(false);
    }
  };

  const handleFinishAndAnalyze = async () => {
    speech.stopRecording();
    tts.stop();
    webcam.stopCamera();

    const userAnswers = messages.filter((m) => m.role === 'user');
    if (userAnswers.length === 0) {
      toastError('Answer at least one question before generating an analysis.');
      return;
    }

    const avgWpm =
      sessionStats.durationSec > 0
        ? Math.round((sessionStats.words / sessionStats.durationSec) * 60)
        : 0;

    const deliveryPayload: InterviewDeliveryMetrics = {
      total_duration_sec: sessionStats.durationSec,
      avg_wpm: avgWpm,
      total_words: sessionStats.words,
      total_filler_words: sessionStats.fillerTotal,
      filler_breakdown: sessionStats.fillerBreakdown,
      voice_turns: sessionStats.voiceTurns,
      total_turns: userAnswers.length,
    };

    setAnalyzing(true);
    try {
      const evaluated = await interviewService.liveFinish({
        role,
        category,
        difficulty,
        messages,
        delivery_metrics: deliveryPayload,
        company_style: companyStyle,
        resume_filename: activeResumeUsed,
      });
      setLatestResult(evaluated);
      setExpandedReviewIdx(0);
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

  const paceLabel = (wpm: number) => {
    if (!wpm) return { text: 'Not measured', cls: 'text-slate-400' };
    if (wpm < 100) return { text: 'Slow — add flow', cls: 'text-amber-600' };
    if (wpm > 175) return { text: 'Fast — slow down slightly', cls: 'text-amber-600' };
    return { text: 'Ideal pace', cls: 'text-emerald-600' };
  };

  const progressPct = Math.min(100, Math.round((Math.min(questionNumber, totalQuestions) / totalQuestions) * 100));
  const remainingSec = Math.max(0, secondsPerQuestion - turnElapsedSec);
  const timerPct = Math.min(100, Math.round((turnElapsedSec / secondsPerQuestion) * 100));

  const savedDelivery =
    (latestResult?.feedback_json?.delivery_metrics ||
      latestResult?.evaluation_rubric?.delivery_metrics) as Partial<InterviewDeliveryMetrics> | undefined;
  const savedCommTips =
    latestResult?.feedback_json?.communication_tips ||
    latestResult?.evaluation_rubric?.communication_tips ||
    [];
  const savedReviews = (latestResult?.evaluation_rubric?.question_reviews || []) as QuestionReviewItem[];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <Video className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Live AI Interview Studio</h1>
          </div>
          <p className="text-sm text-slate-400">
            Speak or type your answers with optional webcam recording, live WPM &amp; filler-word tracking, and per-question AI coaching.
          </p>
        </div>

        {sessionActive && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleExit}
            >
              Exit
            </Button>
            {!isComplete && (
              <Button
                variant="success"
                size="sm"
                isLoading={analyzing}
                leftIcon={<Square className="w-3.5 h-3.5" />}
                onClick={handleFinishAndAnalyze}
              >
                End &amp; Analyze
              </Button>
            )}
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Sessions Completed</p><p className="text-2xl font-black text-slate-100">{stats?.total_sessions ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Avg Overall Score</p><p className="text-2xl font-black text-brand-400">{stats?.average_overall_score ?? 0}<span className="text-xs text-slate-500"> /10</span></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Strongest Track</p><p className="text-sm font-bold text-emerald-600 truncate mt-1">{stats?.best_category || 'Take first interview'}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Focus Track</p><p className="text-sm font-bold text-amber-600 truncate mt-1">{stats?.focus_category || 'None yet'}</p></CardContent></Card>
      </div>

      {/* Active Live Interview Studio */}
      {sessionActive ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Studio Panel: Camera / AI Avatar + Timer + Live Speaking Metrics */}
          <div className="lg:col-span-4 space-y-4">
            <Card className="overflow-hidden">
              <div className="relative aspect-video bg-slate-950 border-b border-slate-800 flex items-center justify-center overflow-hidden">
                {webcam.cameraActive ? (
                  <>
                    <video
                      ref={webcam.videoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      REC
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-4">
                    <div
                      className={`w-16 h-16 rounded-2xl bg-brand-400 text-white flex items-center justify-center shadow-md mb-2 ${
                        tts.isSpeaking ? 'ring-4 ring-brand-200 animate-pulse' : ''
                      }`}
                    >
                      <Bot className="w-8 h-8" />
                    </div>
                    <p className="text-xs font-bold text-slate-100">AI Technical Interviewer</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {tts.isSpeaking
                        ? 'Speaking question aloud...'
                        : speech.isRecording
                          ? 'Listening to your answer...'
                          : thinking
                            ? 'Evaluating your response...'
                            : 'Ready for your answer'}
                    </p>
                  </div>
                )}

                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => (webcam.cameraActive ? webcam.stopCamera() : webcam.startCamera())}
                    className="p-2 rounded-lg bg-white/95 border border-slate-800 text-slate-200 hover:text-brand-400 shadow-sm transition-colors"
                    title={webcam.cameraActive ? 'Turn off camera & save clip' : 'Enable camera & record locally'}
                    aria-label={webcam.cameraActive ? 'Turn off camera' : 'Enable camera'}
                  >
                    {webcam.cameraActive ? <CameraOff className="w-3.5 h-3.5 text-rose-500" /> : <Camera className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (aiVoiceEnabled) tts.stop();
                      setAiVoiceEnabled((v) => !v);
                    }}
                    className="p-2 rounded-lg bg-white/95 border border-slate-800 text-slate-200 hover:text-brand-400 shadow-sm transition-colors"
                    title={aiVoiceEnabled ? 'Mute AI interviewer voice' : 'Unmute AI interviewer voice'}
                    aria-label={aiVoiceEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
                  >
                    {aiVoiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-brand-400" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <CardContent className="p-4 space-y-3">
                {/* Answer Timer */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-brand-400" /> Answer Timer
                    </span>
                    <span className={`font-mono font-bold ${remainingSec <= 15 ? 'text-rose-500' : 'text-slate-100'}`}>
                      {formatSeconds(remainingSec)} left
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        remainingSec <= 15 ? 'bg-rose-500' : 'bg-brand-400'
                      }`}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                </div>

                {/* Live Speaking Analytics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Words</span>
                    <span className="text-sm font-black text-slate-100">{currentDraftStats.words}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Pace</span>
                    <span className="text-sm font-black text-brand-400">
                      {currentDraftStats.wpm > 0 ? `${currentDraftStats.wpm}` : '--'}
                      <span className="text-[9px] font-normal text-slate-400"> wpm</span>
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Fillers</span>
                    <span className={`text-sm font-black ${currentDraftStats.fillers.total > 3 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {currentDraftStats.fillers.total}
                    </span>
                  </div>
                </div>

                {/* Quick Audio Actions */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-[11px]"
                    disabled={!lastAssistantMessage}
                    leftIcon={<Volume2 className="w-3.5 h-3.5" />}
                    onClick={() => tts.speak(lastAssistantMessage)}
                  >
                    Replay Question
                  </Button>
                </div>

                {webcam.cameraError && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {webcam.cameraError}
                  </p>
                )}
                {speech.error && (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                    {speech.error}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Panel: Conversation Transcript + Mic Recording Input */}
          <div className="lg:col-span-8 flex flex-col h-[600px] rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm">
            {/* Room Header */}
            <div className="px-4 py-3 bg-white border-b border-slate-800 space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">{role}</span>
                  <Badge variant="brand">
                    {COMPANY_PRESETS.find((p) => p.id === companyStyle)?.label || 'Standard Loop'}
                  </Badge>
                  <Badge variant="outline">{difficulty}</Badge>
                  {activeResumeUsed && (
                    <Badge variant="default">
                      <FileText className="w-3 h-3 mr-1 inline" />
                      {activeResumeUsed}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {provider && (
                    <Badge variant="success">
                      {provider === 'groq' ? 'Groq AI' : provider === 'gemini' ? 'Gemini AI' : 'Local'}
                    </Badge>
                  )}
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

            {/* Answer Input / Mic Recording Controls */}
            {isComplete ? (
              <div className="p-4 bg-white border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <p className="text-xs font-medium text-slate-200">
                  All questions done! Generate your full scoring &amp; speaking delivery analysis.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={analyzing}
                  leftIcon={<Award className="w-4 h-4" />}
                  onClick={handleFinishAndAnalyze}
                >
                  Generate Analysis &amp; Score
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSendAnswer} className="p-3 bg-white border-t border-slate-800 space-y-2 shrink-0">
                {speech.error && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                    <span>{speech.error}</span>
                    <button
                      type="button"
                      onClick={speech.clearError}
                      className="text-rose-500 hover:text-rose-700 font-bold shrink-0"
                      aria-label="Dismiss voice error"
                    >
                      ×
                    </button>
                  </div>
                )}
                {speech.isRecording && (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                    <span className="font-bold text-rose-700 shrink-0 font-mono">
                      REC {formatSeconds(speech.recordingSeconds)}
                    </span>
                    <div className="flex-1 h-2 bg-rose-200/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-600 rounded-full transition-all duration-100"
                        style={{ width: `${Math.max(8, speech.audioLevel)}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-rose-600 font-medium hidden sm:inline shrink-0">
                      Recording uninterrupted
                    </span>
                  </div>
                )}
                {!speech.isRecording && speech.interimText && (
                  <p className="text-[11px] text-brand-400 italic px-1 truncate">
                    {speech.interimText}
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    disabled={thinking || speech.isTranscribing || !speech.supported}
                    onClick={() => (speech.isRecording ? speech.stopRecording() : speech.startRecording())}
                    className={`h-10 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all ${
                      speech.isRecording
                        ? 'bg-rose-600 text-white border-rose-600 animate-pulse shadow-sm'
                        : speech.isTranscribing
                          ? 'bg-brand-50 text-brand-400 border-brand-300'
                          : 'bg-white text-brand-400 border-brand-300 hover:bg-brand-50'
                    } disabled:opacity-60`}
                    title={
                      !speech.supported
                        ? 'Voice input is not supported in this browser'
                        : speech.isTranscribing
                          ? 'Transcribing your recorded audio...'
                          : speech.isRecording
                            ? 'Stop recording & transcribe'
                            : speech.mode === 'whisper'
                              ? 'Record voice answer (AI Whisper)'
                              : 'Record spoken answer'
                    }
                    aria-label={speech.isRecording ? 'Stop recording' : 'Start voice recording'}
                  >
                    {speech.isTranscribing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : speech.isRecording ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {speech.isTranscribing ? 'Transcribing...' : speech.isRecording ? 'Stop' : 'Speak'}
                    </span>
                  </button>

                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendAnswer();
                      }
                    }}
                    rows={2}
                    disabled={thinking || speech.isTranscribing}
                    placeholder={
                      speech.isTranscribing
                        ? 'Transcribing your voice with Groq Whisper AI...'
                        : speech.isRecording
                          ? speech.mode === 'whisper'
                            ? 'Recording audio... click Stop to transcribe automatically.'
                            : 'Speaking... your live transcript will appear here.'
                          : 'Click Speak to record your voice or type your answer (Enter to send)...'
                    }
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-400 resize-none"
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={thinking}
                    disabled={(!answer.trim() && !speech.interimText.trim()) || thinking || speech.isTranscribing}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Send
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* Setup Studio Panel */
        <Card className="border-t-4 border-t-brand-400">
          <CardContent className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-400" /> Configure Your Live Interview
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  The AI agent asks questions out loud, records your spoken/typed answers, tracks WPM &amp; filler words, and scores every answer.
                </p>
              </div>
              <Badge variant="brand">Voice + Video Ready</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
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

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Time / Question</label>
                <select
                  value={secondsPerQuestion}
                  onChange={(e) => setSecondsPerQuestion(Number(e.target.value))}
                  className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100"
                >
                  <option value={60}>60 seconds</option>
                  <option value={90}>90 seconds</option>
                  <option value={120}>2 minutes</option>
                  <option value={180}>3 minutes</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">Company-Style Round Preset</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {COMPANY_PRESETS.map((preset) => {
                  const selected = companyStyle === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCompanyStyle(preset.id)}
                      title={preset.hint}
                      className={`px-3 py-2 rounded-xl text-left border transition-colors ${
                        selected
                          ? 'bg-brand-400 text-white border-brand-400 shadow-sm'
                          : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-brand-300'
                      }`}
                    >
                      <span className="block text-[11px] font-bold truncate">{preset.label}</span>
                      <span className={`block text-[9.5px] truncate mt-0.5 ${selected ? 'text-white/85' : 'text-slate-400'}`}>
                        {preset.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
                  <input
                    type="checkbox"
                    checked={useResume}
                    onChange={(e) => setUseResume(e.target.checked)}
                    className="accent-brand-400 w-4 h-4 rounded"
                  />
                  <FileText className="w-3.5 h-3.5 text-brand-400" />
                  Personalize with My Resume
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
                  <input
                    type="checkbox"
                    checked={aiVoiceEnabled}
                    onChange={(e) => setAiVoiceEnabled(e.target.checked)}
                    className="accent-brand-400 w-4 h-4 rounded"
                  />
                  <Volume2 className="w-3.5 h-3.5 text-brand-400" />
                  AI Speaks Out Loud
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
                  <input
                    type="checkbox"
                    checked={recordCameraOnStart}
                    onChange={(e) => setRecordCameraOnStart(e.target.checked)}
                    className="accent-brand-400 w-4 h-4 rounded"
                  />
                  <Camera className="w-3.5 h-3.5 text-brand-400" />
                  Webcam &amp; Local Video Recording
                </label>
              </div>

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
                <div className="flex items-center gap-2 flex-wrap">
                  <Award className="w-5 h-5 text-brand-400" />
                  <h3 className="text-lg font-bold text-slate-100">Interview Analysis Scorecard</h3>
                  {verdictBadge(latestResult.feedback_json?.hire_verdict || latestResult.evaluation_rubric?.hire_verdict)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {latestResult.role} • {latestResult.category}
                  {latestResult.evaluation_rubric?.company_label ? ` • ${latestResult.evaluation_rubric.company_label}` : ''}
                  {latestResult.evaluation_rubric?.resume_used ? ` • Resume: ${latestResult.evaluation_rubric.resume_used}` : ''}
                </p>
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

            {/* Speaking Delivery Analytics */}
            {savedDelivery && (savedDelivery.total_duration_sec || savedDelivery.total_words) ? (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-brand-400" /> Speaking Delivery Analytics
                  </h4>
                  <span className={`text-[11px] font-semibold ${paceLabel(savedDelivery.avg_wpm || 0).cls}`}>
                    {paceLabel(savedDelivery.avg_wpm || 0).text}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Avg Pace</span>
                    <span className="text-base font-black text-slate-100">{savedDelivery.avg_wpm || 0} <span className="text-[10px] font-normal text-slate-400">WPM</span></span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Filler Words</span>
                    <span className="text-base font-black text-slate-100">{savedDelivery.total_filler_words || 0}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Speaking Time</span>
                    <span className="text-base font-black text-slate-100">{formatSeconds(savedDelivery.total_duration_sec || 0)}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Voice Answers</span>
                    <span className="text-base font-black text-slate-100">{savedDelivery.voice_turns || 0}/{savedDelivery.total_turns || 0}</span>
                  </div>
                </div>
                {savedDelivery.filler_breakdown && Object.keys(savedDelivery.filler_breakdown).length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400 font-medium">Detected fillers:</span>
                    {Object.entries(savedDelivery.filler_breakdown).map(([word, count]) => (
                      <Badge key={word} variant="warning">
                        &ldquo;{word}&rdquo; × {count}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {/* Recorded Session Video Playback */}
            {webcam.recordingVideoUrl && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-brand-400" /> Session Recording Playback (Local Only)
                  </h4>
                  <a
                    href={webcam.recordingVideoUrl}
                    download={`interview-${Date.now()}.webm`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-700 text-xs font-semibold text-brand-400 hover:bg-brand-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Video
                  </a>
                </div>
                <video src={webcam.recordingVideoUrl} controls className="w-full max-h-72 rounded-xl bg-black" />
              </div>
            )}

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

            {savedCommTips.length > 0 && (
              <div className="p-4 rounded-xl bg-brand-50/60 border border-brand-800 text-xs space-y-1.5">
                <div className="font-bold text-brand-400 flex items-center gap-1.5"><Mic className="w-3.5 h-3.5" /> Communication &amp; Delivery Coaching</div>
                {savedCommTips.map((tip, i) => (
                  <p key={i} className="text-slate-200">• {tip}</p>
                ))}
              </div>
            )}

            {savedReviews.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Question-by-Question Review &amp; Ideal Answers</h4>
                {savedReviews.map((qr, idx) => {
                  const isOpen = expandedReviewIdx === idx;
                  return (
                    <div key={idx} className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden text-xs">
                      <button
                        type="button"
                        onClick={() => setExpandedReviewIdx(isOpen ? null : idx)}
                        className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/60 transition-colors"
                      >
                        <span className="font-semibold text-slate-100 truncate">
                          Q{idx + 1}. {qr.question}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {qr.score !== undefined && (
                            <Badge variant={qr.score >= 7 ? 'success' : qr.score >= 5 ? 'warning' : 'danger'}>
                              {qr.score}/10
                            </Badge>
                          )}
                          {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                        </div>
                      </button>
                      {isOpen && (
                        <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-slate-800 bg-white">
                          {qr.your_summary && (
                            <p className="text-slate-300"><strong className="text-slate-100">Your answer:</strong> {qr.your_summary}</p>
                          )}
                          <p className="text-slate-200"><strong className="text-brand-400">Feedback:</strong> {qr.feedback}</p>
                          {qr.ideal_answer && (
                            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-slate-200">
                              <strong className="text-emerald-700 block mb-0.5">Ideal Top-Candidate Answer:</strong>
                              {qr.ideal_answer}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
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
                    setExpandedReviewIdx(0);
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
