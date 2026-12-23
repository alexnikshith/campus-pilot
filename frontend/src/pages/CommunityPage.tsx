import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { communityService } from '../services/platformService';
import { ClubRecord, CommunityPostRecord, TeamRequestRecord } from '../types/platform';

export const CommunityPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [tab, setTab] = useState<'feed' | 'clubs' | 'teams'>('feed');
  const [clubs, setClubs] = useState<ClubRecord[]>([]);
  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [teams, setTeams] = useState<TeamRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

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
  const [clubCategory, setClubCategory] = useState('technical');
  const [clubDesc, setClubDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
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
      toastError('Failed to load campus community data.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleJoinToggle = async (clubId: number) => {
    try {
      const res = await communityService.toggleClub(clubId);
      toastSuccess(res.is_member ? 'Joined club!' : 'Left club.');
      loadData();
    } catch {
      toastError('Could not update membership.');
    }
  };

  const handleCreatePost = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!postTitle.trim() || !postContent.trim()) {
      toastError('Please enter both a title and post content.');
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
    } catch {
      toastError('Failed to create post.');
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
    } catch {
      toastError('Failed to create club.');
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
    } catch {
      toastError('Failed to post team request.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Technical Community</h1>
          </div>
          <p className="text-sm text-slate-400">Discover campus clubs, share project showcases, and find hackathon teammates.</p>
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
              tab === t.id ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : tab === 'feed' ? (
        <div className="space-y-4">
          {posts.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="brand" className="capitalize">{p.post_type.replace('_', ' ')}</Badge>
                    <span className="text-xs text-slate-400">by {p.author_name}</span>
                  </div>
                  {p.is_author && (
                    <button
                      type="button"
                      onClick={async () => {
                        await communityService.deletePost(p.id);
                        toastSuccess('Post deleted');
                        loadData();
                      }}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-brand-400" /> {p.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">{p.content}</p>
                <div className="flex flex-wrap gap-1.5">
                  {p.tags.map((tg) => (
                    <span key={tg} className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">#{tg}</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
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
                <Button variant={c.is_member ? 'outline' : 'primary'} size="sm" onClick={() => handleJoinToggle(c.id)}>
                  {c.is_member ? 'Leave Club' : 'Join Club'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((tr) => (
            <Card key={tr.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant={tr.status === 'open' ? 'success' : 'default'}>{tr.status}</Badge>
                  <span className="text-xs text-slate-400">by {tr.creator_name}</span>
                </div>
                <h3 className="text-base font-bold text-slate-100">{tr.event_or_project_name}</h3>
                <p className="text-xs text-slate-300">{tr.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {tr.roles_needed.map((r) => <Badge key={r} variant="warning">{r}</Badge>)}
                </div>
                {tr.is_creator && tr.status === 'open' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      await communityService.updateTeamRequestStatus(tr.id, 'filled');
                      toastSuccess('Marked team as filled');
                      loadData();
                    }}
                  >
                    Mark Filled
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* New Post Modal */}
      <Modal
        isOpen={showPostModal}
        onClose={() => setShowPostModal(false)}
        title="Publish Community Post"
        footer={<div className="flex justify-end gap-2 w-full"><Button variant="outline" size="sm" onClick={() => setShowPostModal(false)}>Cancel</Button><Button variant="primary" size="sm" onClick={handleCreatePost}>Publish</Button></div>}
      >
        <form onSubmit={handleCreatePost} className="space-y-3">
          <Input label="Title" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} />
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Type</label>
            <select value={postType} onChange={(e) => setPostType(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100">
              <option value="project_showcase">Project Showcase</option>
              <option value="idea">Idea</option>
              <option value="event_announcement">Event Announcement</option>
              <option value="general">General</option>
            </select>
          </div>
          <textarea value={postContent} onChange={(e) => setPostContent(e.target.value)} rows={4} placeholder="Share details..." className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100" />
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
          <textarea value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} rows={3} placeholder="Describe what you're building..." className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100" />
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
            <select value={clubCategory} onChange={(e) => setClubCategory(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100">
              <option value="technical">Technical</option>
              <option value="cultural">Cultural</option>
              <option value="sports">Sports</option>
              <option value="entrepreneurship">Entrepreneurship</option>
              <option value="research">Research</option>
            </select>
          </div>
          <textarea value={clubDesc} onChange={(e) => setClubDesc(e.target.value)} rows={3} placeholder="What does this club build, host, or explore?" className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100" />
        </form>
      </Modal>
    </div>
  );
};
