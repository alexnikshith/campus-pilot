import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Check, Copy, Loader2, Send, Sparkles, Trash2, User } from 'lucide-react';
import { Badge, Button } from '../ui';
import { ChatMarkdown } from './ChatMarkdown';
import { useToast } from '../../context/ToastContext';
import { studyAssistantService } from '../../services/platformService';
import { StudyChatMessage, StudyChatStatus } from '../../types/platform';

interface StudyChatPanelProps {
  noteId?: number | null;
  noteTitle?: string;
  noteSubject?: string;
}

const NOTE_PROMPTS = [
  'Explain this topic in simple terms',
  'Give me 5 likely exam questions with answers',
  'Summarize key definitions and takeaways',
  'Quiz me with 3 short questions',
];

const GENERAL_PROMPTS = [
  'Explain Big-O notation with simple examples',
  'Difference between process and thread in OS',
  'Top 5 DBMS normalization interview questions',
  'How should I prepare for SDE placements in 30 days?',
];

export const StudyChatPanel: React.FC<StudyChatPanelProps> = ({
  noteId = null,
  noteTitle,
  noteSubject,
}) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [status, setStatus] = useState<StudyChatStatus | null>(null);
  const [messages, setMessages] = useState<StudyChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const handleCopyMessage = async (msg: StudyChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const loadChat = useCallback(async () => {
    setLoading(true);
    try {
      const [st, hist] = await Promise.all([
        studyAssistantService.getChatStatus().catch(() => null),
        studyAssistantService.getChatHistory(noteId).catch(() => []),
      ]);
      if (st) setStatus(st);
      setMessages(hist);
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (text?: string) => {
    const clean = (text ?? input).trim();
    if (!clean || sending) return;
    setInput('');
    setSending(true);
    try {
      const res = await studyAssistantService.sendChatMessage(clean, noteId);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      if (res.provider !== status?.active_provider) {
        setStatus((prev) =>
          prev ? { ...prev, active_provider: res.provider, live_ai_enabled: res.provider !== 'local' } : prev
        );
      }
    } catch (err: any) {
      toastError(err?.message || 'Could not send message. Please try again.');
      setInput(clean);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await studyAssistantService.clearChatHistory(noteId);
      setMessages([]);
      toastSuccess('Chat history cleared.');
    } catch {
      toastError('Could not clear chat history.');
    }
  };

  const providerBadge = () => {
    const p = status?.active_provider;
    if (p === 'gemini') return <Badge variant="success">Gemini AI Live</Badge>;
    if (p === 'groq') return <Badge variant="success">Groq AI Live</Badge>;
    return <Badge variant="warning">Local Mode</Badge>;
  };

  const prompts = noteId ? NOTE_PROMPTS : GENERAL_PROMPTS;

  return (
    <div className="flex flex-col h-[600px] rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm">
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-white border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-brand-400 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-100 truncate">
              {noteId ? `AI Tutor — ${noteTitle || 'Lecture Note'}` : 'PlacementPilot Live AI Tutor'}
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              {noteId
                ? `Grounded in ${noteSubject || 'your note'} • Saved permanently`
                : 'Ask any CS, exam, or placement prep question • Saved permanently'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {providerBadge()}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-50 transition-colors"
              title="Clear chat history"
              aria-label="Clear chat history"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto sidebar-scroll p-4 space-y-3">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-brand-400" />
            Loading conversation...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-50 border border-brand-800 flex items-center justify-center text-brand-400">
              <Bot className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-slate-100">
                {noteId ? 'Ask anything about this lecture note' : 'Start chatting with your AI study tutor'}
              </p>
              <p className="text-xs text-slate-400">
                Your conversation is saved automatically so you can resume anytime.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-lg">
              {prompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSend(p)}
                  className="px-3 py-1.5 rounded-full bg-white border border-slate-800 hover:border-brand-300 hover:bg-brand-50 text-[11px] font-medium text-slate-200 hover:text-brand-400 transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-800 text-brand-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                )}
                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    isUser
                      ? 'max-w-[80%] bg-brand-400 text-white rounded-tr-sm whitespace-pre-wrap'
                      : 'max-w-[90%] bg-white border border-slate-800 text-slate-100 rounded-tl-sm shadow-sm'
                  }`}
                >
                  {isUser ? msg.content : <ChatMarkdown content={msg.content} />}
                  {!isUser && (
                    <div className="mt-2 pt-1.5 border-t border-slate-800/70 text-[10px] text-slate-400 flex items-center justify-between gap-3">
                      <span className="capitalize font-medium text-brand-400/80">
                        via {msg.provider === 'groq' ? 'Groq AI' : msg.provider === 'gemini' ? 'Gemini AI' : msg.provider}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="inline-flex items-center gap-1 text-slate-400 hover:text-brand-400 transition-colors"
                          title="Copy reply"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span className="text-emerald-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  )}
                </div>
                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-white border border-slate-800 text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-800 text-brand-400 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-800 px-3.5 py-2.5 text-xs text-slate-400 flex items-center gap-2 shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-400" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts Strip (when conversation active) */}
      {messages.length > 0 && (
        <div className="px-3 py-1.5 bg-white border-t border-slate-800/60 flex gap-1.5 overflow-x-auto sidebar-scroll shrink-0">
          {prompts.slice(0, 3).map((p) => (
            <button
              key={p}
              type="button"
              disabled={sending}
              onClick={() => handleSend(p)}
              className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 hover:border-brand-300 hover:text-brand-400 text-[10px] font-medium text-slate-300 whitespace-nowrap transition-colors shrink-0"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 p-3 bg-white border-t border-slate-800 shrink-0"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder={
            noteId ? 'Ask a follow-up question about this note...' : 'Ask anything about DSA, OS, DBMS, or placements...'
          }
          className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-400"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={sending}
          disabled={!input.trim() || sending}
          leftIcon={<Send className="w-3.5 h-3.5" />}
        >
          Send
        </Button>
      </form>
    </div>
  );
};
