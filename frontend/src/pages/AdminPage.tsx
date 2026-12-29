import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Database,
  Download,
  HelpCircle,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Wrench,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { adminService, opportunityService } from '../services/platformService';
import { AdminStatsRecord, OpportunityRecord } from '../types/platform';

const SUBJECTS = [
  'Data Structures & Algorithms',
  'Operating Systems',
  'DBMS',
  'Computer Networks',
  'Programming Fundamentals',
  'Aptitude',
  'System Design',
  'SQL & Databases',
  'OOP & Design Patterns',
  'ECE & Embedded',
  'EEE & Power Systems',
];

type AdminTab = 'overview' | 'analytics' | 'announcements' | 'tickets' | 'marketplace' | 'opportunities' | 'questions';

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const allowed = user?.role === 'admin' || user?.role === 'campus_staff';
  const isFullAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStatsRecord | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'campus_staff' | 'student' | 'suspended'>('all');
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<any | null>(null);

  const [items, setItems] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<{
    branch_readiness: { branch: string; students: number; avg_score: number }[];
    role_breakdown: { role: string; count: number }[];
    ticket_breakdown: { status: string; count: number }[];
    funnel: { registered: number; assessed: number; resume_scanned: number; interviewed: number; applied: number };
  } | null>(null);
  const [exportingCsv, setExportingCsv] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Broadcast announcement state
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [bAudience, setBAudience] = useState<'all' | 'student' | 'staff_admin'>('all');
  const [bLink, setBLink] = useState('/dashboard');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Add Question form state
  const [qSubject, setQSubject] = useState(SUBJECTS[0]);
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [qCorrect, setQCorrect] = useState('A');
  const [qExplanation, setQExplanation] = useState('');
  const [qMarks, setQMarks] = useState(1);
  const [savingQ, setSavingQ] = useState(false);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const [st, us, mk, opps, tks, bcs, an] = await Promise.all([
        adminService.getStats(),
        adminService.getUsers(),
        adminService.getMarketplaceQueue(),
        opportunityService.list().catch(() => []),
        adminService.getTickets().catch(() => []),
        isFullAdmin ? adminService.getBroadcasts().catch(() => []) : Promise.resolve([]),
        adminService.getAnalytics().catch(() => null),
      ]);
      setStats(st);
      setUsers(us);
      setItems(mk);
      setOpportunities(opps);
      setTickets(tks);
      setBroadcasts(bcs);
      setAnalytics(an);
    } catch {
      toastError('Failed to load admin console metrics.');
    } finally {
      setLoading(false);
    }
  }, [allowed, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (targetUser: any, nextRole: 'student' | 'campus_staff' | 'admin') => {
    if (targetUser.role === nextRole) return;
    setUpdatingUserId(targetUser.id);
    try {
      await adminService.updateUserRole(targetUser.id, nextRole);
      toastSuccess(`${targetUser.full_name} is now ${nextRole.replace('_', ' ')}.`);
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update user role.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleStatus = async (targetUser: any) => {
    setUpdatingUserId(targetUser.id);
    try {
      const next = !targetUser.is_active;
      await adminService.updateUserStatus(targetUser.id, next);
      toastSuccess(`${targetUser.full_name} ${next ? 'reactivated' : 'suspended'}.`);
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update account status.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDeleteUser = async (targetUser: any) => {
    setUpdatingUserId(targetUser.id);
    try {
      await adminService.deleteUser(targetUser.id);
      toastSuccess(`Deleted ${targetUser.full_name}.`);
      setConfirmDeleteUser(null);
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to delete user.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bTitle.trim().length < 2 || bMessage.trim().length < 4) {
      toastError('Enter a clear title and message.');
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await adminService.broadcastAnnouncement({
        title: bTitle.trim(),
        message: bMessage.trim(),
        audience: bAudience,
        link: bLink,
      });
      toastSuccess(`Announcement delivered to ${res.sent_count} account(s)!`);
      setBTitle('');
      setBMessage('');
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to send announcement.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qTopic.trim().length < 2 || qText.trim().length < 10 || !optA.trim() || !optB.trim()) {
      toastError('Fill in topic, question text (10+ chars), and at least options A & B.');
      return;
    }
    const options = [
      { id: 'A', text: optA.trim() },
      { id: 'B', text: optB.trim() },
      ...(optC.trim() ? [{ id: 'C', text: optC.trim() }] : []),
      ...(optD.trim() ? [{ id: 'D', text: optD.trim() }] : []),
    ];
    setSavingQ(true);
    try {
      await adminService.addQuestion({
        subject: qSubject,
        topic: qTopic.trim(),
        difficulty: qDifficulty,
        question_text: qText.trim(),
        options,
        correct_option: qCorrect,
        explanation: qExplanation.trim() || 'Reviewed and added by campus administration.',
        marks: qMarks,
      });
      toastSuccess('Question added to assessment bank!');
      setQTopic('');
      setQText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setQExplanation('');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to add question.');
    } finally {
      setSavingQ(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter === 'suspended' && u.is_active) return false;
    if (roleFilter !== 'all' && roleFilter !== 'suspended' && u.role !== roleFilter) return false;
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.campus_name || '').toLowerCase().includes(q) ||
      String(u.role || '').toLowerCase().includes(q)
    );
  });

  if (!allowed) {
    return (
      <Card>
        <CardContent className="p-10 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-100">Restricted Console</h2>
          <p className="text-xs text-slate-400">This panel requires administrator or campus staff privileges.</p>
        </CardContent>
      </Card>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: `Hierarchy & Users (${users.length})` },
    { id: 'analytics', label: 'Analytics & CSV' },
    ...(isFullAdmin ? [{ id: 'announcements' as AdminTab, label: `Broadcasts (${broadcasts.length})` }] : []),
    { id: 'tickets', label: `Facility Tickets (${tickets.length})` },
    { id: 'marketplace', label: `Marketplace (${items.length})` },
    { id: 'opportunities', label: `Opportunities (${opportunities.length})` },
    { id: 'questions', label: 'Add Question' },
  ];

  const roleBadgeVariant = (role: string) => {
    if (role === 'admin') return 'danger';
    if (role === 'campus_staff') return 'warning';
    return 'brand';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Admin &amp; Oversight Console</h1>
          </div>
          <p className="text-sm text-slate-400">
            Institutional governance across CampusPilot — role hierarchy, user controls, broadcasts, moderation &amp; tickets.
          </p>
        </div>
        <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-3.5 h-3.5" />} onClick={loadData} isLoading={loading}>
          Refresh
        </Button>
      </div>

      {/* Role Hierarchy Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-white border border-slate-800 border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-100">Tier 1 — Admin</span>
            <Badge variant="danger">{users.filter((u) => u.role === 'admin').length}</Badge>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Full power: promote/demote, suspend/delete users, broadcasts, delete content.</p>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-800 border-l-4 border-l-amber-400">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-100">Tier 2 — Campus Staff</span>
            <Badge variant="warning">{users.filter((u) => u.role === 'campus_staff').length}</Badge>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">TPO/Faculty: verify jobs, moderate listings, resolve tickets, add questions.</p>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-800 border-l-4 border-l-brand-400">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-100">Tier 3 — Student</span>
            <Badge variant="brand">{users.filter((u) => u.role === 'student').length}</Badge>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Standard campus access: prep, coding, AI tutor, community, marketplace.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              tab === t.id ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : tab === 'overview' ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Students', val: stats?.total_students ?? 0 },
              { label: 'Assessment Attempts', val: stats?.completed_attempts ?? 0 },
              { label: 'Resumes Scanned', val: stats?.total_resumes ?? 0 },
              { label: 'Mock Interviews', val: stats?.total_mock_interviews ?? 0 },
              { label: 'Study Plans', val: stats?.total_study_plans ?? 0 },
              { label: 'Lecture Notes', val: stats?.total_lecture_notes ?? 0 },
              { label: 'Verified Opportunities', val: `${stats?.verified_opportunities ?? 0}/${stats?.total_opportunities ?? 0}` },
              { label: 'Open Facility Tickets', val: stats?.open_facility_tickets ?? 0 },
            ].map((k) => (
              <Card key={k.label}>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-brand-400" /> {k.label}
                  </p>
                  <p className="text-2xl font-black text-slate-100 mt-1">{k.val}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-400" /> User Hierarchy &amp; Access Controls ({filteredUsers.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap gap-1">
                    {(['all', 'admin', 'campus_staff', 'student', 'suspended'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setRoleFilter(f)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border transition-colors ${
                          roleFilter === f
                            ? 'bg-brand-50 text-brand-400 border-brand-300'
                            : 'bg-white text-slate-400 border-slate-800 hover:text-slate-100'
                        }`}
                      >
                        {f.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email..."
                      className="w-full rounded-lg bg-white border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-[460px] overflow-y-auto sidebar-scroll">
                {filteredUsers.map((u) => {
                  const isSelf = String(u.id) === String(user?.id);
                  return (
                    <div
                      key={u.id}
                      className={`p-3 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${
                        u.is_active ? 'bg-slate-950 border-slate-800' : 'bg-rose-50/70 border-rose-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-100 truncate">
                            {u.full_name}
                            {isSelf && <span className="ml-1.5 text-[10px] font-bold text-brand-400">(You)</span>}
                          </p>
                          <Badge variant={roleBadgeVariant(u.role)}>{u.role.replace('_', ' ')}</Badge>
                          {!u.is_active && <Badge variant="danger">Suspended</Badge>}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{u.email} • {u.campus_name}</p>
                      </div>

                      {isFullAdmin && !isSelf && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            aria-label={`Change role for ${u.full_name}`}
                            disabled={updatingUserId === u.id}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value as 'student' | 'campus_staff' | 'admin')}
                            className="rounded-lg bg-white border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-brand-400"
                          >
                            <option value="student">Student</option>
                            <option value="campus_staff">Campus Staff</option>
                            <option value="admin">Admin</option>
                          </select>

                          <Button
                            variant={u.is_active ? 'outline' : 'success'}
                            size="sm"
                            isLoading={updatingUserId === u.id}
                            leftIcon={u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                            onClick={() => handleToggleStatus(u)}
                          >
                            {u.is_active ? 'Suspend' : 'Reactivate'}
                          </Button>

                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => setConfirmDeleteUser(u)}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      ) : tab === 'analytics' ? (
        <div className="space-y-4">
          {/* 1-Click CSV Export Center */}
          <Card>
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Download className="w-4 h-4 text-brand-400" /> TPO Data Export (CSV)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Download clean spreadsheet reports for placement cell audits and reviews.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['users', 'tickets', 'opportunities'] as const).map((ds) => (
                  <Button
                    key={ds}
                    variant="outline"
                    size="sm"
                    isLoading={exportingCsv === ds}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={async () => {
                      setExportingCsv(ds);
                      try {
                        await adminService.exportCsv(ds);
                        toastSuccess(`Exported campuspilot-${ds}.csv`);
                      } catch (err: any) {
                        toastError(err?.message || 'Export blocked (disabled in Demo Mode).');
                      } finally {
                        setExportingCsv(null);
                      }
                    }}
                  >
                    Export {ds.charAt(0).toUpperCase() + ds.slice(1)}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Branch-wise Readiness */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-brand-400" /> Branch-Wise Readiness Score
                </h3>
                {!analytics || analytics.branch_readiness.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No branch data recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {analytics.branch_readiness.map((b) => (
                      <div key={b.branch} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-100">{b.branch}</span>
                          <span className="text-slate-400">
                            {b.students} students • <strong className="text-brand-400">{b.avg_score}%</strong>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-400 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(2, b.avg_score))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Placement Funnel */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Database className="w-4 h-4 text-brand-400" /> Campus Placement Funnel
                </h3>
                {!analytics ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No funnel metrics yet.</p>
                ) : (
                  <div className="space-y-3">
                    {[
                      { label: 'Registered Students', val: analytics.funnel.registered },
                      { label: 'Completed Assessments', val: analytics.funnel.assessed },
                      { label: 'Resumes Scanned', val: analytics.funnel.resume_scanned },
                      { label: 'Mock Interviews Taken', val: analytics.funnel.interviewed },
                      { label: 'Active Job Trackers', val: analytics.funnel.applied },
                    ].map((row) => {
                      const base = Math.max(1, analytics.funnel.registered);
                      const pct = Math.min(100, Math.round((row.val / base) * 100));
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-200">{row.label}</span>
                            <span className="font-bold text-slate-100">{row.val} <span className="text-slate-400 font-normal">({pct}%)</span></span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                              style={{ width: `${Math.max(row.val > 0 ? 3 : 0, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : tab === 'announcements' && isFullAdmin ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-brand-400" /> Campus-Wide Live Broadcast
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Push an instant notification directly to users&apos; notification bells and dashboard banners.
                </p>
              </div>
              <form onSubmit={handleBroadcast} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <Input
                      label="Announcement Title"
                      required
                      value={bTitle}
                      onChange={(e) => setBTitle(e.target.value)}
                      placeholder="e.g., TCS Drive Registration Deadline Tonight"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Audience</label>
                    <select
                      value={bAudience}
                      onChange={(e) => setBAudience(e.target.value as any)}
                      className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100"
                    >
                      <option value="all">All Active Users ({users.filter((u) => u.is_active).length})</option>
                      <option value="student">Students Only ({users.filter((u) => u.is_active && u.role === 'student').length})</option>
                      <option value="staff_admin">Staff &amp; Admins ({users.filter((u) => u.is_active && u.role !== 'student').length})</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Message</label>
                  <textarea
                    value={bMessage}
                    onChange={(e) => setBMessage(e.target.value)}
                    rows={3}
                    required
                    placeholder="Write a clear announcement message..."
                    className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="w-full sm:w-64">
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Action Link</label>
                    <select
                      value={bLink}
                      onChange={(e) => setBLink(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100"
                    >
                      <option value="/dashboard">Dashboard</option>
                      <option value="/opportunities">Opportunity Hub</option>
                      <option value="/assessments">Diagnostic Assessments</option>
                      <option value="/mock-interviews">Mock Interviews</option>
                      <option value="/community">Campus Community</option>
                      <option value="/hostel">Hostel &amp; Facilities</option>
                    </select>
                  </div>
                  <Button type="submit" variant="primary" size="sm" isLoading={sendingBroadcast} leftIcon={<Send className="w-3.5 h-3.5" />}>
                    Send Broadcast
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-brand-400" /> Previous Broadcasts ({broadcasts.length})
              </h3>
              {broadcasts.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No broadcasts sent yet.</p>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto sidebar-scroll">
                  {broadcasts.map((bc, idx) => (
                    <div
                      key={`${bc.title}-${bc.created_at}-${idx}`}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-100">{bc.title}</p>
                          <Badge variant="brand">{bc.recipient_count} sent</Badge>
                          <Badge variant="success">{bc.read_count} read</Badge>
                          <Badge variant="outline">{bc.link}</Badge>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{bc.message}</p>
                        <p className="text-[11px] text-slate-400">
                          Sent by {bc.actor_name} • {bc.created_at ? new Date(bc.created_at).toLocaleString() : ''}
                        </p>
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={async () => {
                          try {
                            await adminService.deleteBroadcast(bc.title, bc.message);
                            toastSuccess('Broadcast recalled from all accounts.');
                            loadData();
                          } catch {
                            toastError('Failed to delete broadcast.');
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : tab === 'tickets' ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-brand-400" /> Facility &amp; Hostel Tickets ({tickets.length})
            </h3>
            {tickets.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No facility tickets submitted yet.</p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto sidebar-scroll">
                {tickets.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-100 truncate">{t.title}</p>
                        <Badge variant={t.urgency === 'emergency' || t.urgency === 'high' ? 'danger' : 'warning'}>{t.urgency}</Badge>
                        <Badge variant={t.status === 'resolved' ? 'success' : 'outline'}>{t.status.replace('_', ' ')}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {t.block_or_building} • Room {t.room_number} • {t.category}
                      </p>
                    </div>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        const status = e.target.value as 'open' | 'acknowledged' | 'in_progress' | 'resolved' | 'rejected';
                        try {
                          await adminService.updateTicketStatus(t.id, status);
                          toastSuccess(`Ticket marked ${status.replace('_', ' ')}.`);
                          loadData();
                        } catch {
                          toastError('Could not update ticket status.');
                        }
                      }}
                      className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100 shrink-0"
                    >
                      <option value="open">Open</option>
                      <option value="acknowledged">Acknowledged</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : tab === 'marketplace' ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-brand-400" /> Marketplace Moderation ({items.length})
            </h3>
            <div className="space-y-2 max-h-[520px] overflow-y-auto sidebar-scroll">
              {items.map((it) => (
                <div key={it.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 truncate">{it.title}</p>
                    <p className="text-[11px] text-slate-400">
                      ₹{Number(it.price).toLocaleString('en-IN')} • {it.campus_name} • {it.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant={it.status === 'deactivated' ? 'success' : 'outline'}
                      size="sm"
                      onClick={async () => {
                        const next = it.status === 'deactivated' ? 'available' : 'deactivated';
                        await adminService.moderateItem(it.id, next);
                        toastSuccess(`Item marked ${next}`);
                        loadData();
                      }}
                    >
                      {it.status === 'deactivated' ? 'Restore' : 'Deactivate'}
                    </Button>
                    {isFullAdmin && (
                      <Button
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={async () => {
                          await adminService.deleteMarketplaceItem(it.id);
                          toastSuccess('Listing deleted permanently.');
                          loadData();
                        }}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : tab === 'opportunities' ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-brand-400" /> Opportunity Verification Queue ({opportunities.length})
            </h3>
            {opportunities.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No opportunities in database yet.</p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto sidebar-scroll">
                {opportunities.map((opp) => (
                  <div key={opp.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-100 truncate">{opp.job_title}</p>
                        <Badge variant={opp.verification_status === 'verified' ? 'success' : opp.verification_status === 'expired' ? 'danger' : 'warning'}>
                          {opp.verification_status}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{opp.company_name} • {opp.location}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={opp.verification_status}
                        onChange={async (e) => {
                          const status = e.target.value as 'verified' | 'unverified' | 'expired';
                          try {
                            await adminService.verifyOpportunity(opp.id, status);
                            toastSuccess(`Opportunity marked ${status}`);
                            loadData();
                          } catch {
                            toastError('Could not update verification status.');
                          }
                        }}
                        className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                      >
                        <option value="verified">Verified</option>
                        <option value="unverified">Unverified</option>
                        <option value="expired">Expired</option>
                      </select>
                      {isFullAdmin && (
                        <Button
                          variant="danger"
                          size="sm"
                          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                          onClick={async () => {
                            await adminService.deleteOpportunity(opp.id);
                            toastSuccess('Opportunity deleted permanently.');
                            loadData();
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-brand-400" /> Add Assessment Question to Bank ({stats?.total_questions ?? 0} total)
            </h3>
            <form onSubmit={handleAddQuestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject</label>
                  <select value={qSubject} onChange={(e) => setQSubject(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <Input label="Topic" required value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="e.g., B+ Trees" />
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Difficulty</label>
                  <select value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value as any)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Question Text</label>
                <textarea
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  rows={3}
                  required
                  placeholder="Enter the full MCQ question prompt..."
                  className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Option A" required value={optA} onChange={(e) => setOptA(e.target.value)} />
                <Input label="Option B" required value={optB} onChange={(e) => setOptB(e.target.value)} />
                <Input label="Option C (Optional)" value={optC} onChange={(e) => setOptC(e.target.value)} />
                <Input label="Option D (Optional)" value={optD} onChange={(e) => setOptD(e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Correct Option</label>
                  <select value={qCorrect} onChange={(e) => setQCorrect(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                    <option value="A">A</option>
                    <option value="B">B</option>
                    {optC.trim() && <option value="C">C</option>}
                    {optD.trim() && <option value="D">D</option>}
                  </select>
                </div>
                <Input label="Marks" type="number" min={1} max={10} value={qMarks} onChange={(e) => setQMarks(Number(e.target.value))} />
                <Input label="Explanation" required value={qExplanation} onChange={(e) => setQExplanation(e.target.value)} placeholder="Why is this option correct?" />
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" isLoading={savingQ} leftIcon={<Plus className="w-4 h-4" />}>
                  Add Question
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Confirm Delete User Modal */}
      {confirmDeleteUser && (
        <Modal
          isOpen={true}
          onClose={() => setConfirmDeleteUser(null)}
          title="Delete User Account"
          description="This permanently removes the account and associated records."
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setConfirmDeleteUser(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={updatingUserId === confirmDeleteUser.id}
                onClick={() => handleDeleteUser(confirmDeleteUser)}
              >
                Delete Permanently
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-300 leading-relaxed">
            Permanently delete <strong className="text-slate-100">{confirmDeleteUser.full_name}</strong> ({confirmDeleteUser.email})? This action cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  );
};
