import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare, Send, User } from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  DMContactRecord,
  DMConversationRecord,
  DMMessageRecord,
  messagesService,
} from '../services/platformService';

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const { error: toastError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDemo = Boolean(user?.email?.toLowerCase().endsWith('@campuspilot.demo'));

  const [conversations, setConversations] = useState<DMConversationRecord[]>([]);
  const [contacts, setContacts] = useState<DMContactRecord[]>([]);
  const [activePartnerId, setActivePartnerId] = useState<number | null>(() => {
    const p = Number(searchParams.get('partner'));
    return Number.isFinite(p) && p > 0 ? p : null;
  });
  const [contextLabel, setContextLabel] = useState<string>(searchParams.get('context') || '');
  const [messages, setMessages] = useState<DMMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const loadSidebar = useCallback(async () => {
    try {
      const [convs, conts] = await Promise.all([
        messagesService.listConversations(),
        messagesService.listContacts(),
      ]);
      setConversations(convs);
      setContacts(conts);
    } catch {
      // ignore silent poll errors
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (partnerId: number) => {
    try {
      const rows = await messagesService.getThread(partnerId);
      setMessages(rows);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSidebar();
  }, [loadSidebar]);

  useEffect(() => {
    if (activePartnerId) {
      loadThread(activePartnerId);
    }
  }, [activePartnerId, loadThread]);

  // 8-second live auto-polling while tab visible
  useEffect(() => {
    if (isDemo) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadSidebar();
      if (activePartnerId) loadThread(activePartnerId);
    }, 8000);
    return () => window.clearInterval(id);
  }, [isDemo, activePartnerId, loadSidebar, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectPartner = (partnerId: number) => {
    setActivePartnerId(partnerId);
    setSearchParams({ partner: String(partnerId) });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnerId || !draft.trim()) return;
    setSending(true);
    try {
      const msg = await messagesService.send({
        recipient_id: activePartnerId,
        body: draft.trim(),
        subject_context: contextLabel || undefined,
      });
      setMessages((prev) => [...prev, msg]);
      setDraft('');
      setContextLabel('');
      loadSidebar();
    } catch (err: any) {
      toastError(err?.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const activePartner =
    contacts.find((c) => c.id === activePartnerId) ||
    conversations
      .map((c) => ({ id: c.partner_id, full_name: c.partner_name, role: c.partner_role, campus_name: '' }))
      .find((c) => c.id === activePartnerId);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
            <MessageSquare className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Direct Campus Messages</h1>
        </div>
        <p className="text-sm text-slate-400">
          Message marketplace sellers, hackathon team leads, and peers directly — auto-updates every 8 seconds.
        </p>
      </div>

      {isDemo ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-brand-400 mx-auto" />
            <h2 className="text-base font-bold text-slate-100">Private Messaging Disabled in Demo Mode</h2>
            <p className="text-xs text-slate-400">Sign in with a real campus account to send private peer-to-peer messages.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[580px]">
          {/* Conversations & Contacts */}
          <Card className="lg:col-span-4 flex flex-col overflow-hidden">
            <CardContent className="p-4 flex flex-col h-full gap-3 overflow-hidden">
              <div className="shrink-0">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Start New Chat
                </label>
                <select
                  value={activePartnerId ?? ''}
                  onChange={(e) => e.target.value && selectPartner(Number(e.target.value))}
                  className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100"
                >
                  <option value="">Choose a campus member...</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 overflow-y-auto sidebar-scroll space-y-1.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Recent Threads ({conversations.length})
                </p>
                {loading ? (
                  <Skeleton className="h-16 rounded-xl" />
                ) : conversations.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No conversations yet. Select a contact above!</p>
                ) : (
                  conversations.map((conv) => (
                    <button
                      key={conv.partner_id}
                      type="button"
                      onClick={() => selectPartner(conv.partner_id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        activePartnerId === conv.partner_id
                          ? 'bg-brand-50 border-brand-400'
                          : 'bg-slate-950 border-slate-800 hover:border-brand-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-100 truncate">{conv.partner_name}</span>
                        {conv.unread_count > 0 && <Badge variant="danger">{conv.unread_count}</Badge>}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{conv.last_message}</p>
                    </button>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Active Thread */}
          <Card className="lg:col-span-8 flex flex-col overflow-hidden bg-slate-950">
            {!activePartnerId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm font-semibold text-slate-200">Select a conversation</p>
                <p className="text-xs mt-1">Or pick any campus member from the dropdown to start chatting.</p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 bg-white border-b border-slate-800 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center font-bold text-xs">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-100">{activePartner?.full_name || 'Campus Member'}</p>
                      <p className="text-[10.5px] text-slate-400 capitalize">{activePartner?.role?.replace('_', ' ') || 'student'}</p>
                    </div>
                  </div>
                  {contextLabel && <Badge variant="brand">{contextLabel}</Badge>}
                </div>

                <div className="flex-1 overflow-y-auto sidebar-scroll p-4 space-y-2.5">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">Say hi to start this conversation!</p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className={`flex ${m.is_mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            m.is_mine
                              ? 'bg-brand-400 text-white rounded-tr-sm'
                              : 'bg-white border border-slate-800 text-slate-100 rounded-tl-sm shadow-xs'
                          }`}
                        >
                          {m.subject_context && (
                            <span className={`block text-[10px] font-bold mb-0.5 ${m.is_mine ? 'text-white/80' : 'text-brand-400'}`}>
                              Re: {m.subject_context}
                            </span>
                          )}
                          <p className="whitespace-pre-wrap">{m.body}</p>
                          <span className={`block text-[9.5px] mt-1 ${m.is_mine ? 'text-white/70 text-right' : 'text-slate-400'}`}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={endRef} />
                </div>

                <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-800 flex items-center gap-2 shrink-0">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                  />
                  <Button type="submit" variant="primary" size="sm" isLoading={sending} disabled={!draft.trim()} leftIcon={<Send className="w-3.5 h-3.5" />}>
                    Send
                  </Button>
                </form>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
