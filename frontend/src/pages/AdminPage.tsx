import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Database,
  HelpCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  ShoppingBag,
  Users,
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
];

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const allowed = user?.role === 'admin' || user?.role === 'campus_staff';
  const isFullAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<'overview' | 'marketplace' | 'opportunities' | 'questions'>('overview');
  const [stats, setStats] = useState<AdminStatsRecord | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [confirmDemote, setConfirmDemote] = useState<any | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [loading, setLoading] = useState(true);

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
      const [st, us, mk, opps] = await Promise.all([
        adminService.getStats(),
        adminService.getUsers(),
        adminService.getMarketplaceQueue(),
        opportunityService.list().catch(() => []),
      ]);
      setStats(st);
      setUsers(us);
      setItems(mk);
      setOpportunities(opps);
    } catch {
      toastError('Failed to load admin console metrics.');
    } finally {
      setLoading(false);
    }
  }, [allowed, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const handleRoleUpdate = async (targetUser: any, nextRole: 'admin' | 'student') => {
    setUpdatingUserId(targetUser.id);
    try {
      await adminService.updateUserRole(targetUser.id, nextRole);
      toastSuccess(
        nextRole === 'admin'
          ? `${targetUser.full_name} is now an admin with full access!`
          : `Removed admin access from ${targetUser.full_name}.`
      );
      setConfirmDemote(null);
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update user role.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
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

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Admin & Oversight Console</h1>
          </div>
          <p className="text-sm text-slate-400">Institutional metrics across PlacementPilot and all 5 Campus Super-App pillars.</p>
        </div>
        <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-3.5 h-3.5" />} onClick={loadData} isLoading={loading}>
          Refresh
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'overview', label: `Overview & Users (${users.length})` },
          { id: 'marketplace', label: `Marketplace Queue (${items.length})` },
          { id: 'opportunities', label: `Verify Opportunities (${opportunities.length})` },
          { id: 'questions', label: 'Add Question' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-400" /> Campus Directory ({filteredUsers.length})
                </h3>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, campus..."
                    className="w-full rounded-lg bg-white border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                  />
                </div>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto sidebar-scroll">
                {filteredUsers.map((u) => {
                  const isSelf = String(u.id) === String(user?.id);
                  const isAdminRow = u.role === 'admin';
                  return (
                    <div
                      key={u.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-100 truncate">
                          {u.full_name}
                          {isSelf && <span className="ml-1.5 text-[10px] font-bold text-brand-400">(You)</span>}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{u.email} • {u.campus_name}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={isAdminRow ? 'danger' : u.role === 'campus_staff' ? 'warning' : 'brand'}>
                          {u.role}
                        </Badge>
                        {isFullAdmin && !isSelf && (
                          isAdminRow ? (
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={updatingUserId === u.id}
                              leftIcon={<ShieldOff className="w-3.5 h-3.5 text-rose-400" />}
                              onClick={() => setConfirmDemote(u)}
                            >
                              Remove Admin
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={updatingUserId === u.id}
                              leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                              onClick={() => handleRoleUpdate(u, 'admin')}
                            >
                              Make Admin
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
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
                  <Button
                    variant={it.status === 'deactivated' ? 'success' : 'danger'}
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
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-100 truncate">{opp.job_title}</p>
                        <Badge variant={opp.verification_status === 'verified' ? 'success' : opp.verification_status === 'expired' ? 'danger' : 'warning'}>
                          {opp.verification_status}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{opp.company_name} • {opp.location}</p>
                    </div>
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
                      className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100 shrink-0"
                    >
                      <option value="verified">Verified</option>
                      <option value="unverified">Unverified</option>
                      <option value="expired">Expired</option>
                    </select>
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

      {/* Confirm Remove Admin Modal */}
      {confirmDemote && (
        <Modal
          isOpen={true}
          onClose={() => setConfirmDemote(null)}
          title="Remove Admin Access"
          description="Confirm changing this administrator back to a student account."
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setConfirmDemote(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={updatingUserId === confirmDemote.id}
                onClick={() => handleRoleUpdate(confirmDemote, 'student')}
              >
                Remove Admin
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-300 leading-relaxed">
            Remove full administrator privileges from <strong className="text-slate-100">{confirmDemote.full_name}</strong> ({confirmDemote.email})? They will immediately return to standard <strong className="text-brand-400">student</strong> scope across the app.
          </p>
        </Modal>
      )}
    </div>
  );
};
