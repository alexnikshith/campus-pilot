import apiClient from '../lib/api';
import { ApiResponse } from '../types';
import {
  AdminStatsRecord,
  ApplicationTrackingRecord,
  ClubDetailRecord,
  ClubEventRecord,
  ClubMessageRecord,
  ClubRecord,
  CodeExecutionResult,
  CodingProblemDetail,
  CodingProblemSummary,
  CodingSubmissionRecord,
  CommunityPostCommentRecord,
  CommunityPostRecord,
  DashboardSummaryRecord,
  FacilityTicketRecord,
  FacilityTicketStats,
  FlashcardDeckRecord,
  FlashcardRecord,
  InterviewQuestionPrompt,
  LectureNoteDetail,
  LectureNoteSummaryItem,
  MarketplaceItemRecord,
  MockInterviewRecord,
  MockInterviewStats,
  NoteAskResult,
  NoteMCQRecord,
  NoteSummaryRecord,
  OpportunityRecord,
  ResumeRecord,
  ResumeRoleOption,
  StudyChatMessage,
  StudyChatSendResult,
  StudyChatStatus,
  StudyPlan,
  StudyPlanStats,
  StudyPlanTask,
  TeamJoinRequestRecord,
  TeamRequestRecord,
} from '../types/platform';

export const studyPlanService = {
  async getActive(): Promise<StudyPlan | null> {
    const res = await apiClient.get<ApiResponse<StudyPlan | null>>('/study-plans/active');
    return res.data.data;
  },
  async getAll(): Promise<StudyPlan[]> {
    const res = await apiClient.get<ApiResponse<StudyPlan[]>>('/study-plans');
    return res.data.data;
  },
  async getStats(): Promise<StudyPlanStats> {
    const res = await apiClient.get<ApiResponse<StudyPlanStats>>('/study-plans/stats');
    return res.data.data;
  },
  async generate(payload: {
    target_role?: string;
    duration_days: number;
    daily_minutes?: number;
    focus_subjects?: string[];
  }): Promise<StudyPlan> {
    const res = await apiClient.post<ApiResponse<StudyPlan>>('/study-plans/generate', payload);
    return res.data.data;
  },
  async addTask(
    planId: number,
    payload: {
      title: string;
      description: string;
      subject: string;
      topic: string;
      scheduled_date: string;
      estimated_minutes: number;
    }
  ): Promise<StudyPlanTask> {
    const res = await apiClient.post<ApiResponse<StudyPlanTask>>(`/study-plans/${planId}/tasks`, payload);
    return res.data.data;
  },
  async toggleTask(taskId: number): Promise<StudyPlanTask> {
    const res = await apiClient.patch<ApiResponse<StudyPlanTask>>(`/study-plans/tasks/${taskId}/toggle`);
    return res.data.data;
  },
};

export const codingService = {
  async listProblems(params?: { difficulty?: string; topic?: string; search?: string }): Promise<CodingProblemSummary[]> {
    const res = await apiClient.get<ApiResponse<CodingProblemSummary[]>>('/coding/problems', { params });
    return res.data.data;
  },
  async getProblem(id: string): Promise<CodingProblemDetail> {
    const res = await apiClient.get<ApiResponse<CodingProblemDetail>>(`/coding/problems/${id}`);
    return res.data.data;
  },
  async runSolution(
    id: string,
    payload: { language: string; source_code: string; mode: 'run' | 'submit' }
  ): Promise<CodeExecutionResult> {
    const res = await apiClient.post<ApiResponse<CodeExecutionResult>>(`/coding/problems/${id}/run`, payload);
    return res.data.data;
  },
  async saveDraft(id: string, payload: { language: string; source_code: string }): Promise<void> {
    await apiClient.put(`/coding/problems/${id}/draft`, payload);
  },
  async listSubmissions(id: string): Promise<CodingSubmissionRecord[]> {
    const res = await apiClient.get<ApiResponse<CodingSubmissionRecord[]>>(`/coding/problems/${id}/submissions`);
    return res.data.data;
  },
};

