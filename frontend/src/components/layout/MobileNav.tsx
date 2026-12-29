import React, { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  X,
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
  GraduationCap,
  Sparkles,
  ShieldCheck,
  User,
  LogOut,
  PackageSearch,
  CalendarDays,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const placementLinks = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Diagnostic Assessments', href: '/assessments', icon: ClipboardCheck },
    { name: 'Study Plan', href: '/study-plan', icon: CalendarRange },
    { name: 'DSA Coding Practice', href: '/coding', icon: Code2 },
    { name: 'Resume ATS Analysis', href: '/resume', icon: FileText },
    { name: 'Mock Interviews', href: '/mock-interviews', icon: Video },
  ];

  const campusPillarLinks = [
    { name: 'AI Study Assistant', href: '/study-assistant', icon: Sparkles },
    { name: 'Opportunity Hub', href: '/opportunities', icon: Briefcase },
    { name: 'Campus Marketplace', href: '/marketplace', icon: ShoppingBag },
    { name: 'Campus Community', href: '/community', icon: Users },
    { name: 'Lost & Found', href: '/lost-found', icon: PackageSearch },
    { name: 'Events Calendar', href: '/calendar', icon: CalendarDays },
    { name: 'Direct Messages', href: '/messages', icon: MessageSquare },
    { name: 'Hostel & Facilities', href: '/hostel', icon: Wrench },
  ];

  const linkClass = (isActive: boolean) =>
    cn(
      'relative flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors',
      isActive
        ? 'bg-brand-50 text-brand-400 font-semibold before:content-[""] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-brand-400'
        : 'text-slate-300 hover:text-brand-400 hover:bg-brand-50/70'
    );

  const handleLogout = () => {
    onClose();
    logout();
    navigate('/login');
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        data-testid="mobile-nav-backdrop"
      />

      {/* Drawer */}
      <div className="relative flex flex-col w-4/5 max-w-xs h-full bg-white border-r border-slate-800 shadow-2xl z-10 animate-in slide-in-from-left duration-200">
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-400 flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-white" />
            </div>
            <span className="text-base font-bold text-slate-100 tracking-tight">
              Campus<span className="text-brand-400">Pilot</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-950"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mx-3 mt-3 p-3 rounded-xl bg-slate-950 border border-slate-800 shrink-0">
          <p className="text-xs font-semibold text-slate-200 truncate">
            {user?.campus_name || 'Apex Institute of Technology'}
          </p>
          <p className="text-[10px] text-slate-400 capitalize mt-0.5">
            {user?.role || 'Student'} Scope
          </p>
        </div>

        <div className="flex-1 overflow-y-auto sidebar-scroll px-3 py-3 space-y-5">
          <div>
            <h4 className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Placement Preparation
            </h4>
            <nav className="space-y-0.5">
              {placementLinks.map((item) => (
                <NavLink key={item.href} to={item.href} onClick={onClose} className={({ isActive }) => linkClass(isActive)}>
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div>
            <h4 className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Campus Super-App
            </h4>
            <nav className="space-y-0.5">
              {campusPillarLinks.map((item) => (
                <NavLink key={item.href} to={item.href} onClick={onClose} className={({ isActive }) => linkClass(isActive)}>
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          {(user?.role === 'admin' || user?.role === 'campus_staff') && (
            <div>
              <h4 className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Administration
              </h4>
              <nav className="space-y-0.5">
                <NavLink to="/admin" onClick={onClose} className={({ isActive }) => linkClass(isActive)}>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Admin Console</span>
                </NavLink>
              </nav>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/profile');
            }}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white transition-colors"
          >
            <User className="w-4 h-4 text-brand-400" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
