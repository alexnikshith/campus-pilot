import React, { useEffect, useState } from 'react';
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
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Building2,
  GraduationCap,
  ShieldCheck,
  Download,
  PackageSearch,
  CalendarDays,
  MessageSquare,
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
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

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
    { name: 'Lost & Found', href: '/lost-found', icon: PackageSearch },
    { name: 'Events Calendar', href: '/calendar', icon: CalendarDays },
    { name: 'Direct Messages', href: '/messages', icon: MessageSquare },
    { name: 'Hostel & Facilities', href: '/hostel', icon: Wrench },
  ];

  const formatCampus = (name?: string) => {
    if (!name) return 'Apex Institute of Technology';
    return name.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
  };

  const roleLabel = user?.role ? user.role.replace('_', ' ') : 'Student';

  const linkClass = (isActive: boolean) =>
    cn(
      'group flex items-center rounded-lg text-[13px] font-medium transition-all duration-150',
      isCollapsed ? 'w-10 h-10 mx-auto justify-center px-0' : 'gap-2.5 px-3 py-2',
      isActive
        ? 'bg-brand-400 text-white font-semibold shadow-sm'
        : 'text-slate-300 hover:text-brand-400 hover:bg-slate-950'
    );

  return (
    <aside
      className={cn(
        'relative flex flex-col h-screen border-r border-slate-800 bg-white transition-all duration-300 z-30 select-none shrink-0',
        isCollapsed ? 'w-[72px]' : 'w-64 lg:w-[272px]',
        className
      )}
    >
      {/* 1. Brand Header — clean aligned row with integrated collapse toggle */}
      <div
        className={cn(
          'flex items-center h-16 border-b border-slate-800 shrink-0',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4 gap-2'
        )}
      >
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={cn(
            'flex items-center min-w-0 text-left focus:outline-none group rounded-lg transition-colors',
            isCollapsed ? 'justify-center' : 'gap-2.5 flex-1 py-1 -ml-1 px-1 hover:bg-slate-950/70'
          )}
          title="Refresh page"
        >
          <div className="relative w-9 h-9 rounded-xl bg-brand-400 flex items-center justify-center shrink-0 shadow-sm group-hover:bg-brand-500 transition-colors">
            <GraduationCap className="w-5 h-5 text-white" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border-2 border-white" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 truncate">
              <span className="block text-[17px] font-extrabold tracking-tight text-slate-100 leading-none">
                Campus<span className="text-brand-400">Pilot</span>
              </span>
              <span className="block text-[9.5px] uppercase font-bold tracking-[0.14em] text-slate-400 mt-1">
                Campus Super-App
              </span>
            </div>
          )}
        </button>

        {!isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-brand-400 hover:bg-slate-950 transition-colors focus:outline-none shrink-0"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed — neatly placed below brand mark */}
      {isCollapsed && (
        <div className="flex justify-center py-2 border-b border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-brand-400 hover:bg-slate-950 transition-colors focus:outline-none"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Campus Affiliation Card */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800">
            <div className="w-7 h-7 rounded-lg bg-white border border-slate-800 flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5 text-brand-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="text-[11.5px] font-semibold text-slate-100 truncate capitalize leading-tight"
                title={formatCampus(user?.campus_name)}
              >
                {formatCampus(user?.campus_name)}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[10px] font-medium text-slate-400 capitalize truncate">
                  {roleLabel} Scope
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Navigation Links */}
      <div className="flex-1 overflow-y-auto sidebar-scroll px-3 py-2.5 space-y-4">
        {/* Placement Preparation */}
        <div>
          {!isCollapsed && (
            <h4 className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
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
                {({ isActive }) => (
                  <>
                    <item.icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-400'
                      )}
                    />
                    {!isCollapsed && <span className="truncate">{item.name}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {isCollapsed && <div className="h-px bg-slate-800 mx-2" />}

        {/* Campus Ecosystem */}
        <div>
          {!isCollapsed && (
            <h4 className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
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
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <item.icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition-colors',
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-400'
                        )}
                      />
                      {!isCollapsed && <span className="truncate">{item.name}</span>}
                    </div>
                    {!isCollapsed && item.badge && (
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded-md text-[9px] font-bold shrink-0',
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-brand-50 text-brand-400 border border-brand-800'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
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
                <h4 className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Administration
                </h4>
              )}
              <nav className="space-y-0.5">
                <NavLink
                  to="/admin"
                  className={({ isActive }) => linkClass(isActive)}
                  title={isCollapsed ? 'Admin Console' : undefined}
                >
                  {({ isActive }) => (
                    <>
                      <ShieldCheck
                        className={cn(
                          'w-4 h-4 shrink-0 transition-colors',
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-400'
                        )}
                      />
                      {!isCollapsed && <span className="truncate">Admin Console</span>}
                    </>
                  )}
                </NavLink>
              </nav>
            </div>
          </>
        )}
      </div>

      {/* Optional Install App CTA (shows when Brave/Chrome/Edge marks app installable) */}
      {installPrompt && (
        <div className="px-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={handleInstallApp}
            className={cn(
              'w-full flex items-center justify-center gap-2 rounded-xl bg-brand-50 border border-brand-300 text-brand-400 hover:bg-brand-400 hover:text-white transition-colors font-semibold text-xs shadow-xs',
              isCollapsed ? 'h-9 px-0' : 'py-2 px-3'
            )}
            title="Install CampusPilot as a Desktop/Mobile App"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            {!isCollapsed && <span>Install App</span>}
          </button>
        </div>
      )}

      {/* 4. User Profile Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/70 shrink-0">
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
          <div className="flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-800 shadow-xs">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus:outline-none group"
              title="View Academic Profile"
            >
              <div className="relative w-8 h-8 rounded-lg bg-brand-400 text-white flex items-center justify-center font-bold text-xs shrink-0">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-100 truncate leading-tight group-hover:text-brand-400 transition-colors">
                  {user?.full_name || 'Campus Student'}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {user?.email || 'student@campus.edu'}
                </p>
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
