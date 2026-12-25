import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { opportunityService } from '../services/platformService';
import { ApplicationTrackingRecord, OpportunityRecord } from '../types/platform';

const STATUS_OPTIONS = ['Interested', 'Applied', 'Shortlisted', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

export const OpportunitiesPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const isAdminOrStaff = user?.role === 'admin' || user?.role === 'campus_staff';

  const [tab, setTab] = useState<'explore' | 'saved' | 'pipeline'>('explore');
  const [items, setItems] = useState<OpportunityRecord[]>([]);
  const [saved, setSaved] = useState<OpportunityRecord[]>([]);
  const [apps, setApps] = useState<ApplicationTrackingRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  // Default ON so students see verified, currently available opportunities
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyReport, setVerifyReport] = useState<{
    total_checked: number;
    active: number;
    expired_removed: number;
    unchecked: number;
    verified_at: string;
  } | null>(() => {
    try {
      const raw = localStorage.getItem('pp_opp_verify_report');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Admin / Staff post verified opportunity modal
  const [showPost, setShowPost] = useState(false);
  const [pCompany, setPCompany] = useState('');
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState('internship');
  const [pLocation, setPLocation] = useState('Remote / India');
  const [pStipend, setPStipend] = useState('');
  const [pSkills, setPSkills] = useState('');
  const [pUrl, setPUrl] = useState('');
  const [pDeadline, setPDeadline] = useState(() => {
    const d = new Date(Date.now() + 30 * 86400000);
    return d.toISOString().split('T')[0];
  });
  const [pDesc, setPDesc] = useState('');
  const [savingPost, setSavingPost] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [allItems, savedItems, appItems] = await Promise.all([
        opportunityService.list({
          category: category !== 'all' ? category : undefined,
          search: search.trim() || undefined,
          verified_only: verifiedOnly,
        }),
        opportunityService.listSaved(),
        opportunityService.listApplications(),
      ]);
      setItems(allItems);
      setSaved(savedItems);
      setApps(appItems);
    } catch {
      toastError('Failed to load opportunities.');
    } finally {
      setLoading(false);
    }
  }, [category, search, verifiedOnly, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyncLive = async () => {
    setSyncing(true);
    try {
      const res = await opportunityService.syncLiveJobs();
      if (res.added > 0) {
        toastSuccess(`Added ${res.added} new verified open jobs from live career feeds!`);
      } else {
        toastSuccess(`All ${res.total_verified} verified jobs & career portals are up to date.`);
      }
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Could not sync live career feeds right now.');
    } finally {
      setSyncing(false);
    }
  };

  const handleVerifyActive = async () => {
    setVerifying(true);
    try {
      const report = await opportunityService.verifyActive();
      setVerifyReport(report);
      try {
        localStorage.setItem('pp_opp_verify_report', JSON.stringify(report));
      } catch {
        // ignore storage quota errors
      }
      toastSuccess(
        `Verified ${report.total_checked} jobs: ${report.active} active, ${report.expired_removed} expired removed.`
      );
      await loadData();
    } catch (err: any) {
      toastError(err?.message || 'Could not verify job links right now.');
    } finally {
      setVerifying(false);
    }
  };

  const handlePostOpportunity = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pCompany.trim() || !pTitle.trim() || !pUrl.trim().startsWith('https://')) {
      toastError('Enter company name, job title, and a valid https:// official career URL.');
      return;
    }
    setSavingPost(true);
    try {
      await opportunityService.create({
        category: pCategory,
        company_name: pCompany.trim(),
        job_title: pTitle.trim(),
        description: pDesc.trim() || `Verified opening at ${pCompany.trim()}. Apply on the official career site.`,
        required_skills: pSkills.split(',').map((s) => s.trim()).filter(Boolean),
        eligibility_criteria: 'See official career site for complete criteria',
        graduation_years: [2026, 2027, 2028],
        location: pLocation.trim() || 'India / Remote',
        prize_or_stipend: pStipend.trim() || undefined,
        application_url: pUrl.trim(),
        deadline: new Date(`${pDeadline}T23:59:59Z`).toISOString(),
        source: 'Official Career Site (Admin Verified)',
      });
      setShowPost(false);
      setPCompany('');
      setPTitle('');
      setPStipend('');
      setPSkills('');
      setPUrl('');
      setPDesc('');
      toastSuccess('Verified opportunity published!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to publish opportunity.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleSave = async (id: number) => {
    try {
      const res = await opportunityService.toggleSave(id);
      toastSuccess(res.is_saved ? 'Saved to shortlist' : 'Removed from shortlist');
      loadData();
    } catch {
      toastError('Could not update bookmark.');
    }
  };

  const handleTrack = async (id: number, status: string) => {
    try {
      await opportunityService.track(id, status);
      toastSuccess(`Status updated to ${status}`);
      loadData();
    } catch {
      toastError('Failed to update application status.');
    }
  };

  const displayedList = tab === 'saved' ? saved : items;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <Briefcase className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Universal Opportunity Hub</h1>
          </div>
          <p className="text-sm text-slate-400">
            Only <strong className="text-slate-200">verified & currently available</strong> roles from official career sites, live job feeds, and recurring programs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            isLoading={verifying}
            leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
            onClick={handleVerifyActive}
          >
            Verify Active Links
          </Button>
          <Button
            variant="outline"
            size="sm"
            isLoading={syncing}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={handleSyncLive}
          >
            Sync Live Jobs
          </Button>
          {isAdminOrStaff && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setShowPost(true)}
            >
              Post Verified Job
            </Button>
          )}
        </div>
      </div>

      {/* Live Verification Status Bar */}
      {(verifying || verifyReport) && (
        <div className="px-4 py-2.5 rounded-xl bg-white border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs">
          {verifying ? (
            <div className="flex items-center gap-2 text-brand-400 font-semibold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Checking live HTTP status &amp; deadlines across all verified job links...
            </div>
          ) : verifyReport ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold text-slate-100">
                  Link Verification Report:
                </span>
                <Badge variant="success">{verifyReport.active} Active</Badge>
                <Badge variant={verifyReport.expired_removed > 0 ? 'danger' : 'outline'}>
                  {verifyReport.expired_removed} Expired Removed
                </Badge>
                {verifyReport.unchecked > 0 && (
                  <Badge variant="warning">{verifyReport.unchecked} Unchecked</Badge>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                Last checked: {new Date(verifyReport.verified_at).toLocaleString()}
              </span>
            </>
          ) : null}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex gap-2">
          {[
            { id: 'explore', label: `Verified Open (${items.length})` },
            { id: 'saved', label: `Saved (${saved.length})` },
            { id: 'pipeline', label: `Pipeline (${apps.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === t.id ? 'bg-brand-400 text-white font-semibold' : 'bg-white text-slate-400 hover:text-slate-100 border border-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'explore' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company, role, skill..."
                className="rounded-xl bg-white border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="all">All Categories</option>
              <option value="internship">Internships</option>
              <option value="job">Full-Time Jobs</option>
              <option value="hackathon">Hackathons</option>
              <option value="competition">Competitions</option>
              <option value="research">Research</option>
              <option value="scholarship">Scholarships</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
              Verified Only
            </label>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : tab === 'pipeline' ? (
        apps.length === 0 ? (
          <Card><CardContent className="p-10 text-center text-sm text-slate-400">Track any verified opportunity to manage your application pipeline here.</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {apps.map((a) => (
              <Card key={a.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{a.opportunity.job_title}</h3>
                    <p className="text-xs text-slate-400">{a.opportunity.company_name} • {a.opportunity.location}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={a.status}
                      onChange={(e) => handleTrack(a.opportunity_id, e.target.value)}
                      className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <a href={a.opportunity.application_url} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:text-brand-400">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : displayedList.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-300 font-semibold">No opportunities match your filters.</p>
            <Button variant="primary" size="sm" isLoading={syncing} leftIcon={<RefreshCw className="w-3.5 h-3.5" />} onClick={handleSyncLive}>
              Sync Live Verified Jobs
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedList.map((opp) => (
            <Card key={opp.id} hoverEffect>
              <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="brand" className="capitalize">{opp.category}</Badge>
                      {opp.verification_status === 'verified' && (
                        <Badge variant="success">
                          <ShieldCheck className="w-3 h-3 mr-1 inline" /> Verified
                        </Badge>
                      )}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-950 border border-slate-800 text-slate-400">
                        <Globe className="w-2.5 h-2.5" /> {opp.source}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSave(opp.id)}
                      className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                        opp.is_saved ? 'bg-brand-50 border-brand-800 text-brand-400' : 'border-slate-800 text-slate-400 hover:text-brand-400'
                      }`}
                      aria-label="Save opportunity"
                    >
                      <Bookmark className="w-4 h-4" fill={opp.is_saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{opp.job_title}</h3>
                    <p className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="font-semibold text-slate-300">{opp.company_name}</span>
                      <span>•</span>
                      <MapPin className="w-3 h-3" /> {opp.location}
                    </p>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">{opp.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {opp.required_skills.slice(0, 5).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full text-[10px] bg-slate-950 border border-slate-800 text-slate-300">{s}</span>
                    ))}
                  </div>
                  {opp.prize_or_stipend && (
                    <p className="text-xs font-semibold text-emerald-600">{opp.prize_or_stipend}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <select
                    value={opp.application_status || ''}
                    onChange={(e) => e.target.value && handleTrack(opp.id, e.target.value)}
                    className="rounded-lg bg-white border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="">Track status...</option>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <a href={opp.application_url} target="_blank" rel="noreferrer">
                    <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                      Apply Official
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Admin / Staff Post Verified Opportunity Modal */}
      <Modal
        isOpen={showPost}
        onClose={() => setShowPost(false)}
        size="lg"
        title="Post Verified Opportunity"
        description="Published immediately as verified for all students."
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowPost(false)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={savingPost} onClick={handlePostOpportunity}>Publish Verified Job</Button>
          </div>
        }
      >
        <form onSubmit={handlePostOpportunity} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Company Name" required value={pCompany} onChange={(e) => setPCompany(e.target.value)} placeholder="e.g., Razorpay" />
            <Input label="Job / Internship Title" required value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="e.g., Backend Engineer Intern" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
              <select value={pCategory} onChange={(e) => setPCategory(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                <option value="internship">Internship</option>
                <option value="job">Full-Time Job</option>
                <option value="hackathon">Hackathon</option>
                <option value="competition">Competition</option>
                <option value="research">Research</option>
                <option value="scholarship">Scholarship</option>
              </select>
            </div>
            <Input label="Location" value={pLocation} onChange={(e) => setPLocation(e.target.value)} />
            <Input label="Deadline" type="date" value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Official Career URL (https://)" required value={pUrl} onChange={(e) => setPUrl(e.target.value)} placeholder="https://careers.company.com/..." />
            <Input label="Stipend / CTC (Optional)" value={pStipend} onChange={(e) => setPStipend(e.target.value)} placeholder="e.g., ₹50,000/month or 18 LPA" />
          </div>
          <Input label="Skills (comma separated)" value={pSkills} onChange={(e) => setPSkills(e.target.value)} placeholder="DSA, Python, React, SQL" />
          <textarea
            value={pDesc}
            onChange={(e) => setPDesc(e.target.value)}
            rows={3}
            placeholder="Role summary, eligibility, and application notes..."
            className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100"
          />
        </form>
      </Modal>
    </div>
  );
};
