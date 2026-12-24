import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { ClubWorkspaceModal } from '../components/community/ClubWorkspaceModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { communityService } from '../services/platformService';
import { ClubRecord, CommunityPostRecord, TeamRequestRecord } from '../types/platform';

export const CommunityPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const isAdminOrStaff = user?.role === 'admin' || user?.role === 'campus_staff';

  const [tab, setTab] = useState<'feed' | 'clubs' | 'teams'>('feed');
  const [clubs, setClubs] = useState<ClubRecord[]>([]);
  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [teams, setTeams] = useState<TeamRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [openComments, setOpenComments] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [likingId, setLikingId] = useState<number | null>(null);
  const [commentingId, setCommentingId] = useState<number | null>(null);

  const [showPostModal, setShowPostModal] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postType, setPostType] = useState('project_showcase');
  const [postContent, setPostContent] = useState('');
  const [postTags, setPostTags] = useState('');

  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamEvent, setTeamEvent] = useState('');
  const [teamRoles, setTeamRoles] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  const [showClubModal, setShowClubModal] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubCategory, setClubCategory] = useState('coding');
  const [clubDesc, setClubDesc] = useState('');
  const [activeClubId, setActiveClubId] = useState<number | null>(null);

  // Team Finder contact & join request state
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [applyTeam, setApplyTeam] = useState<TeamRequestRecord | null>(null);
  const [applyRole, setApplyRole] = useState('');
  const [applyMsg, setApplyMsg] = useState('');
  const [applyingTeam, setApplyingTeam] = useState(false);

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      toastSuccess(`Copied ${email}`);
      setTimeout(() => setCopiedEmail((prev) => (prev === email ? null : prev)), 2000);
    } catch {
      toastError('Could not copy email.');
    }
  };

  const handleApplyToTeam = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!applyTeam || !applyRole.trim()) {
      toastError('Select or enter the role you are applying for.');
      return;
    }
    setApplyingTeam(true);
    try {
      await communityService.applyToTeam(applyTeam.id, {
        role_applied: applyRole.trim(),
        message: applyMsg.trim(),
      });
      toastSuccess(`Join request sent to ${applyTeam.creator_name}!`);
      setApplyTeam(null);
      setApplyRole('');
      setApplyMsg('');
      loadData({ silent: true });
    } catch (err: any) {
      toastError(err?.message || 'Could not send join request.');
    } finally {
      setApplyingTeam(false);
    }
  };

  const handleRespondApplicant = async (joinId: number, status: 'accepted' | 'declined') => {
    try {
      await communityService.respondToJoinRequest(joinId, status);
      toastSuccess(`Applicant ${status}! They've been notified.`);
      loadData({ silent: true });
    } catch (err: any) {
      toastError(err?.message || 'Could not update applicant status.');
    }
  };

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const [c, p, t] = await Promise.all([
        communityService.listClubs(),
        communityService.listPosts(),
        communityService.listTeamRequests(),
      ]);
      setClubs(c);
      setPosts(p);
      setTeams(t);
    } catch {
      if (!opts?.silent) toastError('Failed to load campus community data.');
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
    // Auto-refresh community feed, likes, comments & clubs every 8s when tab is visible
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadData({ silent: true });
      }
    }, 8000);
    const onFocus = () => loadData({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadData]);

  const handleJoinToggle = async (clubId: number) => {
    try {
      const res = await communityService.toggleClub(clubId);
      toastSuccess(res.is_member ? 'Joined club!' : 'Left club.');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Could not update membership.');
    }
  };

  const handleCreatePost = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (postTitle.trim().length < 2 || postContent.trim().length < 2) {
      toastError('Please enter at least 2 characters for both title and content.');
      return;
    }
    try {
      await communityService.createPost({
        post_type: postType,
        title: postTitle.trim(),
        content: postContent.trim(),
        tags: postTags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      setShowPostModal(false);
      setPostTitle('');
      setPostContent('');
      setPostTags('');
      toastSuccess('Published to campus feed!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to create post.');
    }
  };

  const handleToggleLike = async (postId: number) => {
    if (likingId === postId) return;
    setLikingId(postId);
    try {
      const res = await communityService.togglePostLike(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, is_liked: res.is_liked, like_count: res.like_count }
            : p
        )
      );
    } catch (err: any) {
      toastError(err?.message || 'Could not update like.');
    } finally {
      setLikingId(null);
    }
  };

  const handleAddComment = async (postId: number) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setCommentingId(postId);
    try {
      const newComment = await communityService.addComment(postId, text);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                comment_count: (p.comment_count ?? 0) + 1,
                comments: [...(p.comments ?? []), newComment],
              }
            : p
        )
      );
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setOpenComments((prev) => ({ ...prev, [postId]: true }));
      toastSuccess('Comment posted!');
    } catch (err: any) {
      toastError(err?.message || 'Failed to post comment.');
    } finally {
      setCommentingId(null);
    }
  };

  const handleDeleteComment = async (postId: number, commentId: number) => {
    try {
      await communityService.deleteComment(commentId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                comment_count: Math.max(0, (p.comment_count ?? 1) - 1),
                comments: (p.comments ?? []).filter((c) => c.id !== commentId),
              }
            : p
        )
      );
      toastSuccess('Comment deleted.');
    } catch (err: any) {
      toastError(err?.message || 'Could not delete comment.');
    }
  };

  const handleCreateClub = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (clubName.trim().length < 3 || clubDesc.trim().length < 10) {
      toastError('Enter a club name (3+ chars) and description (10+ chars).');
      return;
    }
    try {
      await communityService.createClub({
        name: clubName.trim(),
        category: clubCategory,
        description: clubDesc.trim(),
      });
      setShowClubModal(false);
      setClubName('');
      setClubDesc('');
      toastSuccess('Campus club created!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to create club.');
    }
  };

  const handleCreateTeam = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const roles = teamRoles.split(',').map((r) => r.trim()).filter(Boolean);
    if (!teamEvent.trim() || roles.length === 0) {
      toastError('Enter the event name and at least one required role.');
      return;
    }
    try {
      await communityService.createTeamRequest({
        event_or_project_name: teamEvent.trim(),
        roles_needed: roles,
        description: teamDesc.trim(),
      });
      setShowTeamModal(false);
      setTeamEvent('');
      setTeamRoles('');
      setTeamDesc('');
      toastSuccess('Teammate request posted!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to post team request.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Technical Community</h1>
          </div>
          <p className="text-sm text-slate-400">Discover campus clubs, share project showcases, like & comment, and find hackathon teammates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowClubModal(true)}>
            Create Club
          </Button>
          <Button variant="outline" size="sm" leftIcon={<UserPlus className="w-4 h-4" />} onClick={() => setShowTeamModal(true)}>
            Find Teammates
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowPostModal(true)}>
            New Post
          </Button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-800 pb-4">
        {[
          { id: 'feed', label: `Showcase Feed (${posts.length})` },
          { id: 'clubs', label: `Campus Clubs (${clubs.length})` },
          { id: 'teams', label: `Team Finder (${teams.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === t.id ? 'bg-brand-400 text-white font-semibold' : 'bg-white text-slate-400 border border-slate-800 hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : tab === 'feed' ? (
        posts.length === 0 ? (
          <Card><CardContent className="p-10 text-center text-sm text-slate-400">No community posts yet. Publish the first one!</CardContent></Card>
        ) : (
          <div className="space-y-4">
            {posts.map((p) => {
              const comments = p.comments ?? [];
              const commentsOpen = Boolean(openComments[p.id]);
              return (
                <Card key={p.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="brand" className="capitalize">{p.post_type.replace('_', ' ')}</Badge>
                        <span className="text-xs font-medium text-slate-300">by {p.author_name}</span>
                        <span className="text-[11px] text-slate-400">• {new Date(p.created_at).toLocaleString()}</span>
                      </div>
                      {(p.is_author || isAdminOrStaff) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await communityService.deletePost(p.id);
                              toastSuccess('Post deleted');
                              loadData();
                            } catch (err: any) {
                              toastError(err?.message || 'Could not delete post.');
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Delete post"
                          aria-label="Delete post"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-brand-400 shrink-0" /> {p.title}
                    </h3>
                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">{p.content}</p>

                    {p.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {p.tags.map((tg) => (
                          <span key={tg} className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-950 border border-slate-800 text-slate-300">
                            #{tg}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Like & Comment Action Bar */}
                    <div className="pt-3 border-t border-slate-800 flex items-center gap-3">
                      <button
                        type="button"
                        disabled={likingId === p.id}
                        onClick={() => handleToggleLike(p.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          p.is_liked
                            ? 'bg-brand-50 text-brand-400 border-brand-800'
                            : 'bg-white text-slate-300 border-slate-800 hover:border-brand-300 hover:text-brand-400'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" fill={p.is_liked ? 'currentColor' : 'none'} />
                        <span>{p.like_count ?? 0}</span>
                        <span>{p.is_liked ? 'Liked' : 'Like'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOpenComments((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          commentsOpen
                            ? 'bg-brand-50 text-brand-400 border-brand-800'
                            : 'bg-white text-slate-300 border-slate-800 hover:border-brand-300 hover:text-brand-400'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{p.comment_count ?? comments.length}</span>
                        <span>{(p.comment_count ?? comments.length) === 1 ? 'Comment' : 'Comments'}</span>
                      </button>
                    </div>

                    {/* Expandable Comments Thread */}
                    {commentsOpen && (
                      <div className="pt-3 space-y-3">
                        {comments.length === 0 ? (
                          <p className="text-[11px] text-slate-400">No comments yet. Be the first to reply!</p>
                        ) : (
                          <div className="space-y-2">
                            {comments.map((c) => (
                              <div
                                key={c.id}
                                className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                    <span className="text-xs font-semibold text-slate-100">{c.author_name}</span>
                                    <span className="text-[10px] text-slate-400">{new Date(c.created_at).toLocaleString()}</span>
                                  </div>
                                  <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">{c.content}</p>
                                </div>
                                {c.can_delete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(p.id, c.id)}
                                    className="p-1 text-slate-400 hover:text-rose-400 transition-colors shrink-0"
                                    title="Delete comment"
                                    aria-label="Delete comment"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleAddComment(p.id);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            value={commentDrafts[p.id] || ''}
                            onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder="Write a comment..."
                            className="flex-1 rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            isLoading={commentingId === p.id}
                            disabled={!(commentDrafts[p.id] || '').trim()}
                            leftIcon={<Send className="w-3.5 h-3.5" />}
                          >
                            Post
                          </Button>
                        </form>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : tab === 'clubs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clubs.map((c) => (
            <Card key={c.id} hoverEffect>
              <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="brand" className="capitalize">{c.category}</Badge>
                    {c.is_official && <Badge variant="success">Official</Badge>}
                  </div>
                  <h3 className="text-base font-bold text-slate-100">{c.name}</h3>
                  <p className="text-xs text-slate-400">{c.description}</p>
                  <p className="text-[11px] text-slate-500">{c.member_count} members • Lead: {c.lead_name}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" className="flex-1" onClick={() => setActiveClubId(c.id)}>
                    Open Club
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleJoinToggle(c.id)}>
                    {c.is_member ? 'Leave' : 'Join'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        teams.length === 0 ? (
          <Card><CardContent className="p-10 text-center text-sm text-slate-400">No open team requests yet. Click &ldquo;Find Teammates&rdquo; to post yours!</CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((tr) => {
              const canManageTeam = tr.is_creator || isAdminOrStaff;
              const applicants = tr.join_requests ?? [];
              return (
                <Card key={tr.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={tr.status === 'open' ? 'success' : 'default'} className="capitalize">{tr.status}</Badge>
                        <span className="text-xs font-medium text-slate-300">by {tr.creator_name}</span>
                      </div>
                      {canManageTeam && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await communityService.deleteTeamRequest(tr.id);
                              toastSuccess('Team request deleted.');
                              loadData({ silent: true });
                            } catch (err: any) {
                              toastError(err?.message || 'Could not delete team request.');
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-rose-400"
                          title="Delete team request"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-100">{tr.event_or_project_name}</h3>
                    <p className="text-xs text-slate-200 leading-relaxed">{tr.description}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {tr.roles_needed.map((r) => <Badge key={r} variant="warning">{r}</Badge>)}
                    </div>

                    {/* Direct Lead Contact Box */}
                    {tr.creator_email && (
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                        <a
                          href={`mailto:${tr.creator_email}?subject=${encodeURIComponent(`Team Request: ${tr.event_or_project_name}`)}`}
                          className="inline-flex items-center gap-1.5 text-brand-400 hover:underline font-medium truncate"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{tr.creator_email}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyEmail(tr.creator_email!)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-800 hover:border-brand-300 text-[11px] font-medium text-slate-200"
                        >
                          {copiedEmail === tr.creator_email ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                      {!tr.is_creator && tr.status === 'open' ? (
                        <div className="flex items-center gap-2">
                          <Button
                            variant={tr.my_join_status ? 'outline' : 'primary'}
                            size="sm"
                            leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setApplyTeam(tr);
                              setApplyRole(tr.roles_needed[0] || '');
                              setApplyMsg('');
                            }}
                          >
                            {tr.my_join_status === 'accepted'
                              ? 'Accepted! (View)'
                              : tr.my_join_status === 'pending'
                                ? 'Request Sent (Update)'
                                : tr.my_join_status === 'declined'
                                  ? 'Re-apply'
                                  : 'Request to Join'}
                          </Button>
                          {tr.my_join_status && (
                            <Badge variant={tr.my_join_status === 'accepted' ? 'success' : tr.my_join_status === 'declined' ? 'danger' : 'warning'} className="capitalize">
                              {tr.my_join_status}
                            </Badge>
                          )}
                        </div>
                      ) : canManageTeam && tr.status === 'open' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            await communityService.updateTeamRequestStatus(tr.id, 'filled');
                            toastSuccess('Marked team as filled');
                            loadData({ silent: true });
                          }}
                        >
                          Mark Filled
                        </Button>
                      ) : <span />}
                      <span className="text-[11px] text-slate-400">
                        {tr.join_requests_count ?? applicants.length} applicant{(tr.join_requests_count ?? applicants.length) === 1 ? '' : 's'}
                      </span>
                    </div>

                    {/* Applicants Queue (Creator / Admin Only) */}
                    {canManageTeam && applicants.length > 0 && (
                      <div className="pt-3 border-t border-slate-800 space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Incoming Requests ({applicants.length})
                        </p>
                        {applicants.map((jr) => (
                          <div key={jr.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-100">{jr.applicant_name}</span>
                                <span className="ml-2 text-[11px] text-brand-400">{jr.applicant_email}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="warning">{jr.role_applied}</Badge>
                                <Badge variant={jr.status === 'accepted' ? 'success' : jr.status === 'declined' ? 'danger' : 'outline'} className="capitalize">
                                  {jr.status}
                                </Badge>
                              </div>
                            </div>
                            {jr.message && <p className="text-[11px] text-slate-300">{jr.message}</p>}
                            {jr.status === 'pending' && (
                              <div className="flex gap-2 pt-1">
                                <Button variant="success" size="sm" onClick={() => handleRespondApplicant(jr.id, 'accepted')}>
                                  Accept
                                </Button>
                                <Button variant="danger" size="sm" onClick={() => handleRespondApplicant(jr.id, 'declined')}>
                                  Decline
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* New Post Modal */}
      <Modal
        isOpen={showPostModal}
        onClose={() => setShowPostModal(false)}
        title="Publish Community Post"
        footer={<div className="flex justify-end gap-2 w-full"><Button variant="outline" size="sm" onClick={() => setShowPostModal(false)}>Cancel</Button><Button variant="primary" size="sm" onClick={handleCreatePost}>Publish</Button></div>}
      >
        <form onSubmit={handleCreatePost} className="space-y-3">
          <Input label="Title" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="e.g., Looking for Hackathon Team" />
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Type</label>
            <select value={postType} onChange={(e) => setPostType(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
              <option value="project_showcase">Project Showcase</option>
              <option value="idea">Idea</option>
              <option value="event_announcement">Event Announcement</option>
              <option value="general">General</option>
            </select>
          </div>
          <textarea value={postContent} onChange={(e) => setPostContent(e.target.value)} rows={4} placeholder="Share details..." className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100" />
          <Input label="Tags (comma separated)" value={postTags} onChange={(e) => setPostTags(e.target.value)} placeholder="React, FastAPI, Hackathon" />
        </form>
      </Modal>

      {/* New Team Request Modal */}
      <Modal
        isOpen={showTeamModal}
        onClose={() => setShowTeamModal(false)}
        title="Find Hackathon / Project Teammates"
        footer={<div className="flex justify-end gap-2 w-full"><Button variant="outline" size="sm" onClick={() => setShowTeamModal(false)}>Cancel</Button><Button variant="primary" size="sm" onClick={handleCreateTeam}>Post Request</Button></div>}
      >
        <form onSubmit={handleCreateTeam} className="space-y-3">
          <Input label="Event / Project Name" required value={teamEvent} onChange={(e) => setTeamEvent(e.target.value)} placeholder="e.g., Smart India Hackathon 2026" />
          <Input label="Roles Needed (comma separated)" required value={teamRoles} onChange={(e) => setTeamRoles(e.target.value)} placeholder="Frontend, ML Engineer, UI/UX" />
          <textarea value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} rows={3} placeholder="Describe what you're building..." className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100" />
        </form>
      </Modal>

      {/* Create Club Modal */}
      <Modal
        isOpen={showClubModal}
        onClose={() => setShowClubModal(false)}
        title="Create Campus Club"
        footer={<div className="flex justify-end gap-2 w-full"><Button variant="outline" size="sm" onClick={() => setShowClubModal(false)}>Cancel</Button><Button variant="primary" size="sm" onClick={handleCreateClub}>Create Club</Button></div>}
      >
        <form onSubmit={handleCreateClub} className="space-y-3">
          <Input label="Club Name" required value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="e.g., Systems & Cloud Guild" />
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
            <select value={clubCategory} onChange={(e) => setClubCategory(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
              <option value="coding">Coding</option>
              <option value="robotics">Robotics</option>
              <option value="ai">AI</option>
              <option value="cultural">Cultural</option>
              <option value="design">Design</option>
              <option value="entrepreneurship">Entrepreneurship</option>
            </select>
          </div>
          <textarea value={clubDesc} onChange={(e) => setClubDesc(e.target.value)} rows={3} placeholder="What does this club build, host, or explore?" className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100" />
        </form>
      </Modal>
      {/* Club Workspace Modal */}
      <ClubWorkspaceModal
        clubId={activeClubId}
        onClose={() => setActiveClubId(null)}
        onChanged={loadData}
      />

      {/* Apply / Request to Join Team Modal */}
      <Modal
        isOpen={Boolean(applyTeam)}
        onClose={() => setApplyTeam(null)}
        title={applyTeam ? `Request to Join — ${applyTeam.event_or_project_name}` : 'Request to Join'}
        description={applyTeam ? `Team lead: ${applyTeam.creator_name} (${applyTeam.creator_email || 'campus member'})` : undefined}
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setApplyTeam(null)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={applyingTeam} onClick={handleApplyToTeam}>Send Request</Button>
          </div>
        }
      >
        <form onSubmit={handleApplyToTeam} className="space-y-3">
          <Input
            label="Role You're Applying For"
            required
            value={applyRole}
            onChange={(e) => setApplyRole(e.target.value)}
            placeholder="e.g., Test Engineer, Backend, UI/UX"
          />
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Intro / Skills / Phone (Optional)</label>
            <textarea
              value={applyMsg}
              onChange={(e) => setApplyMsg(e.target.value)}
              rows={3}
              placeholder="Share your experience, GitHub/skills, or phone/WhatsApp so the lead can reach you..."
              className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
