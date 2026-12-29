import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Download,
  MapPin,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { CalendarEventRecord, calendarService, communityService } from '../services/platformService';

export const CalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const { success: toastSuccess, error: toastError } = useToast();
  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'club_event' | 'opportunity' | 'study_task'>('all');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await calendarService.listEvents();
      setEvents(data);
    } catch {
      toastError('Failed to load campus calendar.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await calendarService.downloadIcs();
      toastSuccess('Downloaded amrita-campus-pilot.ics — import into Google/Apple/Outlook Calendar!');
    } catch {
      toastError('Could not export calendar.');
    } finally {
      setExporting(false);
    }
  };

  const handleRsvp = async (eventId: number) => {
    try {
      const res = await communityService.toggleEventRsvp(eventId);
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
    if (t === 'club_event') return <Badge variant="brand">Club Event</Badge>;
    if (t === 'opportunity') return <Badge variant="warning">Deadline</Badge>;
    return <Badge variant="success">Study Plan</Badge>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <CalendarDays className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Events &amp; Placement Calendar</h1>
          </div>
          <p className="text-sm text-slate-400">
            Unified schedule of club events, verified job deadlines, and your personal study plan tasks.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          isLoading={exporting}
          leftIcon={<Download className="w-3.5 h-3.5" />}
          onClick={handleExport}
        >
          Export .ics
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4">
        {([
          { id: 'all', label: `All (${events.length})` },
          { id: 'club_event', label: `Club Events (${events.filter((e) => e.source_type === 'club_event').length})` },
          { id: 'opportunity', label: `Deadlines (${events.filter((e) => e.source_type === 'opportunity').length})` },
          { id: 'study_task', label: `Study Tasks (${events.filter((e) => e.source_type === 'study_task').length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              filter === t.id ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-400">
            No upcoming items match this filter.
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
                {dayEvents.map((ev) => (
                  <Card key={ev.id} className="bg-white border-slate-800 hover:border-brand-300 transition-colors">
                    <CardContent className="p-4 flex flex-col justify-between gap-3 h-full">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {typeBadge(ev.source_type)}
                            <Badge variant="outline">{ev.badge}</Badge>
                          </div>
                          {ev.source_type === 'club_event' && (
                            <span className="text-[11px] text-slate-400">{ev.rsvp_count ?? 0} going</span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-100">{ev.title}</h3>
                        <p className="text-xs text-slate-300">{ev.description}</p>
                        {ev.location && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-brand-400" /> {ev.location}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                        {ev.source_type === 'club_event' ? (
                          <Button
                            variant={ev.has_rsvped ? 'success' : 'primary'}
                            size="sm"
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => handleRsvp(ev.source_id)}
                          >
                            {ev.has_rsvped ? 'Going' : 'RSVP'}
                          </Button>
                        ) : (
                          <span />
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                          onClick={() => navigate(ev.link)}
                        >
                          Open
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