export const resumeService = {
  async list(): Promise<ResumeRecord[]> {
    const res = await apiClient.get<ApiResponse<ResumeRecord[]>>('/resumes');
    return res.data.data;
  },
  async listRoles(): Promise<ResumeRoleOption[]> {
    const res = await apiClient.get<ApiResponse<ResumeRoleOption[]>>('/resumes/roles');
    return res.data.data;
  },
  async uploadPdf(file: File, targetRole: string): Promise<ResumeRecord> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('target_role', targetRole);
    const res = await apiClient.post<ApiResponse<ResumeRecord>>('/resumes/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  async analyzeText(payload: { title: string; resume_text: string; target_role: string }): Promise<ResumeRecord> {
    const res = await apiClient.post<ApiResponse<ResumeRecord>>('/resumes/analyze-text', payload);
    return res.data.data;
  },
  async reanalyze(id: number, targetRole: string): Promise<ResumeRecord> {
    const res = await apiClient.post<ApiResponse<ResumeRecord>>(`/resumes/${id}/reanalyze`, {
      target_role: targetRole,
    });
    return res.data.data;
  },
  async remove(id: number): Promise<void> {
    await apiClient.delete(`/resumes/${id}`);
  },
};

export const interviewService = {
  async listQuestions(category?: string): Promise<InterviewQuestionPrompt[]> {
    const params = category && category !== 'all' ? { category } : undefined;
    const res = await apiClient.get<ApiResponse<InterviewQuestionPrompt[]>>('/interviews/questions', { params });
    return res.data.data;
  },
  async getStats(): Promise<MockInterviewStats> {
    const res = await apiClient.get<ApiResponse<MockInterviewStats>>('/interviews/stats');
    return res.data.data;
  },
  async getHistory(): Promise<MockInterviewRecord[]> {
    const res = await apiClient.get<ApiResponse<MockInterviewRecord[]>>('/interviews/history');
    return res.data.data;
  },
  async submitSession(payload: {
    role: string;
    category: string;
    question_text: string;
    student_answer: string;
  }): Promise<MockInterviewRecord> {
    const res = await apiClient.post<ApiResponse<MockInterviewRecord>>('/interviews/sessions', payload);
    return res.data.data;
  },
  async remove(id: number): Promise<void> {
    await apiClient.delete(`/interviews/${id}`);
  },
  async transcribeAudio(blob: Blob, filename = 'answer.webm'): Promise<{ text: string; provider: string }> {
    const fd = new FormData();
    fd.append('file', blob, filename);
    const res = await apiClient.post<ApiResponse<{ text: string; provider: string }>>('/interviews/transcribe', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return res.data.data;
  },
  async liveTurn(payload: {
    role: string;
    category: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    total_questions: number;
    question_number: number;
    messages: { role: 'user' | 'assistant'; content: string }[];
    company_style?: string;
    use_resume?: boolean;
  }): Promise<{
    reply: string;
    question_number: number;
    is_complete: boolean;
    provider: string;
    company_style?: string;
    resume_used?: string | null;
  }> {
    const res = await apiClient.post<ApiResponse<any>>('/interviews/live/turn', payload, { timeout: 30000 });
    return res.data.data;
  },
  async liveFinish(payload: {
    role: string;
    category: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    messages: { role: 'user' | 'assistant'; content: string }[];
    delivery_metrics?: {
      total_duration_sec: number;
      avg_wpm: number;
      total_words: number;
      total_filler_words: number;
      filler_breakdown: Record<string, number>;
      voice_turns: number;
      total_turns: number;
    };
    company_style?: string;
    resume_filename?: string | null;
  }): Promise<MockInterviewRecord> {
    const res = await apiClient.post<ApiResponse<MockInterviewRecord>>('/interviews/live/finish', payload, { timeout: 35000 });
    return res.data.data;
  },
};

export const studyAssistantService = {
  async listNotes(subject?: string): Promise<LectureNoteSummaryItem[]> {
    const params = subject && subject !== 'all' ? { subject } : undefined;
    const res = await apiClient.get<ApiResponse<LectureNoteSummaryItem[]>>('/study-assistant/notes', { params });
    return res.data.data;
  },
  async getNote(id: number): Promise<LectureNoteDetail> {
    const res = await apiClient.get<ApiResponse<LectureNoteDetail>>(`/study-assistant/notes/${id}`);
    return res.data.data;
  },
  async uploadPdf(file: File, title: string, subject: string): Promise<LectureNoteDetail> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title);
    fd.append('subject', subject);
    const res = await apiClient.post<ApiResponse<LectureNoteDetail>>('/study-assistant/notes/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  async createTextNote(payload: { title: string; subject: string; content: string }): Promise<LectureNoteDetail> {
    const res = await apiClient.post<ApiResponse<LectureNoteDetail>>('/study-assistant/notes/create-text', payload);
    return res.data.data;
  },
  async summarize(noteId: number, summary_type: 'executive' | 'detailed' | 'key_takeaways'): Promise<NoteSummaryRecord> {
    const res = await apiClient.post<ApiResponse<NoteSummaryRecord>>(
      `/study-assistant/notes/${noteId}/summarize`,
      { summary_type }
    );
    return res.data.data;
  },
  async generateFlashcards(noteId: number): Promise<FlashcardDeckRecord[]> {
    const res = await apiClient.post<ApiResponse<FlashcardDeckRecord[]>>(
      `/study-assistant/notes/${noteId}/flashcards/generate`
    );
    return res.data.data;
  },
  async reviewFlashcard(cardId: number, mastery_level: number): Promise<FlashcardRecord> {
    const res = await apiClient.patch<ApiResponse<FlashcardRecord>>(
      `/study-assistant/flashcards/${cardId}/review`,
      { mastery_level }
    );
    return res.data.data;
  },
  async generateMcqs(noteId: number): Promise<NoteMCQRecord[]> {
    const res = await apiClient.post<ApiResponse<NoteMCQRecord[]>>(
      `/study-assistant/notes/${noteId}/generate-mcqs`
    );
    return res.data.data;
  },
  async ask(noteId: number, question: string): Promise<NoteAskResult> {
    const res = await apiClient.post<ApiResponse<NoteAskResult>>(`/study-assistant/notes/${noteId}/ask`, { question });
    return res.data.data;
  },
  async remove(noteId: number): Promise<void> {
    await apiClient.delete(`/study-assistant/notes/${noteId}`);
  },
  async getChatStatus(): Promise<StudyChatStatus> {
    const res = await apiClient.get<ApiResponse<StudyChatStatus>>('/study-assistant/chat/status');
    return res.data.data;
  },
  async getChatHistory(noteId?: number | null): Promise<StudyChatMessage[]> {
    const params = noteId ? { note_id: noteId } : undefined;
    const res = await apiClient.get<ApiResponse<StudyChatMessage[]>>('/study-assistant/chat/history', { params });
    return res.data.data;
  },
  async sendChatMessage(message: string, noteId?: number | null): Promise<StudyChatSendResult> {
    const res = await apiClient.post<ApiResponse<StudyChatSendResult>>(
      '/study-assistant/chat',
      {
        message,
        note_id: noteId ?? null,
      },
      { timeout: 30000 }
    );
    return res.data.data;
  },
  async clearChatHistory(noteId?: number | null): Promise<void> {
    const params = noteId ? { note_id: noteId } : undefined;
    await apiClient.delete('/study-assistant/chat/history', { params });
  },
};

