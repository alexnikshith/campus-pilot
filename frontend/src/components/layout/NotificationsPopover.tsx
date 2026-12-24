import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCheck,
  Heart,
  Megaphone,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  LiveNotificationRecord,
  notificationService,
} from '../../services/platformService';

const POLL_INTERVAL_MS = 8000;

export const NotificationsPopover: React.FC = () => {
  const { user } = useAuth();
  const { info: toastInfo } = useToast();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<LiveNotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const seenIdsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);

  const fetchNotifications = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) return;
      if (!opts?.silent) setLoading(true);
      try {
        const res = await notificationService.list();
        const rows = res?.notifications || [];
        setItems(rows);
        setUnreadCount(res?.unread_count ?? rows.filter((r) => !r.is_read).length);

        if (initializedRef.current) {
          const freshUnread = rows.filter((r) => !r.is_read && !seenIdsRef.current.has(r.id));
          if (freshUnread.length > 0) {
            const latest = freshUnread[0];
            toastInfo(`${latest.title}: ${latest.message}`);
          }
        }
        rows.forEach((r) => seenIdsRef.current.add(r.id));
        initializedRef.current = true;
      } catch {
        // silent network/test fallback
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [user, toastInfo]
  );

  // Initial load + automatic background polling (pauses when tab is hidden)
  useEffect(() => {
    seenIdsRef.current = new Set();
    initializedRef.current = false;
    fetchNotifications({ silent: true });

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onFocus = () => fetchNotifications({ silent: true });
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleOpenItem = async (n: LiveNotificationRecord) => {
    if (!n.is_read) {
      setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, is_read: true } : it)));
      setUnreadCount((c) => Math.max(0, c - 1));
      notificationService.markRead(n.id).catch(() => {});
    }
    setIsOpen(false);
    navigate(n.link || '/community');
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((it) => ({ ...it, is_read: true })));
    setUnreadCount(0);
    await notificationService.markAllRead().catch(() => {});
  };

  const handleClearAll = async () => {
    setItems([]);
    setUnreadCount(0);
    await notificationService.clearAll().catch(() => {});
  };

  const iconForType = (type: string) => {
    if (type === 'like') return <Heart className="w-4 h-4 text-rose-500" fill="currentColor" />;
    if (type === 'comment') return <MessageCircle className="w-4 h-4 text-brand-400" />;
    if (type === 'club_join' || type === 'team_join') return <UserPlus className="w-4 h-4 text-emerald-600" />;
    if (type === 'club_event' || type === 'event_rsvp') return <Calendar className="w-4 h-4 text-amber-600" />;
    if (type === 'club_message') return <Megaphone className="w-4 h-4 text-brand-400" />;
    if (type === 'role_change') return <ShieldCheck className="w-4 h-4 text-brand-400" />;
    return <Bell className="w-4 h-4 text-brand-400" />;
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) fetchNotifications();
            return next;
          });
        }}
        className="relative p-2 text-white/90 hover:text-white rounded-lg hover:bg-white/10 transition-colors focus:outline-none"
        aria-label="View notifications"
        aria-expanded={isOpen}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-[10px] font-bold text-white flex items-center justify-center border-2 border-brand-400">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
          <div
            className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-800 shadow-xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-label="Notifications"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950">
              <div>
                <h3 className="text-xs font-bold text-slate-100">Notifications</h3>
                <p className="text-[10px] text-slate-400">
                  {unreadCount > 0 ? `${unreadCount} unread • Auto-updating live` : 'All caught up • Live'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fetchNotifications()}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-white transition-colors"
                  title="Refresh notifications"
                  aria-label="Refresh notifications"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold text-brand-400 hover:bg-brand-50 transition-colors"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Read all
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white transition-colors"
                    title="Clear notifications"
                    aria-label="Clear notifications"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white transition-colors"
                  aria-label="Close notifications"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto sidebar-scroll divide-y divide-slate-800">
              {items.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-slate-400">
                  No activity notifications yet. Likes, comments, club updates, and role changes appear here automatically!
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-950 ${
                      !item.is_read ? 'bg-brand-50/45' : 'bg-white'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-center shrink-0 mt-0.5">
                      {iconForType(item.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs truncate ${!item.is_read ? 'font-bold text-slate-100' : 'font-medium text-slate-200'}`}>
                          {item.title}
                        </p>
                        {!item.is_read && <span className="w-2 h-2 rounded-full bg-brand-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">{item.message}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{new Date(item.created_at).toLocaleString()}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
