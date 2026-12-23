import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CalendarRange,
  ClipboardCheck,
  Code2,
  FileText,
  LayoutDashboard,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  Users,
  Video,
  Wrench,
  X,
  ArrowRight,
  Loader2,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  codingService,
  marketplaceService,
  opportunityService,
  studyAssistantService,
} from '../../services/platformService';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  href: string;
  icon: React.FC<{ className?: string }>;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const isAdminOrStaff = user?.role === 'admin' || user?.role === 'campus_staff';

  const pages = useMemo<SearchResultItem[]>(() => {
    const base: SearchResultItem[] = [
      { id: 'nav-dashboard', group: 'Pages', title: 'Placement Dashboard', subtitle: 'Overview & readiness metrics', href: '/dashboard', icon: LayoutDashboard },
      { id: 'nav-assessments', group: 'Pages', title: 'Diagnostic Assessments', subtitle: 'Timed tests across 6 CS subjects', href: '/assessments', icon: ClipboardCheck },
      { id: 'nav-study-plan', group: 'Pages', title: 'Deterministic Study Plan', subtitle: 'Daily adaptive preparation roadmap', href: '/study-plan', icon: CalendarRange },
      { id: 'nav-coding', group: 'Pages', title: 'DSA Coding Practice', subtitle: 'Interactive Python sandbox & submissions', href: '/coding', icon: Code2 },
      { id: 'nav-resume', group: 'Pages', title: 'ATS Resume Rubric', subtitle: 'PDF upload & role keyword scoring', href: '/resume', icon: FileText },
      { id: 'nav-interviews', group: 'Pages', title: 'Mock Interviews', subtitle: 'Technical & STAR behavioral drills', href: '/mock-interviews', icon: Video },
      { id: 'nav-assistant', group: 'Pages', title: 'AI Study Assistant', subtitle: 'Lecture notes, flashcards, MCQs & Q&A', href: '/study-assistant', icon: Sparkles },
      { id: 'nav-opportunities', group: 'Pages', title: 'Opportunity Hub', subtitle: 'Internships, jobs, hackathons & tracker', href: '/opportunities', icon: Briefcase },
      { id: 'nav-marketplace', group: 'Pages', title: 'Campus Marketplace', subtitle: 'Buy & sell books, calculators & gear', href: '/marketplace', icon: ShoppingBag },
      { id: 'nav-community', group: 'Pages', title: 'Campus Community', subtitle: 'Clubs, project showcases & team finder', href: '/community', icon: Users },
      { id: 'nav-hostel', group: 'Pages', title: 'Hostel & Facilities', subtitle: 'Report & track maintenance tickets', href: '/hostel', icon: Wrench },
      { id: 'nav-profile', group: 'Pages', title: 'Student Profile & Settings', subtitle: 'Academics, skills, campus & password', href: '/profile', icon: User },
    ];
    if (isAdminOrStaff) {
      base.push({
        id: 'nav-admin',
        group: 'Pages',
        title: 'Admin Console',
        subtitle: 'Users, moderation, opportunities & questions',
        href: '/admin',
        icon: ShieldCheck,
      });
    }
    return base;
  }, [isAdminOrStaff]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setLiveResults([]);
    setActiveIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setLiveResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const handle = setTimeout(async () => {
      setLoading(true);
      const qLower = q.toLowerCase();
      try {
        const [opps, items, problems, notes] = await Promise.all([
          opportunityService.list({ search: q }).catch(() => []),
          marketplaceService.list({ search: q, scope: 'all' }).catch(() => []),
          codingService.listProblems({ search: q }).catch(() => []),
          studyAssistantService.listNotes().catch(() => []),
        ]);
        if (cancelled) return;

        const next: SearchResultItem[] = [];
        opps.slice(0, 4).forEach((o) => {
          next.push({
            id: `opp-${o.id}`,
            group: 'Opportunities',
            title: o.job_title,
            subtitle: `${o.company_name} • ${o.location}`,
            href: '/opportunities',
            icon: Briefcase,
          });
        });
        items.slice(0, 4).forEach((it) => {
          next.push({
            id: `mkt-${it.id}`,
            group: 'Marketplace',
            title: it.title,
            subtitle: `₹${Number(it.price).toLocaleString('en-IN')} • ${it.campus_name}`,
            href: '/marketplace',
            icon: ShoppingBag,
          });
        });
        problems.slice(0, 4).forEach((p) => {
          next.push({
            id: `cod-${p.id}`,
            group: 'Coding Problems',
            title: p.title,
            subtitle: `${p.difficulty} • ${p.topic}`,
            href: '/coding',
            icon: Code2,
          });
        });
        notes
          .filter((n) => n.title.toLowerCase().includes(qLower) || n.subject.toLowerCase().includes(qLower))
          .slice(0, 4)
          .forEach((n) => {
            next.push({
              id: `note-${n.id}`,
              group: 'Lecture Notes',
              title: n.title,
              subtitle: `${n.subject} • ${n.summary_count} summaries`,
              href: '/study-assistant',
              icon: BookOpen,
            });
          });

        setLiveResults(next);
        setActiveIndex(0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [isOpen, query]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages.slice(0, 8);
    return pages.filter(
      (p) => p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
    );
  }, [pages, query]);

  const allResults = useMemo(
    () => [...filteredPages, ...liveResults],
    [filteredPages, liveResults]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, SearchResultItem[]>();
    allResults.forEach((r) => {
      const list = map.get(r.group) || [];
      list.push(r);
      map.set(r.group, list);
    });
    return Array.from(map.entries());
  }, [allResults]);

  const handleSelect = (item: SearchResultItem) => {
    onClose();
    navigate(item.href);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (allResults.length ? (prev + 1) % allResults.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (allResults.length ? (prev - 1 + allResults.length) % allResults.length : 0));
      } else if (e.key === 'Enter' && allResults[activeIndex]) {
        e.preventDefault();
        handleSelect(allResults[activeIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, allResults, activeIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  let flatIdx = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white border border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
          <Search className="w-4 h-4 text-brand-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search pages, opportunities, marketplace items, coding problems, notes..."
            className="flex-1 text-sm text-slate-100 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-brand-400 animate-spin shrink-0" />}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-950"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto sidebar-scroll p-2 space-y-3">
          {allResults.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {loading ? 'Searching across PlacementPilot...' : `No matches found for "${query}".`}
            </div>
          ) : (
            grouped.map(([group, items]) => (
              <div key={group}>
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    flatIdx += 1;
                    const isActive = flatIdx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item)}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                          isActive
                            ? 'bg-brand-50 text-brand-400'
                            : 'text-slate-200 hover:bg-slate-950'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                              isActive
                                ? 'bg-white border-brand-800 text-brand-400'
                                : 'bg-slate-950 border-slate-800 text-slate-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{item.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                          </div>
                        </div>
                        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-brand-400' : 'text-slate-500'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-slate-800 bg-slate-950 text-[10px] text-slate-400">
          <div className="flex items-center gap-3">
            <span><kbd className="px-1 py-0.5 rounded bg-white border border-slate-800 font-mono">↑↓</kbd> navigate</span>
            <span><kbd className="px-1 py-0.5 rounded bg-white border border-slate-800 font-mono">Enter</kbd> open</span>
            <span><kbd className="px-1 py-0.5 rounded bg-white border border-slate-800 font-mono">Esc</kbd> close</span>
          </div>
          <span>{allResults.length} results</span>
        </div>
      </div>
    </div>
  );
};
