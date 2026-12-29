import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { GraduationCap, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { NotFoundPage } from '../pages/NotFoundPage';

// Lazy-load feature pages so initial open only downloads the shell & auth screen
const DashboardPage = lazy(() => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AssessmentsPage = lazy(() => import('../pages/AssessmentsPage').then((m) => ({ default: m.AssessmentsPage })));
const StudyPlanPage = lazy(() => import('../pages/StudyPlanPage').then((m) => ({ default: m.StudyPlanPage })));
const CodingPage = lazy(() => import('../pages/CodingPage').then((m) => ({ default: m.CodingPage })));
const ResumePage = lazy(() => import('../pages/ResumePage').then((m) => ({ default: m.ResumePage })));
const MockInterviewsPage = lazy(() => import('../pages/MockInterviewsPage').then((m) => ({ default: m.MockInterviewsPage })));
const StudyAssistantPage = lazy(() => import('../pages/StudyAssistantPage').then((m) => ({ default: m.StudyAssistantPage })));
const OpportunitiesPage = lazy(() => import('../pages/OpportunitiesPage').then((m) => ({ default: m.OpportunitiesPage })));
const MarketplacePage = lazy(() => import('../pages/MarketplacePage').then((m) => ({ default: m.MarketplacePage })));
const CommunityPage = lazy(() => import('../pages/CommunityPage').then((m) => ({ default: m.CommunityPage })));
const HostelPage = lazy(() => import('../pages/HostelPage').then((m) => ({ default: m.HostelPage })));
const LostFoundPage = lazy(() => import('../pages/LostFoundPage').then((m) => ({ default: m.LostFoundPage })));
const CalendarPage = lazy(() => import('../pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const MessagesPage = lazy(() => import('../pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AdminPage = lazy(() => import('../pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const PageLoader: React.FC = () => (
  <div className="flex flex-col items-center justify-center py-20 gap-2 text-xs font-medium text-slate-400">
    <Loader2 className="w-5 h-5 animate-spin text-brand-400" />
    <span>Loading module...</span>
  </div>
);

export const ProtectedRoute: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-brand-400 flex items-center justify-center">
          <GraduationCap className="w-6 h-6 text-white" />
        </div>
        <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-brand-400" />
          <span>Authenticating campus session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : <AppLayout />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Authentication Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected App Routes under Master Shell */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/assessments" element={<AssessmentsPage />} />
          <Route path="/study-plan" element={<StudyPlanPage />} />
          <Route path="/coding" element={<CodingPage />} />
          <Route path="/resume" element={<ResumePage />} />
          <Route path="/mock-interviews" element={<MockInterviewsPage />} />
          <Route path="/study-assistant" element={<StudyAssistantPage />} />
          <Route path="/opportunities" element={<OpportunitiesPage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/hostel" element={<HostelPage />} />
          <Route path="/lost-found" element={<LostFoundPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
};