export const opportunityService = {
  async list(params?: { category?: string; search?: string; verified_only?: boolean }): Promise<OpportunityRecord[]> {
    const res = await apiClient.get<ApiResponse<OpportunityRecord[]>>('/opportunities', { params });
    return res.data.data;
  },
  async listSaved(): Promise<OpportunityRecord[]> {
    const res = await apiClient.get<ApiResponse<OpportunityRecord[]>>('/opportunities/saved');
    return res.data.data;
  },
  async listApplications(): Promise<ApplicationTrackingRecord[]> {
    const res = await apiClient.get<ApiResponse<ApplicationTrackingRecord[]>>('/opportunities/applications');
    return res.data.data;
  },
  async toggleSave(id: number): Promise<{ opportunity_id: number; is_saved: boolean }> {
    const res = await apiClient.post<ApiResponse<{ opportunity_id: number; is_saved: boolean }>>(`/opportunities/${id}/save`);
    return res.data.data;
  },
  async track(id: number, status: string, notes?: string): Promise<ApplicationTrackingRecord> {
    const res = await apiClient.post<ApiResponse<ApplicationTrackingRecord>>(`/opportunities/${id}/track`, { status, notes });
    return res.data.data;
  },
  async syncLiveJobs(): Promise<{ checked: number; added: number; total_verified: number }> {
    const res = await apiClient.post<ApiResponse<{ checked: number; added: number; total_verified: number }>>(
      '/opportunities/sync-live',
      {},
      { timeout: 25000 }
    );
    return res.data.data;
  },
  async verifyActive(): Promise<{
    total_checked: number;
    active: number;
    expired_removed: number;
    unchecked: number;
    verified_at: string;
  }> {
    const res = await apiClient.post<
      ApiResponse<{
        total_checked: number;
        active: number;
        expired_removed: number;
        unchecked: number;
        verified_at: string;
      }>
    >('/opportunities/verify-active', {}, { timeout: 45000 });
    return res.data.data;
  },
  async create(payload: {
    category: string;
    company_name: string;
    job_title: string;
    description: string;
    required_skills: string[];
    eligibility_criteria: string;
    graduation_years: number[];
    location: string;
    prize_or_stipend?: string;
    application_url: string;
    deadline: string;
    source: string;
  }): Promise<OpportunityRecord> {
    const res = await apiClient.post<ApiResponse<OpportunityRecord>>('/opportunities', payload);
    return res.data.data;
  },
};

