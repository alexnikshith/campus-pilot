import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, Briefcase, ExternalLink, MapPin, Search, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { opportunityService } from '../services/platformService';
import { ApplicationTrackingRecord, OpportunityRecord } from '../types/platform';

const STATUS_OPTIONS = ['Interested', 'Applied', 'Shortlisted', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

export const OpportunitiesPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [tab, setTab] = useState<'explore' | 'saved' | 'pipeline'>('explore');
  const [items, setItems] = useState<OpportunityRecord[]>([]);
  const [saved, setSaved] = useState<OpportunityRecord[]>([]);
  const [apps, setApps] = useState<ApplicationTrackingRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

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
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
            <Briefcase className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Universal Opportunity Hub</h1>
        </div>
        <p className="text-sm text-slate-400">
          Verified internships, jobs, hackathons, research fellowships, and your personal application pipeline.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex gap-2">
          {[
            { id: 'explore', label: `Explore (${items.length})` },
            { id: 'saved', label: `Saved (${saved.length})` },
            { id: 'pipeline', label: `Pipeline (${apps.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === t.id ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'explore' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roles, skills..."
                className="rounded-xl bg-slate-900 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs text-slate-100"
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
          <Card><CardContent className="p-10 text-center text-sm text-slate-400">Track any opportunity to manage your application pipeline here.</CardContent></Card>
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
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <a href={a.opportunity.application_url} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : displayedList.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-slate-400">No opportunities match your filters.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedList.map((opp) => (
            <Card key={opp.id} hoverEffect>
              <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="brand" className="capitalize">{opp.category}</Badge>
                      {opp.verification_status === 'verified' && (
                        <Badge variant="success">
                          <ShieldCheck className="w-3 h-3 mr-1 inline" /> Verified
                        </Badge>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSave(opp.id)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        opp.is_saved ? 'bg-brand-500/20 border-brand-500/40 text-brand-400' : 'border-slate-800 text-slate-500 hover:text-slate-100'
                      }`}
                      aria-label="Save opportunity"
                    >
                      <Bookmark className="w-4 h-4" fill={opp.is_saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{opp.job_title}</h3>
                    <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{opp.company_name}</span> • <MapPin className="w-3 h-3" /> {opp.location}
                    </p>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2">{opp.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {opp.required_skills.slice(0, 5).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">{s}</span>
                    ))}
                  </div>
                  {opp.prize_or_stipend && (
                    <p className="text-xs font-semibold text-emerald-400">{opp.prize_or_stipend}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <select
                    value={opp.application_status || ''}
                    onChange={(e) => e.target.value && handleTrack(opp.id, e.target.value)}
                    className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="">Track status...</option>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <a href={opp.application_url} target="_blank" rel="noreferrer">
                    <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                      Apply
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
