// Unified TypeScript contracts for Phases 8-21

// --- Phase 8: Study Planner ---
export interface StudyPlanTask {
  id: number;
  study_plan_id: number;
  title: string;
  description: string;
  subject: string;
  topic: string;
  scheduled_date: string;
  estimated_minutes: number;
  status: 'pending' | 'completed' | string;
  completed_at?: string | null;
}

export interface StudyPlan {
  id: number;
  user_id: number;
  target_role: string;
  title: string;
  start_date: string;
  end_date: string;
  status: string;
  total_tasks: number;
  completed_tasks: number;
  completion_percentage: number;
  recommendation_rules?: Record<string, any> | null;
  tasks: StudyPlanTask[];
  created_at: string;
  updated_at: string;
}

export interface StudyPlanStats {
  has_active_plan: boolean;
  active_plan_id?: number | null;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  completion_percentage: number;
  today_tasks_count: number;
  today_completed_count: number;
  streak_days: number;
  total_plans: number;
}

// --- Phase 9: Coding Practice ---
export interface CodingProblemSummary {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  topic: string;
  acceptance_rate: number;
  tags: string[];
  solved: boolean;
}

export interface CodingTestCasePublic {
  input_display: string;
  expected_output: string;
  explanation?: string | null;
}

export interface CodingProblemDetail extends CodingProblemSummary {
  description: string;
  constraints: string[];
  function_name: string;
  examples: CodingTestCasePublic[];
  starter_code: Record<string, string>;
  saved_code?: string | null;
  saved_language?: string | null;
  attempts_count?: number;
  best_runtime_ms?: number | null;
  hints: string[];
  optimal_complexity: { time: string; space: string };
  total_test_cases: number;
}

export interface CodingSubmissionRecord {
  id: number;
  problem_id: string;
  language: string;
  mode: string;
  source_code: string;
  verdict: string;
  passed_count: number;
  total_count: number;
  runtime_ms: number;
  created_at: string;
}

export interface TestCaseResult {
  case_index: number;
  is_hidden: boolean;
  passed: boolean;
  input_display: string;
  expected: string;
  actual: string;
  error?: string | null;
}

export interface CodeExecutionResult {
  problem_id: string;
  language: string;
  verdict: string;
  passed_count: number;
  total_count: number;
  runtime_ms: number;
  stdout: string;
  feedback: string;
  test_results: TestCaseResult[];
}

// --- Phase 10: Resume ATS ---
export interface ResumeRoleOption {
  department: string;
  role: string;
  skills: string[];
}

export interface ResumeRecord {
  id: number;
  user_id: number;
  original_filename: string;
  file_size_bytes: number;
  mime_type: string;
  extracted_skills: string[];
  ats_score: number | null;
  analysis_json?: {
    target_role?: string;
    department?: string;
    fit_verdict?: string;
    role_skill_match_pct?: number;
    role_required_skills?: string[];
    extra_skills?: string[];
    word_count?: number;
    dimension_scores?: Record<string, { score: number; max: number }>;
    found_sections?: string[];
    missing_sections?: string[];
    matched_role_skills?: string[];
    missing_role_skills?: string[];
    strengths?: string[];
    improvements?: string[];
    format_check?: string;
  } | null;
  created_at: string;
  updated_at: string;
}

// --- Phase 11: Mock Interviews ---
export interface InterviewQuestionPrompt {
  id: string;
  category: string;
  difficulty: string;
  question_text: string;
  suggested_points: string[];
}

export interface InterviewDeliveryMetrics {
  total_duration_sec: number;
  avg_wpm: number;
  total_words: number;
  total_filler_words: number;
  filler_breakdown: Record<string, number>;
  voice_turns: number;
  total_turns: number;
}

export interface QuestionReviewItem {
  question: string;
  score?: number;
  your_summary?: string;
  feedback: string;
  ideal_answer?: string;
}

