import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ClipboardCheck,
  CalendarRange,
  Code2,
  FileText,
  Video,
  Briefcase,
  ShoppingBag,
  Users,
  Wrench,
  ArrowRight,
  TrendingUp,
  Target,
  CheckCircle2,
  Clock,
  AlertCircle,
  Megaphone,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Badge } from '../components/ui';
import profileService from '../services/profileService';
import { dashboardService, LiveNotificationRecord, notificationService } from '../services/platformService';
import { ProfileCompletenessBreakdown } from '../types';
import { DashboardSummaryRecord } from '../types/platform';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [completeness, setCompleteness] = useState<ProfileCompletenessBreakdown | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryRecord | null>(null);
  const [announcements, setAnnouncements] = useState<LiveNotificationRecord[]>([]);
  const [dismissedIds, setDismissedIds] = useState<number[]>(() => {
    try {
      const raw = sessionStorage.getItem('cp_dismissed_announcements');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    profileService
      .getCompleteness()
      .then(setCompleteness)
      .catch(() => {
        // Silent fail on dashboard if network is offline
      });
    dashboardService
      .getSummary()
      .then(setSummary)
      .catch(() => {
        // Silent fail on dashboard if network is offline
      });
    notificationService
      .list()
      .then((res) => {
        const onlyAnnouncements = (res.notifications || []).filter((n) => n.type === 'announcement');
        setAnnouncements(onlyAnnouncements.slice(0, 3));
      })
      .catch(() => {
        // Silent fail
      });
  }, []);

  const handleDismissAnnouncement = (id: number) => {
    setDismissedIds((prev) => {
      const next = [...prev, id];
      try {
        sessionStorage.setItem('cp_dismissed_announcements', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const visibleAnnouncements = announcements.filter((a) => !dismissedIds.includes(a.id));

  const placementModules = [
    {
      title: 'Diagnostic Assessments',
      desc: 'Evaluate readiness across Data Structures, Algorithms, DBMS, OS, Networks, and Aptitude.',
      icon: ClipboardCheck,
      href: '/assessments',
      color: 'from-brand-400 to-amber-500',
      action: 'Start Diagnostic',
    },
    {
      title: 'Deterministic Study Plan',
      desc: 'Algorithmically mapped daily tasks and weekly schedules targeting your assessment gaps.',
      icon: CalendarRange,
      href: '/study-plan',
      color: 'from-brand-300 to-brand-500',
      action: 'View Roadmap',
    },
    {
      title: 'DSA Coding Sandbox',
      desc: 'Curated technical interview coding problems with browser editor and sandboxed runner.',
      icon: Code2,
      href: '/coding',
      color: 'from-brand-500 to-amber-600',
      action: 'Practice DSA',
    },
    {
      title: 'ATS Resume Rubric',
      desc: 'Upload your PDF resume for instant keyword matching, parsing, and placement score.',
      icon: FileText,
      href: '/resume',
      color: 'from-amber-400 to-brand-600',
      action: 'Analyze Resume',
    },
    {
      title: 'Mock Interview Simulator',
      desc: 'Technical and behavioral interview practice with structured scoring rubrics and feedback.',
      icon: Video,
      href: '/mock-interviews',
      color: 'from-brand-400 to-amber-500',
      action: 'Start Interview',
    },
  ];

  const campusPillars = [
    {
      title: 'AI Study Assistant',
      desc: 'Upload lecture PDFs for instant summaries, flashcards, and grounded MCQs.',
      icon: Sparkles,
      href: '/study-assistant',
      badge: 'Feature 1',
    },
    {
      title: 'Opportunity Hub',
      desc: 'Verified off-campus & on-campus jobs, hackathons, and personal application tracker.',
      icon: Briefcase,
      href: '/opportunities',
      badge: 'Feature 2',
    },
    {
      title: 'Campus Marketplace',
      desc: 'Peer-to-peer textbook, calculator, lab kit, and tutoring exchange with verified peers.',
      icon: ShoppingBag,
      href: '/marketplace',
      badge: 'Feature 3',
    },
    {
      title: 'Campus Community',
      desc: 'Technical clubs, hackathon teammate matchmaking, and project showcase feeds.',
      icon: Users,
      href: '/community',
      badge: 'Feature 4',
    },
    {
      title: 'Hostel Services',
      desc: 'Report and track maintenance tickets (water, power, WiFi) with campus staff.',
      icon: Wrench,
      href: '/hostel',
      badge: 'Feature 5',
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Pinned Campus Announcements from Admin Broadcasts */}
      {visibleAnnouncements.length > 0 && (
        <div className="space-y-2.5">
          {visibleAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="rounded-xl bg-amber-50 border border-amber-300 border-l-4 border-l-brand-400 p-4 flex items-start justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-400 border border-brand-800">
                      Campus Announcement
                    </span>
                    <span className="text-[11px] text-slate-400">
                      by {ann.actor_name} • {new Date(ann.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-100 mt-1">{ann.title}</p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{ann.message}</p>
                  {ann.link && ann.link !== '/dashboard' && (
                    <button
                      type="button"
                      onClick={() => navigate(ann.link)}
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:underline"
                    >
                      Open link <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDismissAnnouncement(ann.id)}
                className="p-1 text-slate-400 hover:text-slate-100 rounded-lg shrink-0"
                aria-label="Dismiss announcement"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 1. Hero Welcome & Readiness Overview */}
      <div className="relative overflow-hidden rounded-xl bg-white border border-slate-800 border-t-4 border-t-brand-400 shadow-sm p-6 sm:p-8">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-800 text-xs font-semibold text-brand-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Campus Scoped: {user?.campus_name || 'Apex Institute of Technology'}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-100 tracking-tight">
            Welcome back, <span className="text-brand-400">{user?.full_name?.split(' ')[0] || 'Student'}</span>!
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Your placement readiness journey is active. Take your diagnostic assessments to generate a personalized daily roadmap and unlock verified campus opportunities.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              onClick={() => navigate('/assessments')}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Take Assessment
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/study-plan')}
            >
              Today&apos;s Study Tasks
            </Button>
          </div>
        </div>
      </div>

      {/* Profile Completeness Alert (if incomplete) */}
      {completeness && completeness.total_percentage < 100 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900 border border-brand-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-100">
                Placement Profile is {completeness.total_percentage}% Complete
              </p>
              <p className="text-xs text-slate-400">
                {completeness.next_step_recommendation}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/profile')}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Complete Profile
          </Button>
        </div>
      )}

      {/* 2. Key Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hoverEffect>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Readiness Score</p>
              <h3 className="text-2xl font-bold text-slate-100">{summary ? `${summary.avg_readiness_pct}%` : '—'}</h3>
              <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> {summary?.focus_subject || 'Take diagnostic'}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
              <Target className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Assessments Taken</p>
              <h3 className="text-2xl font-bold text-slate-100">{summary ? summary.assessments_completed : '—'}</h3>
              <p className="text-[11px] text-slate-400">Core Technical Subjects</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
              <ClipboardCheck className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Study Progress</p>
              <h3 className="text-2xl font-bold text-slate-100">{summary ? `${summary.study_plan_completion_pct}%` : '—'}</h3>
              <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {summary ? `${summary.study_tasks_pending} tasks remaining` : 'Generate roadmap'}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ATS & Apps</p>
              <h3 className="text-lg font-bold text-slate-100 truncate max-w-[140px]">{summary ? `${summary.latest_ats_score}/100` : '—'}</h3>
              <p className="text-[11px] text-brand-400">{summary ? `${summary.active_applications_count} tracked apps` : 'Upload resume'}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
              <Briefcase className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Core Placement Preparation Modules */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-100 tracking-tight">
              Placement Preparation Engine
            </h2>
            <p className="text-xs text-slate-400">
              Complete diagnostic evaluations, practice coding, and optimize your resume.
            </p>
          </div>
          <Badge variant="brand">Engine Active</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {placementModules.map((module) => (
            <Card key={module.title} hoverEffect className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-400 flex items-center justify-center text-white">
                    <module.icon className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base">{module.title}</CardTitle>
                </div>
                <CardDescription className="pt-2 text-xs">{module.desc}</CardDescription>
              </CardHeader>
              <div className="p-6 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-between"
                  onClick={() => navigate(module.href)}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  {module.action}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* 4. The 5 Campus Super-App Pillars */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-100 tracking-tight">
              Campus Super-App Ecosystem
            </h2>
            <p className="text-xs text-slate-400">
              Everyday engineering college life: AI lecture notes, opportunities, marketplace, and hostel services.
            </p>
          </div>
          <Badge variant="success">Single-Campus Scoped</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {campusPillars.map((pillar) => (
            <Card
              key={pillar.title}
              hoverEffect
              className="cursor-pointer group flex flex-col justify-between p-4"
              onClick={() => navigate(pillar.href)}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center text-brand-400 group-hover:scale-110 transition-transform">
                    <pillar.icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-full">
                    {pillar.badge}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-100 group-hover:text-brand-300 transition-colors">
                  {pillar.title}
                </h3>
                <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-3">
                  {pillar.desc}
                </p>
              </div>
              <div className="pt-3 flex items-center text-xs font-semibold text-brand-400 gap-1">
                <span>Explore</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
