import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  CalendarRange,
  CheckCheck,
  ClipboardCheck,
  RefreshCw,
  ShoppingBag,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import profileService from '../../services/profileService';
import {
  dashboardService,
  facilityService,
  opportunityService,
} from '../../services/platformService';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  href: string;
  tone: 'brand' | 'warning' | 'success';
  icon: React.FC<{ className?: string }>;
}

const getStorageKey = (userId?: string | number) => `pp_read_notifications_${userId || 'anon'}`;

export const NotificationsPopover: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(user?.id));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(user?.id));
      setReadIds(raw ? JSON.parse(raw) : []);
    } catch {
      setReadIds([]);
    }
  }, [user?.id]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [summary, completeness, tickets, opportunities] = await Promise.all([
        dashboardService.getSummary().catch(() => null),
        profileService.getCompleteness().catch(() => null),
        facilityService.listTickets().catch(() => []),
        opportunityService.list().catch(() => []),
      ]);

      const next: NotificationItem[] = [];

      if (completeness && completeness.total_percentage < 100) {
        next.push({
          id: `profile-${completeness.total_percentage}`,
          title: `Profile ${completeness.total_percentage}% Complete`,
          message: completeness.next_step_recommendation,
          href: '/profile',
          tone: 'warning',
          icon: UserCheck,
        });
      }

      if (summary) {
        if (summary.assessments_completed === 0) {
          next.push({
            id: 'assessment-start',
            title: 'Take Your First Diagnostic',
            message: 'Complete a diagnostic test to unlock your personalized readiness score.',
            href: '/assessments',
            tone: 'brand',
            icon: ClipboardCheck,
          });
        }
        if (summary.study_tasks_pending > 0) {
          next.push({
            id: `study-pending-${summary.study_tasks_pending}`,
            title: `${summary.study_tasks_pending} Study Task${summary.study_tasks_pending === 1 ? '' : 's'} Remaining`,
            message: `Focus area: ${summary.focus_subject}`,
            href: '/study-plan',
            tone: 'brand',
            icon: CalendarRange,
          });
        }
        if (summary.campus_marketplace_count > 0) {
          next.push({
            id: `mkt-active-${summary.campus_marketplace_count}`,
            title: `${summary.campus_marketplace_count} Active Campus Listing${summary.campus_marketplace_count === 1 ? '' : 's'}`,
            message: 'Browse peer-to-peer textbooks, electronics, and tutoring offers.',
            href: '/marketplace',
            tone: 'success',
            icon: ShoppingBag,
          });
        }
      }

      tickets.slice(0, 3).forEach((t) => {
        next.push({
          id: `ticket-${t.id}-${t.status}`,
          title: `Ticket #${t.id}: ${t.status.replace('_', ' ')}`,
          message: t.title,
          href: '/hostel',
          tone: t.status === 'resolved' ? 'success' : 'warning',
          icon: Wrench,
        });
      });

      const verifiedOpp = opportunities.find((o) => o.verification_status === 'verified');
      if (verifiedOpp) {
        next.push({
          id: `opp-${verifiedOpp.id}`,
          title: `Verified: ${verifiedOpp.job_title}`,
          message: `${verifiedOpp.company_name} • ${verifiedOpp.location}`,
          href: '/opportunities',
          tone: 'brand',
          icon: Briefcase,
        });
      }

      setItems(next);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const unreadCount = items.filter((it) => !readIds.includes(it.id)).length;

  const persistRead = (ids: string[]) => {
    setReadIds(ids);
    try {
      localStorage.setItem(getStorageKey(user?.id), JSON.stringify(ids));
    } catch {
      // ignore storage quota errors
    }
  };

  const markAllRead = () => {
    persistRead(Array.from(new Set([...readIds, ...items.map((i) => i.id)])));
  };

  const handleOpenItem = (item: NotificationItem) => {
    if (!readIds.includes(item.id)) {
      persistRead([...readIds, item.id]);
    }
    setIsOpen(false);
    navigate(item.href);
  };

  const toneBadge = (tone: NotificationItem['tone']) => {
    if (tone === 'success') return 'bg-emerald-50 text-emerald-600 border-emerald-200';
    if (tone === 'warning') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-brand-50 text-brand-400 border-brand-800';
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) loadNotifications();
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
                  {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={loadNotifications}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-white transition-colors"
                  title="Refresh notifications"
                  aria-label="Refresh notifications"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold text-brand-400 hover:bg-brand-50 transition-colors"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Mark read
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
                  No new notifications right now.
                </div>
              ) : (
                items.map((item) => {
                  const Icon = item.icon;
                  const isUnread = !readIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-950 ${
                        isUnread ? 'bg-brand-50/40' : 'bg-white'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${toneBadge(item.tone)}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-xs truncate ${isUnread ? 'font-bold text-slate-100' : 'font-medium text-slate-200'}`}>
                            {item.title}
                          </p>
                          {isUnread && <span className="w-2 h-2 rounded-full bg-brand-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{item.message}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
