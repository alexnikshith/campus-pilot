import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge, Button, Input, Modal, Skeleton } from '../ui';
import { useToast } from '../../context/ToastContext';
import { communityService } from '../../services/platformService';
import { ClubDetailRecord } from '../../types/platform';

interface ClubWorkspaceModalProps {
  clubId: number | null;
  onClose: () => void;
  onChanged: () => void;
}

export const ClubWorkspaceModal: React.FC<ClubWorkspaceModalProps> = ({
  clubId,
  onClose,
  onChanged,
}) => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [tab, setTab] = useState<'chat' | 'events' | 'members'>('chat');
  const [detail, setDetail] = useState<ClubDetailRecord | null>(null);
  const [loading, setLoading] = useState(true);

  // Chat state
  const [msgText, setMsgText] = useState('');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Event form state
  const [showEventForm, setShowEventForm] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evLoc, setEvLoc] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [savingEv, setSavingEv] = useState(false);

  const loadDetail = useCallback(async (opts?: { silent?: boolean }) => {
    if (!clubId) return;
    if (!opts?.silent) setLoading(true);
    try {
      const data = await communityService.getClubDetail(clubId);
      setDetail(data);
    } catch (err: any) {
      if (!opts?.silent) {
        toastError(err?.message || 'Could not load club workspace.');
        onClose();
      }
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [clubId, onClose, toastError]);

  useEffect(() => {
    if (!clubId) return;
    setTab('chat');
    setShowEventForm(false);
    loadDetail();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDetail({ silent: true });
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [clubId, loadDetail]);

  if (!clubId) return null;

  const canManage = Boolean(detail?.club.is_lead);
  const canChat = Boolean(detail?.club.is_member || detail?.club.is_lead);

  const handleJoinToggle = async () => {
    if (!detail) return;
    try {
      const res = await communityService.toggleClub(detail.club.id);
      toastSuccess(res.is_member ? 'Joined club!' : 'Left club.');
      await loadDetail();
      onChanged();
    } catch (err: any) {
      toastError(err?.message || 'Could not update membership.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !msgText.trim()) return;
    setSendingMsg(true);
    try {
      const created = await communityService.postClubMessage(
        detail.club.id,
        msgText.trim(),
        isAnnouncement && canManage
      );
      setDetail((prev) =>
        prev ? { ...prev, messages: [...prev.messages, created] } : prev
      );
      setMsgText('');
      setIsAnnouncement(false);
    } catch (err: any) {
      toastError(err?.message || 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDeleteMessage = async (msgId: number) => {
    try {
      await communityService.deleteClubMessage(msgId);
      setDetail((prev) =>
        prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== msgId) } : prev
      );
      toastSuccess('Message deleted.');
    } catch (err: any) {
      toastError(err?.message || 'Could not delete message.');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !evTitle.trim() || !evDate.trim() || !evLoc.trim() || !evDesc.trim()) {
      toastError('Please fill in all event details.');
      return;
    }
    setSavingEv(true);
    try {
      const created = await communityService.createClubEvent(detail.club.id, {
        title: evTitle.trim(),
        description: evDesc.trim(),
        event_date: evDate.trim(),
        location: evLoc.trim(),
      });
      setDetail((prev) =>
        prev ? { ...prev, events: [created, ...prev.events] } : prev
      );
      setShowEventForm(false);
      setEvTitle('');
      setEvDate('');
      setEvLoc('');
      setEvDesc('');
      toastSuccess('Event scheduled!');
    } catch (err: any) {
      toastError(err?.message || 'Could not create event.');
    } finally {
      setSavingEv(false);
    }
  };

  const handleToggleRsvp = async (eventId: number) => {
    try {
      const res = await communityService.toggleEventRsvp(eventId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              events: prev.events.map((ev) =>
                ev.id === eventId
                  ? { ...ev, is_rsvped: res.is_rsvped, rsvp_count: res.rsvp_count }
                  : ev
              ),
            }
          : prev
      );
      toastSuccess(res.is_rsvped ? 'RSVP confirmed!' : 'RSVP cancelled.');
    } catch (err: any) {
      toastError(err?.message || 'Could not update RSVP.');
    }
  };

  const handleDeleteEvent = async (eventId: number) => {
    try {
      await communityService.deleteClubEvent(eventId);
      setDetail((prev) =>
        prev ? { ...prev, events: prev.events.filter((ev) => ev.id !== eventId) } : prev
      );
      toastSuccess('Event deleted.');
    } catch (err: any) {
      toastError(err?.message || 'Could not delete event.');
    }
  };

  const handleDeleteClub = async () => {
    if (!detail) return;
    try {
      await communityService.deleteClub(detail.club.id);
      toastSuccess('Club deleted.');
      onChanged();
      onClose();
    } catch (err: any) {
      toastError(err?.message || 'Could not delete club.');
    }
  };

  return (
    <Modal
      isOpen={Boolean(clubId)}
      onClose={onClose}
      size="xl"
      title={detail ? detail.club.name : 'Club Workspace'}
      description={
        detail
          ? `${detail.club.description} • Lead: ${detail.club.lead_name}`
          : 'Loading club workspace...'
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2">
            {canManage && (
              <Button variant="danger" size="sm" leftIcon={<Trash2 className="w-3.5 h-3.5" />} onClick={handleDeleteClub}>
                Delete Club
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {detail && (
              <Button variant={detail.club.is_member ? 'outline' : 'primary'} size="sm" onClick={handleJoinToggle}>
                {detail.club.is_member ? 'Leave Club' : 'Join Club'}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {loading || !detail ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="space-y-4">
          {/* Sub Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            {[
              { id: 'chat', label: `Chat & Announcements (${detail.messages.length})`, icon: MessageSquare },
              { id: 'events', label: `Events (${detail.events.length})`, icon: Calendar },
              { id: 'members', label: `Members (${detail.members.length})`, icon: Users },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-brand-400 text-white'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-brand-300'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            ))}
          </div>

          {/* CHAT TAB */}
          {tab === 'chat' && (
            <div className="space-y-3">
              <div className="max-h-72 overflow-y-auto sidebar-scroll space-y-2 pr-1">
                {detail.messages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No messages yet. Start a club discussion or post an announcement!
                  </p>
                ) : (
                  detail.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                        m.is_announcement
                          ? 'bg-amber-50 border-amber-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {m.is_announcement && (
                            <Badge variant="warning">
                              <Megaphone className="w-3 h-3 mr-1 inline" /> Announcement
                            </Badge>
                          )}
                          <span className="text-xs font-bold text-slate-100">{m.author_name}</span>
                          <span className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      </div>
                      {m.can_delete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(m.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 shrink-0"
                          title="Delete message"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {canChat ? (
                <form onSubmit={handleSendMessage} className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-2">
                    <input
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Share an update, question, or resource link..."
                      className="flex-1 rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                    />
                    <Button type="submit" variant="primary" size="sm" isLoading={sendingMsg} disabled={!msgText.trim()} leftIcon={<Send className="w-3.5 h-3.5" />}>
                      Send
                    </Button>
                  </div>
                  {canManage && (
                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={isAnnouncement} onChange={(e) => setIsAnnouncement(e.target.checked)} />
                      Pin as Club Announcement
                    </label>
                  )}
                </form>
              ) : (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Join this club to send messages and participate in discussions.
                </p>
              )}
            </div>
          )}

          {/* EVENTS TAB */}
          {tab === 'events' && (
            <div className="space-y-3">
              {canManage && (
                <div className="flex justify-end">
                  <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowEventForm((v) => !v)}>
                    {showEventForm ? 'Cancel' : 'Schedule Event'}
                  </Button>
                </div>
              )}

              {showEventForm && (
                <form onSubmit={handleCreateEvent} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <Input label="Event Title" required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="e.g., DSA Weekly Contest #4" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label="Date & Time" required value={evDate} onChange={(e) => setEvDate(e.target.value)} placeholder="e.g., Sat, 28 Dec • 5:00 PM" />
                    <Input label="Venue / Meet Link" required value={evLoc} onChange={(e) => setEvLoc(e.target.value)} placeholder="e.g., AB3 Lab 204 or Google Meet" />
                  </div>
                  <textarea
                    value={evDesc}
                    onChange={(e) => setEvDesc(e.target.value)}
                    rows={2}
                    required
                    placeholder="Agenda, topics covered, or registration notes..."
                    className="w-full rounded-xl bg-white border border-slate-700 p-2.5 text-xs text-slate-100"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="sm" isLoading={savingEv}>Publish Event</Button>
                  </div>
                </form>
              )}

              {detail.events.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  No events scheduled yet.{canManage ? ' Click "Schedule Event" to create the first workshop or meetup!' : ''}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {detail.events.map((ev) => (
                    <div key={ev.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-slate-100">{ev.title}</h4>
                          <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-3 mt-1">
                            <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3 text-brand-400" /> {ev.event_date}</span>
                            <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3 text-brand-400" /> {ev.location}</span>
                          </p>
                        </div>
                        {ev.can_delete && (
                          <button type="button" onClick={() => handleDeleteEvent(ev.id)} className="p-1 text-slate-400 hover:text-rose-400" title="Delete event">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{ev.description}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                        <span className="text-[11px] text-slate-400">{ev.rsvp_count} attending</span>
                        <Button
                          variant={ev.is_rsvped ? 'success' : 'outline'}
                          size="sm"
                          leftIcon={ev.is_rsvped ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
                          onClick={() => handleToggleRsvp(ev.id)}
                        >
                          {ev.is_rsvped ? 'Going (Cancel)' : 'RSVP Going'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MEMBERS TAB */}
          {tab === 'members' && (
            <div className="space-y-2 max-h-80 overflow-y-auto sidebar-scroll">
              {detail.members.map((mem) => (
                <div key={mem.user_id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 truncate">{mem.full_name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{mem.email}</p>
                  </div>
                  <Badge variant={mem.role === 'lead' ? 'brand' : 'outline'} className="capitalize shrink-0">
                    {mem.role}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
