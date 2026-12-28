import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { useAuth } from '../../context/AuthContext';

export const AppLayout: React.FC = () => {
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const isDemo = Boolean(user?.email?.toLowerCase().endsWith('@campuspilot.demo'));

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* 1. Desktop Persistent Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        className="hidden md:flex"
      />

      {/* 2. Mobile Drawer Navigation */}
      <MobileNav
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />

      {/* 3. Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header onToggleMobileNav={() => setIsMobileNavOpen(true)} />

        {isDemo && (
          <div className="px-4 sm:px-6 py-2 bg-amber-50 border-b border-amber-300 text-amber-800 text-xs font-medium flex items-center justify-center gap-2 shrink-0">
            <Eye className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              <strong>Demo Preview Mode:</strong> Exploring with sample data only — real user details and destructive actions are hidden &amp; locked.
            </span>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950">
          <div className="w-full max-w-[1600px] mx-auto space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
