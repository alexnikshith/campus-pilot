import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { StudyPlanPage } from '../pages/StudyPlanPage';
import { CodingPage } from '../pages/CodingPage';
import { OpportunitiesPage } from '../pages/OpportunitiesPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import * as platformSvc from '../services/platformService';

describe('Phases 8-21 Platform Modules', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders StudyPlanPage with active roadmap and tasks', async () => {
    vi.spyOn(platformSvc.studyPlanService, 'getActive').mockResolvedValue({
      id: 1,
      user_id: 1,
      target_role: 'SDE-1',
      title: 'Operating Systems Priority Roadmap',
      start_date: '2026-12-23',
      end_date: '2027-01-05',
      status: 'active',
      total_tasks: 2,
      completed_tasks: 1,
      completion_percentage: 50,
      tasks: [
        {
          id: 11,
          study_plan_id: 1,
          title: 'Deadlock Conditions & Banker Algorithm',
          description: 'Review Coffman conditions',
          subject: 'Operating Systems',
          topic: 'Deadlocks',
          scheduled_date: '2026-12-23',
          estimated_minutes: 60,
          status: 'pending',
        },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    vi.spyOn(platformSvc.studyPlanService, 'getStats').mockResolvedValue({
      has_active_plan: true,
      active_plan_id: 1,
      total_tasks: 2,
      completed_tasks: 1,
      pending_tasks: 1,
      completion_percentage: 50,
      today_tasks_count: 1,
      today_completed_count: 0,
      streak_days: 1,
      total_plans: 1,
    });

    render(
      <ToastProvider>
        <StudyPlanPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Deterministic Study Planner')).toBeInTheDocument();
      expect(screen.getByText('Operating Systems Priority Roadmap')).toBeInTheDocument();
      expect(screen.getByText('Deadlock Conditions & Banker Algorithm')).toBeInTheDocument();
    });
  });

  it('renders CodingPage problem catalog and live editor', async () => {
    vi.spyOn(platformSvc.codingService, 'listProblems').mockResolvedValue([
      {
        id: 'two-sum',
        title: 'Two Sum',
        difficulty: 'Easy',
        topic: 'Arrays & Hashing',
        acceptance_rate: 54.2,
        tags: ['Array', 'Hash Table'],
        solved: false,
      },
    ]);
    vi.spyOn(platformSvc.codingService, 'getProblem').mockResolvedValue({
      id: 'two-sum',
      title: 'Two Sum',
      difficulty: 'Easy',
      topic: 'Arrays & Hashing',
      acceptance_rate: 54.2,
      tags: ['Array', 'Hash Table'],
      solved: false,
      description: 'Return indices of two numbers that add up to target.',
      constraints: ['2 <= nums.length <= 10^4'],
      function_name: 'two_sum',
      examples: [{ input_display: '[2,7,11,15], 9', expected_output: '[0, 1]' }],
      starter_code: { python: 'def two_sum(nums, target):\n    pass' },
      hints: ['Use a hash map'],
      optimal_complexity: { time: 'O(n)', space: 'O(n)' },
      total_test_cases: 4,
    });

    render(
      <ToastProvider>
        <CodingPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('DSA Coding Practice Sandbox')).toBeInTheDocument();
      expect(screen.getAllByText('Two Sum').length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: /Run Samples/i })).toBeInTheDocument();
    });
  });

  it('renders OpportunitiesPage listings and filters', async () => {
    vi.spyOn(platformSvc.opportunityService, 'list').mockResolvedValue([
      {
        id: 1,
        category: 'internship',
        company_name: 'CloudScale Technologies',
        job_title: 'Backend Engineering Intern',
        description: 'Build distributed services with FastAPI.',
        required_skills: ['Python', 'SQL'],
        eligibility_criteria: 'B.Tech 2026',
        graduation_years: [2026],
        minimum_cgpa: 7.5,
        location: 'Bangalore',
        prize_or_stipend: '₹45,000 / month',
        application_url: 'https://example.com',
        deadline: new Date().toISOString(),
        source: 'Campus Placement Cell',
        verification_status: 'verified',
        is_saved: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);
    vi.spyOn(platformSvc.opportunityService, 'listSaved').mockResolvedValue([]);
    vi.spyOn(platformSvc.opportunityService, 'listApplications').mockResolvedValue([]);

    render(
      <AuthProvider>
        <ToastProvider>
          <OpportunitiesPage />
        </ToastProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Universal Opportunity Hub')).toBeInTheDocument();
      expect(screen.getByText('Backend Engineering Intern')).toBeInTheDocument();
      expect(screen.getByText(/CloudScale Technologies/i)).toBeInTheDocument();
    });
  });
});