export interface MockInterviewRecord {
  id: number;
  user_id: number;
  role: string;
  category: string;
  question_text: string;
  student_answer: string;
  technical_accuracy_score: number | null;
  clarity_score: number | null;
  completeness_score: number | null;
  overall_score: number | null;
  evaluation_rubric?: {
    criteria?: string[];
    keywords_matched?: string[];
    keyword_coverage_pct?: number;
    suggested_points?: string[];
    hire_verdict?: string;
    difficulty?: string;
    provider?: string;
    company_style?: string;
    company_label?: string;
    resume_used?: string | null;
    question_reviews?: QuestionReviewItem[];
    delivery_metrics?: Partial<InterviewDeliveryMetrics>;
    communication_tips?: string[];
    transcript?: { role: 'user' | 'assistant'; content: string }[];
  } | null;
  feedback_json?: {
    summary?: string;
    strengths?: string[];
    improvements?: string[];
    communication_tips?: string[];
    word_count?: number;
    hire_verdict?: string;
    delivery_metrics?: Partial<InterviewDeliveryMetrics>;
  } | null;
  is_ai_evaluated: boolean;
  created_at: string;
}

export interface MockInterviewStats {
  total_sessions: number;
  average_overall_score: number;
  best_category: string | null;
  focus_category: string | null;
}

// --- Phases 12-16: AI Study Assistant ---
export interface NoteSummaryRecord {
  id: number;
  note_id: number;
  summary_type: string;
  summary_content: string;
  is_ai_generated: boolean;
  created_at: string;
}

export interface FlashcardRecord {
  id: number;
  deck_id: number;
  front_prompt: string;
  back_solution: string;
  mastery_level: number;
  last_reviewed_at?: string | null;
}

export interface FlashcardDeckRecord {
  id: number;
  note_id: number;
  user_id: number;
  title: string;
  card_count: number;
  created_at: string;
  cards: FlashcardRecord[];
}

export interface NoteMCQRecord {
  id: number;
  note_id: number;
  question_text: string;
  options: { id: string; text: string }[];
  correct_option: string;
  explanation: string;
  created_at: string;
}

export interface LectureNoteSummaryItem {
  id: number;
  user_id: number;
  title: string;
  subject: string;
  original_filename: string;
  file_size_bytes: number;
  page_count: number;
  summary_count: number;
  flashcard_count: number;
  mcq_count: number;
  created_at: string;
  updated_at: string;
}

export interface LectureNoteDetail {
  id: number;
  user_id: number;
  title: string;
  subject: string;
  original_filename: string;
  file_size_bytes: number;
  extracted_text: string;
  page_count: number;
  summaries: NoteSummaryRecord[];
  flashcard_decks: FlashcardDeckRecord[];
  mcqs: NoteMCQRecord[];
  created_at: string;
  updated_at: string;
}

export interface NoteAskResult {
  note_id: number;
  question: string;
  answer: string;
  relevant_excerpts: string[];
  confidence: number;
}

export interface StudyChatStatus {
  live_ai_enabled: boolean;
  active_provider: 'gemini' | 'groq' | 'local' | string;
  has_gemini: boolean;
  has_groq: boolean;
}

export interface StudyChatMessage {
  id: number;
  user_id: number;
  note_id?: number | null;
  role: 'user' | 'assistant' | string;
  content: string;
  provider: 'user' | 'gemini' | 'groq' | 'local' | string;
  created_at: string;
}

export interface StudyChatSendResult {
  user_message: StudyChatMessage;
  assistant_message: StudyChatMessage;
  provider: string;
}