export const marketplaceService = {
  async list(params?: { category?: string; condition?: string; search?: string; status?: string; scope?: 'campus' | 'all' }): Promise<MarketplaceItemRecord[]> {
    const res = await apiClient.get<ApiResponse<MarketplaceItemRecord[]>>('/marketplace/items', { params });
    return res.data.data;
  },
  async listMine(): Promise<MarketplaceItemRecord[]> {
    const res = await apiClient.get<ApiResponse<MarketplaceItemRecord[]>>('/marketplace/my-items');
    return res.data.data;
  },
  async create(payload: {
    title: string;
    category: string;
    description: string;
    price: number;
    condition: string;
    contact_method: string;
    contact_details: string;
  }): Promise<MarketplaceItemRecord> {
    const res = await apiClient.post<ApiResponse<MarketplaceItemRecord>>('/marketplace/items', payload);
    return res.data.data;
  },
  async updateStatus(id: number, status: 'available' | 'reserved' | 'sold'): Promise<MarketplaceItemRecord> {
    const res = await apiClient.patch<ApiResponse<MarketplaceItemRecord>>(`/marketplace/items/${id}/status`, { status });
    return res.data.data;
  },
  async remove(id: number): Promise<void> {
    await apiClient.delete(`/marketplace/items/${id}`);
  },
};

