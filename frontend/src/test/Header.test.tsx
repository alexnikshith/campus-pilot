import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../services/profileService', () => ({
  default: {
    getCompleteness: vi.fn().mockResolvedValue({
      total_percentage: 60,
      basic_info: 20,
      academic_info: 20,
      target_roles: 10,
      skills: 5,
      hostel_info: 5,
      missing_fields: ['Skills'],
      next_step_recommendation: 'Add 5 technical skills.',
    }),
  },
}));

vi.mock('../services/platformService', () => ({
  dashboardService: {
    getSummary: vi.fn().mockResolvedValue({
      assessments_completed: 0,
      avg_readiness_pct: 0,
      study_plan_completion_pct: 0,
      study_tasks_pending: 3,
      latest_ats_score: 0,
      mock_interviews_count: 0,
      lecture_notes_count: 0,
      saved_opportunities_count: 0,
      active_applications_count: 0,
      campus_marketplace_count: 2,
      campus_clubs_count: 1,
      open_tickets_count: 0,
      focus_subject: 'DBMS',
    }),
  },
  facilityService: { listTickets: vi.fn().mockResolvedValue([]) },
  opportunityService: { list: vi.fn().mockResolvedValue([]) },
  marketplaceService: { list: vi.fn().mockResolvedValue([]) },
  codingService: { listProblems: vi.fn().mockResolvedValue([]) },
  studyAssistantService: { listNotes: vi.fn().mockResolvedValue([]) },
  notificationService: {
    list: vi.fn().mockResolvedValue({ notifications: [], unread_count: 0 }),
    markRead: vi.fn().mockResolvedValue(undefined),
    markAllRead: vi.fn().mockResolvedValue(undefined),
    clearAll: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('Header Interactive Controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderHeader = () =>
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ToastProvider>
          <AuthProvider>
            <Header onToggleMobileNav={vi.fn()} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

  it('opens global search modal on search button click and filters pages', () => {
    renderHeader();
    fireEvent.click(screen.getByRole('button', { name: /open global search/i }));
    const dialog = screen.getByRole('dialog', { name: /global search/i });
    expect(dialog).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/search pages, opportunities/i);
    fireEvent.change(input, { target: { value: 'marketplace' } });
    expect(screen.getByText('Campus Marketplace')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /global search/i })).not.toBeInTheDocument();
  });

  it('toggles global search modal with Ctrl+K shortcut', () => {
    renderHeader();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: /global search/i })).toBeInTheDocument();
  });

  it('opens notifications popover when bell button is clicked', () => {
    renderHeader();
    fireEvent.click(screen.getByRole('button', { name: /view notifications/i }));
    expect(screen.getByRole('dialog', { name: /notifications/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /refresh notifications/i })).toBeInTheDocument();
  });

  it('renders clickable AI Online shortcut button', () => {
    renderHeader();
    const aiBtn = screen.getByRole('button', { name: /ai online/i });
    expect(aiBtn).toBeInTheDocument();
    fireEvent.click(aiBtn);
  });
});
