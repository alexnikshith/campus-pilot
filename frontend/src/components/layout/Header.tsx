import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  User,
  LogOut,
  ChevronDown,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationsPopover } from './NotificationsPopover';

interface HeaderProps {
  onToggleMobileNav: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileNav }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Generate dynamic title from route pathname
  const getPageTitle = (path: string) => {
    switch (path) {
      case '/dashboard':
        return 'Placement Dashboard';
      case '/assessments':
        return 'Diagnostic Readiness Assessments';
      case '/study-plan':
        return 'Deterministic Study Roadmap';
      case '/coding':
        return 'DSA Coding Practice';
      case '/resume':
        return 'ATS Resume Rubric & Scoring';
      case '/mock-interviews':
        return 'Technical & HR Mock Interviews';
      case '/study-assistant':
        return 'AI Study Assistant';
      case '/opportunities':
        return 'Universal Opportunity Hub';
      case '/marketplace':
        return 'Campus Peer Marketplace';
      case '/community':
        return 'Campus Technical Community';
      case '/hostel':
        return 'Hostel & Facility Services';
      case '/lost-found':
        return 'Lost & Found + Notice Board';
      case '/calendar':
        return 'Events & Placement Calendar';
      case '/messages':
        return 'Direct Campus Messages';
      case '/profile':
        return 'Student Profile & Academic Settings';
      case '/admin':
        return 'Campus Admin & Oversight Console';
      default:
        return 'CampusPilot';
    }
  };

  const handleLogout = () => {
    setIsDropdownOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 h-16 px-4 sm:px-6 border-b border-brand-500 bg-brand-400 text-white shadow-sm shrink-0">
        {/* 1. Left Section: Mobile Menu + Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileNav}
            className="p-2 -ml-2 text-white/90 hover:text-white rounded-lg md:hidden hover:bg-white/10 transition-colors shrink-0"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <h1 className="text-sm sm:text-lg font-bold text-white tracking-tight truncate">
            {getPageTitle(location.pathname)}
          </h1>
        </div>

        {/* 2. Right Section: Search, AI Assistant, Notifications, Profile Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Quick Search Trigger (Desktop) */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white/90 hover:bg-white/20 transition-colors focus:outline-none"
            aria-label="Open global search"
          >
            <Search className="w-3.5 h-3.5 text-white/80" />
            <span>Search opportunities, problems, notes...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/15 border border-white/20 text-[10px] font-mono text-white">
              Ctrl+K
            </kbd>
          </button>

          {/* Compact Search Button (Mobile / Tablet) */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="lg:hidden p-2 text-white/90 hover:text-white rounded-lg hover:bg-white/10 transition-colors focus:outline-none"
            aria-label="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* AI Ready Shortcut Button */}
          <button
            type="button"
            onClick={() => navigate('/study-assistant')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-400 hover:bg-amber-500 text-white border border-amber-300/30 transition-colors focus:outline-none"
            title="Open AI Study Assistant"
          >
            <Sparkles className="w-3 h-3" />
            AI Online
          </button>

          {/* Notifications Popover */}
          <NotificationsPopover />

          <div className="h-6 w-px bg-white/20 mx-0.5" />

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/10 transition-colors focus:outline-none"
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center font-bold text-xs text-brand-400">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-white leading-none">
                  {user?.full_name?.split(' ')[0] || 'Student'}
                </p>
                <p className="text-[10px] text-white/80 capitalize mt-0.5">
                  {user?.role || 'Student'}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-white/80 hidden sm:block" />
            </button>

            {isDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-800 shadow-lg z-40 py-1.5 animate-in fade-in zoom-in-95">
                  <div className="px-4 py-2 border-b border-slate-800">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {user?.full_name || 'Campus Student'}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">{user?.email}</p>
                    <p className="text-[10px] text-brand-400 font-medium truncate mt-1">
                      {user?.campus_name || 'Apex Institute of Technology'}
                    </p>
                  </div>

                  <div className="p-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-brand-400 hover:bg-brand-50 rounded-lg transition-colors text-left"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Academic Profile</span>
                    </button>

                    {(user?.role === 'admin' || user?.role === 'campus_staff') && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          navigate('/admin');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-brand-400 hover:bg-brand-50 rounded-lg transition-colors text-left"
                      >
                        <ShieldCheck className="w-4 h-4 text-slate-400" />
                        <span>Admin Console</span>
                      </button>
                    )}

                    <div className="h-px bg-slate-800 my-1" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-50 rounded-lg transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4 text-rose-400" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