export const communityService = {
  async listClubs(category?: string): Promise<ClubRecord[]> {
    const params = category && category !== 'all' ? { category } : undefined;
    const res = await apiClient.get<ApiResponse<ClubRecord[]>>('/community/clubs', { params });
    return res.data.data;
  },
  async createClub(payload: { name: string; category: string; description: string }): Promise<ClubRecord> {
    const res = await apiClient.post<ApiResponse<ClubRecord>>('/community/clubs', payload);
    return res.data.data;
  },
  async toggleClub(clubId: number): Promise<{ club_id: number; is_member: boolean }> {
    const res = await apiClient.post<ApiResponse<{ club_id: number; is_member: boolean }>>(`/community/clubs/${clubId}/join`);
    return res.data.data;
  },
  async getClubDetail(clubId: number): Promise<ClubDetailRecord> {
    const res = await apiClient.get<ApiResponse<ClubDetailRecord>>(`/community/clubs/${clubId}/detail`);
    return res.data.data;
  },
  async deleteClub(clubId: number): Promise<void> {
    await apiClient.delete(`/community/clubs/${clubId}`);
  },
  async postClubMessage(clubId: number, content: string, is_announcement = false): Promise<ClubMessageRecord> {
    const res = await apiClient.post<ApiResponse<ClubMessageRecord>>(`/community/clubs/${clubId}/messages`, {
      content,
      is_announcement,
    });
    return res.data.data;
  },
  async deleteClubMessage(messageId: number): Promise<void> {
    await apiClient.delete(`/community/clubs/messages/${messageId}`);
  },
  async createClubEvent(
    clubId: number,
    payload: { title: string; description: string; event_date: string; location: string }
  ): Promise<ClubEventRecord> {
    const res = await apiClient.post<ApiResponse<ClubEventRecord>>(`/community/clubs/${clubId}/events`, payload);
    return res.data.data;
  },
  async deleteClubEvent(eventId: number): Promise<void> {
    await apiClient.delete(`/community/clubs/events/${eventId}`);
  },
  async toggleEventRsvp(eventId: number): Promise<{ event_id: number; is_rsvped: boolean; rsvp_count: number }> {
    const res = await apiClient.post<ApiResponse<{ event_id: number; is_rsvped: boolean; rsvp_count: number }>>(
      `/community/clubs/events/${eventId}/rsvp`
    );
    return res.data.data;
  },
  async listPosts(post_type?: string): Promise<CommunityPostRecord[]> {
    const params = post_type && post_type !== 'all' ? { post_type } : undefined;
    const res = await apiClient.get<ApiResponse<CommunityPostRecord[]>>('/community/posts', { params });
    return res.data.data;
  },
  async createPost(payload: { post_type: string; title: string; content: string; tags: string[] }): Promise<CommunityPostRecord> {
    const res = await apiClient.post<ApiResponse<CommunityPostRecord>>('/community/posts', payload);
    return res.data.data;
  },
  async deletePost(id: number): Promise<void> {
    await apiClient.delete(`/community/posts/${id}`);
  },
  async togglePostLike(id: number): Promise<{ post_id: number; is_liked: boolean; like_count: number }> {
    const res = await apiClient.post<ApiResponse<{ post_id: number; is_liked: boolean; like_count: number }>>(
      `/community/posts/${id}/like`
    );
    return res.data.data;
  },
  async addComment(postId: number, content: string): Promise<CommunityPostCommentRecord> {
    const res = await apiClient.post<ApiResponse<CommunityPostCommentRecord>>(
      `/community/posts/${postId}/comments`,
      { content }
    );
    return res.data.data;
  },
  async deleteComment(commentId: number): Promise<void> {
    await apiClient.delete(`/community/comments/${commentId}`);
  },
  async listTeamRequests(status?: string): Promise<TeamRequestRecord[]> {
    const params = status && status !== 'all' ? { status } : undefined;
    const res = await apiClient.get<ApiResponse<TeamRequestRecord[]>>('/community/team-requests', { params });
    return res.data.data;
  },
  async createTeamRequest(payload: { event_or_project_name: string; roles_needed: string[]; description: string }): Promise<TeamRequestRecord> {
    const res = await apiClient.post<ApiResponse<TeamRequestRecord>>('/community/team-requests', payload);
    return res.data.data;
  },
  async updateTeamRequestStatus(id: number, status: 'open' | 'filled' | 'closed'): Promise<TeamRequestRecord> {
    const res = await apiClient.patch<ApiResponse<TeamRequestRecord>>(`/community/team-requests/${id}/status`, { status });
    return res.data.data;
  },
  async deleteTeamRequest(id: number): Promise<void> {
    await apiClient.delete(`/community/team-requests/${id}`);
  },
  async applyToTeam(
    teamRequestId: number,
    payload: { role_applied: string; message: string }
  ): Promise<TeamJoinRequestRecord> {
    const res = await apiClient.post<ApiResponse<TeamJoinRequestRecord>>(
      `/community/team-requests/${teamRequestId}/apply`,
      payload
    );
    return res.data.data;
  },
  async respondToJoinRequest(
    joinId: number,
    status: 'accepted' | 'declined'
  ): Promise<TeamJoinRequestRecord> {
    const res = await apiClient.patch<ApiResponse<TeamJoinRequestRecord>>(
      `/community/team-join-requests/${joinId}/status`,
      { status }
    );
    return res.data.data;
  },
};