// --- Phase 17: Opportunities ---
export interface OpportunityRecord {
  id: number;
  category: string;
  company_name: string;
  job_title: string;
  description: string;
  required_skills: string[];
  eligibility_criteria: string;
  graduation_years: number[];
  minimum_cgpa: number | null;
  location: string;
  prize_or_stipend?: string | null;
  application_url: string;
  deadline: string;
  source: string;
  verification_status: string;
  is_saved: boolean;
  application_status?: string | null;
  application_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationTrackingRecord {
  id: number;
  opportunity_id: number;
  status: string;
  applied_date?: string | null;
  notes?: string | null;
  updated_at: string;
  opportunity: OpportunityRecord;
}

// --- Phase 18: Marketplace ---
export interface MarketplaceItemRecord {
  id: number;
  seller_id: number;
  seller_name: string;
  campus_name: string;
  title: string;
  category: string;
  description: string;
  price: number;
  condition: string;
  contact_method: string;
  contact_details: string;
  images_json: string[];
  status: string;
  is_owner: boolean;
  created_at: string;
  updated_at: string;
}

// --- Phase 19: Community ---
export interface ClubRecord {
  id: number;
  lead_user_id: number;
  lead_name: string;
  campus_name: string;
  name: string;
  category: string;
  description: string;
  logo_url?: string | null;
  is_official: boolean;
  member_count: number;
  is_member: boolean;
  is_lead?: boolean;
  created_at: string;
}

export interface ClubMemberRecord {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  joined_at: string;
}

export interface ClubMessageRecord {
  id: number;
  club_id: number;
  author_id: number;
  author_name: string;
  content: string;
  is_announcement: boolean;
  can_delete: boolean;
  created_at: string;
}

export interface ClubEventRecord {
  id: number;
  club_id: number;
  creator_id: number;
  creator_name: string;
  title: string;
  description: string;
  event_date: string;
  location: string;
  rsvp_count: number;
  is_rsvped: boolean;
  can_delete: boolean;
  created_at: string;
}

export interface ClubDetailRecord {
  club: ClubRecord;
  members: ClubMemberRecord[];
  messages: ClubMessageRecord[];
  events: ClubEventRecord[];
}

export interface CommunityPostCommentRecord {
  id: number;
  post_id: number;
  author_id: number;
  author_name: string;
  content: string;
  can_delete: boolean;
  created_at: string;
}

export interface CommunityPostRecord {
  id: number;
  author_id: number;
  author_name: string;
  campus_name: string;
  post_type: string;
  title: string;
  content: string;
  tags: string[];
  is_author: boolean;
  like_count?: number;
  is_liked?: boolean;
  comment_count?: number;
  comments?: CommunityPostCommentRecord[];
  created_at: string;
  updated_at: string;
}

export interface TeamJoinRequestRecord {
  id: number;
  team_request_id: number;
  applicant_id: number;
  applicant_name: string;
  applicant_email: string;
  role_applied: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined' | string;
  created_at: string;
}

export interface TeamRequestRecord {
  id: number;
  creator_id: number;
  creator_name: string;
  creator_email?: string;
  campus_name: string;
  event_or_project_name: string;
  roles_needed: string[];
  description: string;
  status: string;
  is_creator: boolean;
  join_requests_count?: number;
  my_join_status?: string | null;
  join_requests?: TeamJoinRequestRecord[];
  created_at: string;
  updated_at: string;
}

// --- Phase 20: Hostel & Facility ---
export interface FacilityTicketRecord {
  id: number;
  reporter_id: number;
  reporter_name: string;
  campus_name: string;
  facility_area: string;
  block_or_building: string;
  room_or_location: string;
  issue_category: string;
  title: string;
  description: string;
  urgency: string;
  status: string;
  assigned_staff?: string | null;
  resolution_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

export interface FacilityTicketStats {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
}

// --- Phase 21: Admin & Dashboard ---
export interface AdminStatsRecord {
  total_users: number;
  total_students: number;
  total_questions: number;
  total_assessments: number;
  completed_attempts: number;
  total_study_plans: number;
  total_resumes: number;
  total_mock_interviews: number;
  total_lecture_notes: number;
  total_opportunities: number;
  verified_opportunities: number;
  active_marketplace_items: number;
  total_clubs: number;
  open_facility_tickets: number;
  total_facility_tickets: number;
}

export interface DashboardSummaryRecord {
  assessments_completed: number;
  avg_readiness_pct: number;
  study_plan_completion_pct: number;
  study_tasks_pending: number;
  latest_ats_score: number;
  mock_interviews_count: number;
  lecture_notes_count: number;
  saved_opportunities_count: number;
  active_applications_count: number;
  campus_marketplace_count: number;
  campus_clubs_count: number;
  open_tickets_count: number;
  focus_subject: string;
}
