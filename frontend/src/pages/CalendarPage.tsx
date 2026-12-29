import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CalendarEventRecord, calendarService, communityService } from '../services/platformService';

const normalizeExternalUrl = (raw?: string) => {
  const url = (raw || '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
};

export const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { success: toastSuccess, error: toastError } = useToast();
  const canHostEvents = user?.role === 'admin' || user?.role === 'campus_staff';

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'tech' | 'cultural' | 'campus' | 'club_event' | 'study_task' | 'opportunity'>('all');
  // By default, only official Tech/Cultural/Campus/Club events are shown — students opt in to overlays!
  const [includeStudy, setIncludeStudy] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cp_cal_include_study') === 'true';
    } catch {
      return false;
    }
  });
  const [includeDeadlines, setIncludeDeadlines] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cp_cal_include_deadlines') === 'true';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Admin / Staff Add Event modal
  const [showCreate, setShowCreate] = useState(false);
  const [fCategory, setFCategory] = useState<'tech' | 'cultural' | 'campus'>('tech');
  const [fTitle, setFTitle] = useState('');
  const [fDate, setFDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [fTime, setFTime] = useState('10:00 AM');
  const [fVenue, setFVenue] = useState('Main Auditorium');
  const [fOrganizer, setFOrganizer] = useState('');
  const [fUrl, setFUrl] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // Admin / Staff Attendees modal
  const [attendeeEvent, setAttendeeEvent] = useState<CalendarEventRecord | null>(null);
  const [attendees, setAttendees] = useState<
    { user_id: number; full_name: string; email: string; branch: string; degree: string; graduation_year: number | null; rsvped_at: string }[]
  >([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);
  const [exportingAttendees, setExportingAttendees] = useState(false);

  const openAttendees = async (ev: CalendarEventRecord) => {
    setAttendeeEvent(ev);
    setLoadingAttendees(true);
    setAttendees([]);
    try {
      const list = await calendarService.getCampusEventAttendees(ev.source_id);
      setAttendees(list);
    } catch (err: any) {
      toastError(err?.message || 'Could not load attendees (disabled in Demo Mode).');
    } finally {
      setLoadingAttendees(false);
    }
  };

  const handleExportAttendees = async () => {
    if (!attendeeEvent) return;
    setExportingAttendees(true);
    try {
      await calendarService.exportCampusEventAttendeesCsv(attendeeEvent.source_id);
      toastSuccess('Attendees CSV downloaded!');
    } catch (err: any) {
      toastError(err?.message || 'Could not export attendees.');
    } finally {
      setExportingAttendees(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await calendarService.listEvents({ includeStudy, includeDeadlines });
      setEvents(data);
    } catch {
      toastError('Failed to load campus events.');
    } finally {
      setLoading(false);
    }
  }, [includeStudy, includeDeadlines, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleStudyOverlay = (checked: boolean) => {
    setIncludeStudy(checked);
    try {
      localStorage.setItem('cp_cal_include_study', String(checked));
    } catch {
      // ignore
    }
    if (!checked && filter === 'study_task') setFilter('all');
  };

  const toggleDeadlinesOverlay = (checked: boolean) => {
    setIncludeDeadlines(checked);
    try {
      localStorage.setItem('cp_cal_include_deadlines', String(checked));
    } catch {
      // ignore
    }
    if (!checked && filter === 'opportunity') setFilter('all');
  };

  const handleCreateEvent = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (fTitle.trim().length < 2 || fDesc.trim().length < 2) {
      toastError('Enter a title and description for the event.');
      return;
    }
    setSaving(true);
    try {
      await calendarService.createCampusEvent({
        event_category: fCategory,
        title: fTitle.trim(),
        description: fDesc.trim(),
        event_date: fDate,
        event_time: fTime.trim() || undefined,
        venue: fVenue.trim() || 'Main Auditorium',
        organizer: fOrganizer.trim() || undefined,
        registration_url: normalizeExternalUrl(fUrl) || undefined,
      });
      setShowCreate(false);
      setFTitle('');
      setFDesc('');
      setFOrganizer('');
      setFUrl('');
      toastSuccess('Campus event published!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Could not publish event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId: number) => {
    try {
      await calendarService.deleteCampusEvent(eventId);
      toastSuccess('Event removed.');
      loadData();
    } catch {
      toastError('Could not delete event.');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await calendarService.downloadIcs({ includeStudy, includeDeadlines });
      toastSuccess('Downloaded amrita-campus-pilot.ics!');
    } catch {
      toastError('Could not export calendar.');
    } finally {
      setExporting(false);
    }
  };

  const handleRsvp = async (ev: CalendarEventRecord) => {
    try {
      const res = ev.is_official
        ? await calendarService.toggleCampusRsvp(ev.source_id)
        : await communityService.toggleEventRsvp(ev.source_id);
      toastSuccess(res.is_rsvped ? 'RSVP confirmed!' : 'RSVP removed.');
      loadData();
    } catch {
      toastError('Could not update RSVP.');
    }
  };

  const filtered = filter === 'all' ? events : events.filter((e) => e.source_type === filter);

  const grouped = filtered.reduce<Record<string, CalendarEventRecord[]>>((acc, ev) => {
    const key = ev.date || 'Upcoming';
    if (!acc[key]) acc[key] = [];
    acc[key].push(ev);
    return acc;
  }, {});

  const typeBadge = (t: CalendarEventRecord['source_type']) => {
    if (t === 'tech') return <Badge variant="brand">Tech Event</Badge>;
    if (t === 'cultural') return <Badge variant="warning">Cultural Event</Badge>;
    if (t === 'campus') return <Badge variant="success">Campus Event</Badge>;
    if (t === 'club_event') return <Badge variant="brand">Club Event</Badge>;
    if (t === 'opportunity') return <Badge variant="outline">Job Deadline</Badge>;
    return <Badge variant="default">Study Plan</Badge>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <CalendarDays className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Events &amp; Calendar</h1>
          </div>
          <p className="text-sm text-slate-400">
            Official Tech, Cultural &amp; Campus events hosted by administrators — optionally overlay your personal Study Plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            isLoading={exporting}
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExport}
          >
            Export .ics
          </Button>
          {canHostEvents && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setShowCreate(true)}
            >
              Add Campus Event
            </Button>
          )}
        </div>
      </div>

      {/* Filters + Optional Personal Overlays */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex flex-wrap gap-2">
          {([
            { id: 'all', label: `All (${events.length})` },
            { id: 'tech', label: `Tech (${events.filter((e) => e.source_type === 'tech').length})` },
            { id: 'cultural', label: `Cultural (${events.filter((e) => e.source_type === 'cultural').length})` },
            { id: 'campus', label: `Campus (${events.filter((e) => e.source_type === 'campus').length})` },
            { id: 'club_event', label: `Club (${events.filter((e) => e.source_type === 'club_event').length})` },
            ...(includeStudy ? [{ id: 'study_task' as const, label: `Study (${events.filter((e) => e.source_type === 'study_task').length})` }] : []),
            ...(includeDeadlines ? [{ id: 'opportunity' as const, label: `Deadlines (${events.filter((e) => e.source_type === 'opportunity').length})` }] : []),
          ]).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as typeof filter)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                filter === t.id ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Student Optional Personal Overlays */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
            <input
              type="checkbox"
              checked={includeStudy}
              onChange={(e) => toggleStudyOverlay(e.target.checked)}
              className="accent-brand-400 w-4 h-4 rounded"
            />
            Include My Study Plan
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
            <input
              type="checkbox"
              checked={includeDeadlines}
              onChange={(e) => toggleDeadlinesOverlay(e.target.checked)}
              className="accent-brand-400 w-4 h-4 rounded"
            />
            Include Job Deadlines
          </label>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <CalendarDays className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">No upcoming campus events posted yet</p>
            <p className="text-xs text-slate-400">
              {canHostEvents
                ? 'Click "Add Campus Event" above to publish a Tech, Cultural, or Campus event.'
                : 'Check back soon for official Tech, Cultural & Campus events — or toggle "Include My Study Plan" above!'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([dateKey, dayEvents]) => (
            <div key={dateKey} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-400 border border-brand-800 text-xs font-bold">
                  {dateKey}
                </span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dayEvents.map((ev) => {
                  const isRsvpEvent = ev.is_official || ev.source_type === 'club_event';
                  return (
                    <Card key={ev.id} className="bg-white border-slate-800 hover:border-brand-300 transition-colors">
                      <CardContent className="p-4 flex flex-col justify-between gap-3 h-full">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {typeBadge(ev.source_type)}
                              {ev.organizer && <Badge variant="outline">{ev.organizer}</Badge>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {isRsvpEvent && (
                                <span className="text-[11px] text-slate-400">{ev.rsvp_count ?? 0} going</span>
                              )}
                              {ev.can_delete && ev.is_official && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvent(ev.source_id)}
                                  className="p-1 text-slate-400 hover:text-rose-500 rounded"
                                  aria-label="Delete campus event"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <h3 className="text-sm font-bold text-slate-100">{ev.title}</h3>
                          <p className="text-xs text-slate-300 leading-relaxed">{ev.description}</p>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                            {ev.event_time && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-brand-400" /> {ev.event_time}
                              </span>
                            )}
                            {ev.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-brand-400" /> {ev.location}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <div className="flex items-center gap-2">
                            {isRsvpEvent && (
                              <Button
                                variant={ev.has_rsvped ? 'success' : 'primary'}
                                size="sm"
                                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                onClick={() => handleRsvp(ev)}
                              >
                                {ev.has_rsvped ? 'Going' : 'RSVP'}
                              </Button>
                            )}
                            {canHostEvents && ev.is_official && (
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Users className="w-3.5 h-3.5" />}
                                onClick={() => openAttendees(ev)}
                              >
                                Attendees
                              </Button>
                            )}
                          </div>

                          {ev.registration_url ? (
                            <a
                              href={normalizeExternalUrl(ev.registration_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:underline"
                            >
                              Register <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : ev.link && ev.link !== '/calendar' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                              onClick={() => navigate(ev.link)}
                            >
                              Open
                            </Button>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin / Staff Attendees Modal */}
      {canHostEvents && attendeeEvent && (
        <Modal
          isOpen={true}
          onClose={() => setAttendeeEvent(null)}
          size="lg"
          title={`Attendees — ${attendeeEvent.title}`}
          description={`${attendees.length} student(s) RSVPed`}
          footer={
            <div className="flex items-center justify-between w-full">
              <Button variant="outline" size="sm" onClick={() => setAttendeeEvent(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={attendees.length === 0}
                isLoading={exportingAttendees}
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExportAttendees}
              >
                Export CSV
              </Button>
            </div>
          }
        >
          {loadingAttendees ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : attendees.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No students have RSVPed yet.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto sidebar-scroll">
              {attendees.map((a) => (
                <div
                  key={a.user_id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-100 truncate">{a.full_name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{a.email}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {a.branch && <Badge variant="brand">{a.branch}</Badge>}
                    {a.graduation_year && <Badge variant="outline">{a.graduation_year}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* Admin / Staff Create Campus Event Modal */}
      {canHostEvents && (
        <Modal
          isOpen={showCreate}
          onClose={() => setShowCreate(false)}
          title="Host Official Campus Event"
          description="Publish Tech, Cultural, or Campus events visible to all students."
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button variant="primary" size="sm" isLoading={saving} onClick={() => handleCreateEvent()}>
                Publish Event
              </Button>
            </div>
          }
        >
          <form onSubmit={handleCreateEvent} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Event Category</label>
                <select
                  value={fCategory}
                  onChange={(e) => setFCategory(e.target.value as 'tech' | 'cultural' | 'campus')}
                  className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100"
                >
                  <option value="tech">Tech Event (Hackathon / Workshop / Contest)</option>
                  <option value="cultural">Cultural Event (Fest / Music / Drama / Art)</option>
                  <option value="campus">Campus Event (Seminar / Sports / Orientation)</option>
                </select>
              </div>
              <Input label="Event Title" required value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="e.g., Anokha Tech Fest Kickoff" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input label="Date" type="date" required value={fDate} onChange={(e) => setFDate(e.target.value)} />
              <Input label="Time" value={fTime} onChange={(e) => setFTime(e.target.value)} placeholder="e.g., 10:00 AM" />
              <Input label="Venue" value={fVenue} onChange={(e) => setFVenue(e.target.value)} placeholder="Main Auditorium" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Organizer / Club" value={fOrganizer} onChange={(e) => setFOrganizer(e.target.value)} placeholder="e.g., Amrita FOSS / Cultural Council" />
              <Input label="Registration URL (Optional)" value={fUrl} onChange={(e) => setFUrl(e.target.value)} placeholder="https://..." />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
              <textarea
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                rows={3}
                required
                placeholder="Share event agenda, eligibility, prizes, or entry details..."
                className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