export const facilityService = {
  async listTickets(params?: { status?: string; category?: string }): Promise<FacilityTicketRecord[]> {
    const res = await apiClient.get<ApiResponse<FacilityTicketRecord[]>>('/hostel/tickets', { params });
    return res.data.data;
  },
  async getStats(): Promise<FacilityTicketStats> {
    const res = await apiClient.get<ApiResponse<FacilityTicketStats>>('/hostel/tickets/stats');
    return res.data.data;
  },
  async createTicket(payload: {
    facility_area: string;
    block_or_building: string;
    room_or_location: string;
    issue_category: string;
    title: string;
    description: string;
    urgency: string;
  }): Promise<FacilityTicketRecord> {
    const res = await apiClient.post<ApiResponse<FacilityTicketRecord>>('/hostel/tickets', payload);
    return res.data.data;
  },
  async updateTicketStatus(
    id: number,
    payload: { status: string; assigned_staff?: string; resolution_notes?: string }
  ): Promise<FacilityTicketRecord> {
    const res = await apiClient.patch<ApiResponse<FacilityTicketRecord>>(`/hostel/tickets/${id}/status`, payload);
    return res.data.data;
  },
};

export const adminService = {
  async getStats(): Promise<AdminStatsRecord> {
    const res = await apiClient.get<ApiResponse<AdminStatsRecord>>('/admin/stats');
    return res.data.data;
  },
  async getUsers(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/users');
    return res.data.data;
  },
  async updateUserRole(userId: number, role: 'student' | 'campus_staff' | 'admin'): Promise<any> {
    const res = await apiClient.patch<ApiResponse<any>>(`/admin/users/${userId}/role`, { role });
    return res.data.data;
  },
  async updateUserStatus(userId: number, is_active: boolean): Promise<any> {
    const res = await apiClient.patch<ApiResponse<any>>(`/admin/users/${userId}/status`, { is_active });
    return res.data.data;
  },
  async deleteUser(userId: number): Promise<void> {
    await apiClient.delete(`/admin/users/${userId}`);
  },
  async broadcastAnnouncement(payload: {
    title: string;
    message: string;
    audience: 'all' | 'student' | 'staff_admin';
    link?: string;
  }): Promise<{ sent_count: number; audience: string }> {
    const res = await apiClient.post<ApiResponse<{ sent_count: number; audience: string }>>(
      '/admin/broadcast',
      payload
    );
    return res.data.data;
  },
  async getBroadcasts(): Promise<
    {
      title: string;
      message: string;
      actor_name: string;
      link: string;
      recipient_count: number;
      read_count: number;
      created_at: string;
    }[]
  > {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/broadcasts');
    return res.data.data;
  },
  async deleteBroadcast(title: string, message: string): Promise<void> {
    await apiClient.delete('/admin/broadcasts', { params: { title, message } });
  },
  async getTickets(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/tickets');
    return res.data.data;
  },
  async updateTicketStatus(ticketId: number, status: 'open' | 'acknowledged' | 'in_progress' | 'resolved' | 'rejected'): Promise<void> {
    await apiClient.patch(`/admin/tickets/${ticketId}/status`, { status });
  },
  async getMarketplaceQueue(): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/marketplace');
    return res.data.data;
  },
  async moderateItem(id: number, status: 'available' | 'deactivated' | 'sold'): Promise<void> {
    await apiClient.patch(`/admin/marketplace/${id}/moderate`, { status });
  },
  async deleteMarketplaceItem(id: number): Promise<void> {
    await apiClient.delete(`/admin/marketplace/${id}`);
  },
  async verifyOpportunity(id: number, verification_status: 'verified' | 'unverified' | 'expired'): Promise<void> {
    await apiClient.put(`/admin/opportunities/${id}/verify`, { verification_status });
  },
  async deleteOpportunity(id: number): Promise<void> {
    await apiClient.delete(`/admin/opportunities/${id}`);
  },
  async addQuestion(payload: {
    subject: string;
    topic: string;
    difficulty: string;
    question_text: string;
    options: { id: string; text: string }[];
    correct_option: string;
    explanation: string;
    marks: number;
  }): Promise<void> {
    await apiClient.post('/admin/questions', payload);
  },
  async getAnalytics(): Promise<{
    branch_readiness: { branch: string; students: number; avg_score: number }[];
    role_breakdown: { role: string; count: number }[];
    ticket_breakdown: { status: string; count: number }[];
    funnel: { registered: number; assessed: number; resume_scanned: number; interviewed: number; applied: number };
  }> {
    const res = await apiClient.get<ApiResponse<any>>('/admin/analytics');
    return res.data.data;
  },
  async exportCsv(dataset: 'users' | 'tickets' | 'opportunities'): Promise<void> {
    const res = await apiClient.get(`/admin/export/${dataset}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `campuspilot-${dataset}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const dashboardService = {
  async getSummary(): Promise<DashboardSummaryRecord> {
    const res = await apiClient.get<ApiResponse<DashboardSummaryRecord>>('/dashboard/summary');
    return res.data.data;
  },
};

export interface LiveNotificationRecord {
  id: number;
  user_id: number;
  actor_name: string;
  type: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export const notificationService = {
  async list(): Promise<{ notifications: LiveNotificationRecord[]; unread_count: number }> {
    const res = await apiClient.get<ApiResponse<{ notifications: LiveNotificationRecord[]; unread_count: number }>>(
      '/notifications'
    );
    return res.data.data;
  },
  async markRead(id: number): Promise<void> {
    await apiClient.post(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await apiClient.post('/notifications/read-all');
  },
  async clearAll(): Promise<void> {
    await apiClient.delete('/notifications');
  },
};

export interface LostFoundItemRecord {
  id: number;
  reporter_id: number;
  reporter_name: string;
  campus_name: string;
  item_type: 'lost' | 'found' | 'notice';
  category: string;
  title: string;
  description: string;
  location: string;
  contact_info?: string | null;
  status: 'open' | 'claimed' | 'resolved';
  can_manage: boolean;
  created_at: string;
}

export const lostFoundService = {
  async list(params?: { item_type?: string; status?: string; search?: string }): Promise<LostFoundItemRecord[]> {
    const res = await apiClient.get<ApiResponse<LostFoundItemRecord[]>>('/lost-found', { params });
    return res.data.data;
  },
  async create(payload: {
    item_type: 'lost' | 'found' | 'notice';
    category: string;
    title: string;
    description: string;
    location: string;
    contact_info?: string;
  }): Promise<LostFoundItemRecord> {
    const res = await apiClient.post<ApiResponse<LostFoundItemRecord>>('/lost-found', payload);
    return res.data.data;
  },
  async updateStatus(id: number, status: 'open' | 'claimed' | 'resolved'): Promise<LostFoundItemRecord> {
    const res = await apiClient.patch<ApiResponse<LostFoundItemRecord>>(`/lost-found/${id}/status`, { status });
    return res.data.data;
  },
  async remove(id: number): Promise<void> {
    await apiClient.delete(`/lost-found/${id}`);
  },
};

export interface CalendarEventRecord {
  id: string;
  source_id: number;
  source_type: 'tech' | 'cultural' | 'campus' | 'club_event' | 'opportunity' | 'study_task';
  is_official?: boolean;
  title: string;
  description: string;
  date: string;
  raw_date: string;
  event_time?: string;
  location: string;
  organizer?: string;
  registration_url?: string;
  badge: string;
  rsvp_count?: number;
  has_rsvped?: boolean;
  can_delete?: boolean;
  link: string;
}

export const calendarService = {
  async listEvents(options?: { includeStudy?: boolean; includeDeadlines?: boolean }): Promise<CalendarEventRecord[]> {
    const res = await apiClient.get<ApiResponse<CalendarEventRecord[]>>('/calendar/events', {
      params: {
        include_study: options?.includeStudy ?? false,
        include_deadlines: options?.includeDeadlines ?? false,
      },
    });
    return res.data.data;
  },
  async createCampusEvent(payload: {
    event_category: 'tech' | 'cultural' | 'campus';
    title: string;
    description: string;
    event_date: string;
    event_time?: string;
    venue: string;
    organizer?: string;
    registration_url?: string;
  }): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/calendar/events', payload);
    return res.data.data;
  },
  async toggleCampusRsvp(eventId: number): Promise<{ event_id: number; is_rsvped: boolean; rsvp_count: number }> {
    const res = await apiClient.post<ApiResponse<{ event_id: number; is_rsvped: boolean; rsvp_count: number }>>(
      `/calendar/events/${eventId}/rsvp`
    );
    return res.data.data;
  },
  async deleteCampusEvent(eventId: number): Promise<void> {
    await apiClient.delete(`/calendar/events/${eventId}`);
  },
  async getCampusEventAttendees(eventId: number): Promise<
    {
      user_id: number;
      full_name: string;
      email: string;
      branch: string;
      degree: string;
      graduation_year: number | null;
      rsvped_at: string;
    }[]
  > {
    const res = await apiClient.get<ApiResponse<any[]>>(`/calendar/events/${eventId}/attendees`);
    return res.data.data;
  },
  async exportCampusEventAttendeesCsv(eventId: number): Promise<void> {
    const res = await apiClient.get(`/calendar/events/${eventId}/attendees.csv`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `event-${eventId}-attendees.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
  async downloadIcs(options?: { includeStudy?: boolean; includeDeadlines?: boolean }): Promise<void> {
    const res = await apiClient.get('/calendar/export.ics', {
      params: {
        include_study: options?.includeStudy ?? false,
        include_deadlines: options?.includeDeadlines ?? false,
      },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'amrita-campus-pilot.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export interface DMConversationRecord {
  partner_id: number;
  partner_name: string;
  partner_role: string;
  last_message: string;
  last_context?: string | null;
  last_at: string;
  unread_count: number;
}

export interface DMMessageRecord {
  id: number;
  sender_id: number;
  recipient_id: number;
  subject_context?: string | null;
  body: string;
  is_read: boolean;
  is_mine: boolean;
  created_at: string;
}

export interface DMContactRecord {
  id: number;
  full_name: string;
  role: string;
  campus_name: string;
}

export const messagesService = {
  async listConversations(): Promise<DMConversationRecord[]> {
    const res = await apiClient.get<ApiResponse<DMConversationRecord[]>>('/messages/conversations');
    return res.data.data;
  },
  async listContacts(): Promise<DMContactRecord[]> {
    const res = await apiClient.get<ApiResponse<DMContactRecord[]>>('/messages/contacts');
    return res.data.data;
  },
  async getThread(partnerId: number): Promise<DMMessageRecord[]> {
    const res = await apiClient.get<ApiResponse<DMMessageRecord[]>>(`/messages/thread/${partnerId}`);
    return res.data.data;
  },
  async send(payload: { recipient_id: number; body: string; subject_context?: string }): Promise<DMMessageRecord> {
    const res = await apiClient.post<ApiResponse<DMMessageRecord>>('/messages/send', payload);
    return res.data.data;
  },
  async editMessage(messageId: number, body: string): Promise<DMMessageRecord> {
    const res = await apiClient.patch<ApiResponse<DMMessageRecord>>(`/messages/${messageId}`, { body });
    return res.data.data;
  },
  async deleteMessage(messageId: number): Promise<void> {
    await apiClient.delete(`/messages/${messageId}`);
  },
  async deleteThread(partnerId: number): Promise<void> {
    await apiClient.delete(`/messages/thread/${partnerId}`);
  },
};
