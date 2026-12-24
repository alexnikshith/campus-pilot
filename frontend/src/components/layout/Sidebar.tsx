import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  LayoutDashboard,
  ClipboardCheck,
  CalendarRange,
  Code2,
  FileText,
  Video,
  Briefcase,
  ShoppingBag,
  Users,
  Wrench,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Building2,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  className,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const placementLinks = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Diagnostic Assessments', href: '/assessments', icon: ClipboardCheck },
    { name: 'Deterministic Study Plan', href: '/study-plan', icon: CalendarRange },
    { name: 'DSA Coding Practice', href: '/coding', icon: Code2 },
    { name: 'Resume ATS Analysis', href: '/resume', icon: FileText },
    { name: 'Mock Interviews', href: '/mock-interviews', icon: Video },
  ];

  const campusPillarLinks = [
    { name: 'AI Study Assistant', href: '/study-assistant', icon: Sparkles, badge: 'AI' },
    { name: 'Opportunity Hub', href: '/opportunities', icon: Briefcase },
    { name: 'Campus Marketplace', href: '/marketplace', icon: ShoppingBag },
    { name: 'Campus Community', href: '/community', icon: Users },
    { name: 'Hostel & Facilities', href: '/hostel', icon: Wrench },
  ];

  const formatCampus = (name?: string) => {
    if (!name) return 'Apex Institute of Technology';
    return name.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
  };

  const linkClass = (isActive: boolean) =>
    cn(
      'group relative flex items-center rounded-lg text-[12.5px] font-medium transition-all duration-150',
      isCollapsed ? 'w-10 h-10 mx-auto justify-center px-0' : 'gap-2.5 px-3 py-[7px]',
      isActive
        ? isCollapsed
          ? 'bg-brand-50 text-brand-400 font-semibold ring-1 ring-brand-800 shadow-xs'
          : 'bg-brand-50 text-brand-400 font-semibold before:content-[""] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-brand-400'
        : 'text-slate-300 hover:text-brand-400 hover:bg-slate-950'
    );

  return (
    <aside
      className={cn(
        'relative flex flex-col h-screen border-r border-slate-800 bg-white transition-all duration-300 z-30 select-none shrink-0',
        isCollapsed ? 'w-[72px]' : 'w-64 lg:w-[268px]',
        className
      )}
    >
      {/* Floating Edge Collapse Toggle — sits cleanly on the header divider */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="absolute -right-3 top-[52px] w-6 h-6 rounded-full bg-white border border-slate-700 shadow-md flex items-center justify-center text-slate-400 hover:text-brand-400 hover:border-brand-400 transition-colors focus:outline-none z-40"
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* 1. Brand Header */}
      <button
        type="button"
        onClick={() => navigate('/dashboard')}
        className={cn(
          'flex items-center h-16 border-b border-slate-800 shrink-0 text-left focus:outline-none hover:bg-slate-950/60 transition-colors',
          isCollapsed ? 'justify-center px-0' : 'px-4 gap-3'
        )}
        title="Go to Dashboard"
      >
        <div className="relative w-9 h-9 rounded-xl bg-brand-400 flex items-center justify-center shrink-0 shadow-sm">
          <GraduationCap className="w-5 h-5 text-white" />
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border-2 border-white" />
        </div>
        {!isCollapsed && (
          <div className="min-w-0 truncate">
            <span className="text-[17px] font-extrabold tracking-tight text-slate-100 leading-none">
              Placement<span className="text-brand-400">Pilot</span>
            </span>
            <span className="block text-[9.5px] uppercase font-bold tracking-[0.14em] text-slate-400 mt-1">
              Campus Super-App
            </span>
          </div>
        )}
      </button>

      {/* 2. Campus Affiliation Card */}
      {!isCollapsed && (
        <div className="mx-3 mt-2.5 mb-0.5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 border-l-[3px] border-l-brand-400 shrink-0">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-3.5 h-3.5 text-brand-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-semibold text-slate-100 truncate capitalize" title={formatCampus(user?.campus_name)}>
                {formatCampus(user?.campus_name)}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] text-slate-400 font-medium capitalize">
                  {user?.role ? user.role.replace('_', ' ') : 'Student'} Scope
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Navigation Links List (compact so all 12 items fit cleanly without clipping) */}
      <div className="flex-1 overflow-y-auto sidebar-scroll px-2.5 py-2.5 space-y-3">
        {/* Placement Preparation Engine */}
        <div>
          {!isCollapsed && (
            <h4 className="px-3 mb-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Placement Preparation
            </h4>
          )}
          <nav className="space-y-0.5">
            {placementLinks.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) => linkClass(isActive)}
                title={isCollapsed ? item.name : undefined}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.name}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        {isCollapsed && <div className="h-px bg-slate-800 mx-2" />}

        {/* 5 Campus Pillars */}
        <div>
          {!isCollapsed && (
            <h4 className="px-3 mb-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Campus Ecosystem
            </h4>
          )}
          <nav className="space-y-0.5">
            {campusPillarLinks.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) =>
                  cn(linkClass(isActive), !isCollapsed && 'justify-between')
                }
                title={isCollapsed ? item.name : undefined}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <item.icon className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </div>
                {!isCollapsed && item.badge && (
                  <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-brand-50 text-brand-400 border border-brand-800 shrink-0">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {(user?.role === 'admin' || user?.role === 'campus_staff') && (
          <>
            {isCollapsed && <div className="h-px bg-slate-800 mx-2" />}
            <div>
              {!isCollapsed && (
                <h4 className="px-3 mb-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Administration
                </h4>
              )}
              <nav className="space-y-0.5">
                <NavLink
                  to="/admin"
                  className={({ isActive }) => linkClass(isActive)}
                  title={isCollapsed ? 'Admin Console' : undefined}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">Admin Console</span>}
                </NavLink>
              </nav>
            </div>
          </>
        )}
      </div>

      {/* 4. User Profile Footer */}
      <div className="p-2.5 border-t border-slate-800 bg-slate-950/90 shrink-0">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="w-9 h-9 rounded-xl bg-brand-400 text-white shadow-sm flex items-center justify-center font-bold text-xs hover:bg-brand-500 transition-colors"
              title={`${user?.full_name || 'Student'} — View Profile`}
              aria-label="Open profile"
            >
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
              title="Sign Out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white border border-slate-800 shadow-xs hover:border-brand-300 transition-colors">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus:outline-none"
              title="View Academic Profile"
            >
              <div className="relative w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center font-bold text-xs shrink-0">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-100 truncate leading-tight">
                  {user?.full_name || 'Campus Student'}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">{user?.email || 'student@campus.edu'}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
