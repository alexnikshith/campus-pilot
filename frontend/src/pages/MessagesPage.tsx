import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  Copy,
  MessageSquare,
  Pencil,
  Search,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Modal, Skeleton } from '../components/ui';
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
  const { success: toastSuccess, error: toastError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDemo = Boolean(user?.email?.toLowerCase().endsWith('@campuspilot.demo'));

  const [conversations, setConversations] = useState<DMConversationRecord[]>([]);
  const [contacts, setContacts] = useState<DMContactRecord[]>([]);
  const [convSearch, setConvSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberDropdownOpen, setMemberDropdownOpen] = useState(false);
  const [activePartnerId, setActivePartnerId] = useState<number | null>(() => {
    const p = Number(searchParams.get('partner'));
    return Number.isFinite(p) && p > 0 ? p : null;
  });
  const [contextLabel, setContextLabel] = useState<string>(searchParams.get('context') || '');
  const [messages, setMessages] = useState<DMMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Edit / Delete states
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState(false);
  const [deletingChat, setDeletingChat] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const memberPickerRef = useRef<HTMLDivElement>(null);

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
      setEditingMsgId(null);
      loadThread(activePartnerId);
    }
  }, [activePartnerId, loadThread]);

  // 8-second live auto-polling while tab visible
  useEffect(() => {
    if (isDemo) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadSidebar();
      if (activePartnerId && editingMsgId === null) loadThread(activePartnerId);
    }, 8000);
    return () => window.clearInterval(id);
  }, [isDemo, activePartnerId, editingMsgId, loadSidebar, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Close member search dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (memberPickerRef.current && !memberPickerRef.current.contains(e.target as Node)) {
        setMemberDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Pressing Esc closes modal/edit/dropdown first, or exits the active chat back to the Messages lobby
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (memberDropdownOpen) {
        e.preventDefault();
        setMemberDropdownOpen(false);
        return;
      }
      if (confirmDeleteChat) {
        e.preventDefault();
        setConfirmDeleteChat(false);
        return;
      }
      if (editingMsgId !== null) {
        e.preventDefault();
        setEditingMsgId(null);
        setEditingText('');
        return;
      }
      if (activePartnerId !== null) {
        e.preventDefault();
        setActivePartnerId(null);
        setMessages([]);
        setContextLabel('');
        setSearchParams({}, { replace: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [memberDropdownOpen, confirmDeleteChat, editingMsgId, activePartnerId, setSearchParams]);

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

  const handleSaveEdit = async (messageId: number) => {
    const clean = editingText.trim();
    if (!clean) return;
    setSavingEdit(true);
    try {
      const updated = await messagesService.editMessage(messageId, clean);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setEditingMsgId(null);
      setEditingText('');
      toastSuccess('Message updated.');
      loadSidebar();
    } catch (err: any) {
      toastError(err?.message || 'Could not edit message.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMessage = async (messageId: number) => {
    try {
      await messagesService.deleteMessage(messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      toastSuccess('Message deleted.');
      loadSidebar();
    } catch (err: any) {
      toastError(err?.message || 'Could not delete message.');
    }
  };

  const handleDeleteChat = async () => {
    if (!activePartnerId) return;
    setDeletingChat(true);
    try {
      await messagesService.deleteThread(activePartnerId);
      setMessages([]);
      setConversations((prev) => prev.filter((c) => c.partner_id !== activePartnerId));
      setConfirmDeleteChat(false);
      toastSuccess('Chat deleted.');
      loadSidebar();
    } catch (err: any) {
      toastError(err?.message || 'Could not delete chat.');
    } finally {
      setDeletingChat(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toastSuccess('Copied message.');
    } catch {
      toastError('Could not copy message.');
    }
  };

  const activePartner =
    contacts.find((c) => c.id === activePartnerId) ||
    conversations
      .map((c) => ({ id: c.partner_id, full_name: c.partner_name, role: c.partner_role, campus_name: '' }))
      .find((c) => c.id === activePartnerId);

  const filteredContacts = contacts.filter((c) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.role.replace('_', ' ').toLowerCase().includes(q) ||
      (c.campus_name || '').toLowerCase().includes(q)
    );
  });

  const filteredConversations = conversations.filter((conv) => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      conv.partner_name.toLowerCase().includes(q) ||
      conv.last_message.toLowerCase().includes(q)
    );
  });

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
          Private chat with edit, copy, delete message, delete chat, read receipts, and live 8s updates.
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[600px]">
          {/* Conversations & Contacts */}
          <Card className="lg:col-span-4 flex flex-col overflow-hidden">
            <CardContent className="p-4 flex flex-col h-full gap-3 overflow-hidden">
              <div className="shrink-0 relative" ref={memberPickerRef}>
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Start New Chat
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={memberSearch}
                    onFocus={() => setMemberDropdownOpen(true)}
                    onChange={(e) => {
                      setMemberSearch(e.target.value);
                      setMemberDropdownOpen(true);
                    }}
                    placeholder="Search campus member by name..."
                    aria-label="Search campus member"
                    className="w-full rounded-xl bg-white border border-slate-700 pl-8 pr-8 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/15"
                  />
                  {memberSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setMemberSearch('');
                        setMemberDropdownOpen(true);
                      }}
                      aria-label="Clear member search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {memberDropdownOpen && (
                  <div className="absolute left-0 right-0 mt-1.5 max-h-56 overflow-y-auto sidebar-scroll rounded-xl bg-white border border-slate-800 shadow-lg z-30 divide-y divide-slate-800/70">
                    {filteredContacts.length === 0 ? (
                      <p className="px-3 py-3 text-xs text-slate-400 text-center">
                        No matching campus members.
                      </p>
                    ) : (
                      filteredContacts.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            selectPartner(c.id);
                            setMemberSearch('');
                            setMemberDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                            activePartnerId === c.id
                              ? 'bg-brand-50 text-brand-400'
                              : 'hover:bg-slate-950 text-slate-100'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{c.full_name}</p>
                            {c.campus_name && (
                              <p className="text-[10px] text-slate-400 truncate">{c.campus_name}</p>
                            )}
                          </div>
                          <span className="text-[10px] font-medium capitalize text-slate-400 bg-slate-950 border border-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                            {c.role.replace('_', ' ')}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={convSearch}
                  onChange={(e) => setConvSearch(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                />
              </div>

              <div className="flex-1 overflow-y-auto sidebar-scroll space-y-1.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Recent Threads ({filteredConversations.length})
                </p>
                {loading ? (
                  <Skeleton className="h-16 rounded-xl" />
                ) : filteredConversations.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No conversations found.</p>
                ) : (
                  filteredConversations.map((conv) => (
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
                <p className="text-xs mt-1">Or search any campus member above to start chatting.</p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 bg-white border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-100 truncate">{activePartner?.full_name || 'Campus Member'}</p>
                      <p className="text-[10.5px] text-slate-400 capitalize">{activePartner?.role?.replace('_', ' ') || 'student'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {contextLabel && <Badge variant="brand">{contextLabel}</Badge>}
                    {messages.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        onClick={() => setConfirmDeleteChat(true)}
                      >
                        Delete Chat
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto sidebar-scroll p-4 space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">Say hi to start this conversation!</p>
                  ) : (
                    messages.map((m) => {
                      const isEditing = editingMsgId === m.id;
                      const canDelete = m.is_mine || user?.role === 'admin';
                      return (
                        <div key={m.id} className={`group flex flex-col ${m.is_mine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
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

                            {isEditing ? (
                              <div className="space-y-1.5 min-w-[200px]">
                                <input
                                  value={editingText}
                                  onChange={(e) => setEditingText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveEdit(m.id);
                                    if (e.key === 'Escape') {
                                      setEditingMsgId(null);
                                      setEditingText('');
                                    }
                                  }}
                                  autoFocus
                                  className="w-full rounded-lg bg-white text-slate-100 px-2.5 py-1 text-xs focus:outline-none"
                                />
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsgId(null);
                                      setEditingText('');
                                    }}
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/20 hover:bg-white/30 text-white inline-flex items-center gap-0.5"
                                  >
                                    <X className="w-3 h-3" /> Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingEdit || !editingText.trim()}
                                    onClick={() => handleSaveEdit(m.id)}
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white text-brand-400 hover:bg-brand-50 inline-flex items-center gap-0.5 disabled:opacity-50"
                                  >
                                    <Check className="w-3 h-3" /> Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="whitespace-pre-wrap">{m.body}</p>
                            )}

                            <div className={`flex items-center gap-1 text-[9.5px] mt-1 ${m.is_mine ? 'justify-end text-white/75' : 'text-slate-400'}`}>
                              <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              {m.is_mine && (
                                m.is_read ? (
                                  <CheckCheck className="w-3 h-3 text-emerald-200" aria-label="Seen" />
                                ) : (
                                  <Check className="w-3 h-3 text-white/70" aria-label="Sent" />
                                )
                              )}
                            </div>
                          </div>

                          {/* Message Action Bar (Copy / Edit / Delete) */}
                          {!isEditing && (
                            <div className="flex items-center gap-1 mt-1 opacity-70 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => handleCopy(m.body)}
                                className="p-1 rounded text-slate-400 hover:text-brand-400 hover:bg-white"
                                title="Copy message"
                                aria-label="Copy message"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              {m.is_mine && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsgId(m.id);
                                    setEditingText(m.body);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-brand-400 hover:bg-white"
                                  title="Edit message"
                                  aria-label="Edit message"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(m.id)}
                                  className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                                  title="Delete message"
                                  aria-label="Delete message"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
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

      {/* Confirm Delete Entire Chat Modal */}
      {confirmDeleteChat && (
        <Modal
          isOpen={true}
          onClose={() => setConfirmDeleteChat(false)}
          title="Delete Entire Chat"
          description="This removes all messages in this conversation permanently."
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setConfirmDeleteChat(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" isLoading={deletingChat} onClick={handleDeleteChat}>
                Delete Chat
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-300 leading-relaxed">
            Permanently delete your entire conversation with <strong className="text-slate-100">{activePartner?.full_name || 'this user'}</strong>? This cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  );
};
