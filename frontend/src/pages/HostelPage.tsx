import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Plus, Wrench } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { facilityService } from '../services/platformService';
import { FacilityTicketRecord, FacilityTicketStats } from '../types/platform';

export const HostelPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'campus_staff';

  const [tickets, setTickets] = useState<FacilityTicketRecord[]>([]);
  const [stats, setStats] = useState<FacilityTicketStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [area, setArea] = useState('hostel');
  const [block, setBlock] = useState('Aryabhata Block B');
  const [room, setRoom] = useState('');
  const [category, setCategory] = useState('water');
  const [urgency, setUrgency] = useState('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, st] = await Promise.all([
        facilityService.listTickets(),
        facilityService.getStats(),
      ]);
      setTickets(list);
      setStats(st);
    } catch {
      toastError('Failed to load maintenance tickets.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (title.trim().length < 2 || !room.trim() || description.trim().length < 2) {
      toastError('Please fill in title (2+ chars), room/location, and description (2+ chars).');
      return;
    }
    setSaving(true);
    try {
      await facilityService.createTicket({
        facility_area: area,
        block_or_building: block.trim(),
        room_or_location: room.trim(),
        issue_category: category,
        title: title.trim(),
        description: description.trim(),
        urgency,
      });
      setShowCreate(false);
      setRoom('');
      setTitle('');
      setDescription('');
      toastSuccess('Maintenance ticket submitted!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to submit maintenance ticket.');
    } finally {
      setSaving(false);
    }
  };

  const handleStaffStatus = async (ticketId: number, status: string) => {
    try {
      await facilityService.updateTicketStatus(ticketId, { status });
      toastSuccess(`Ticket marked ${status}`);
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update ticket.');
    }
  };

  const statusBadge = (s: string) => {
    if (s === 'resolved') return <Badge variant="success">Resolved</Badge>;
    if (s === 'in_progress' || s === 'acknowledged') return <Badge variant="warning">{s.replace('_', ' ')}</Badge>;
    if (s === 'rejected') return <Badge variant="danger">Rejected</Badge>;
    return <Badge variant="brand">Open</Badge>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Wrench className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Hostel & Campus Facility Services</h1>
          </div>
          <p className="text-sm text-slate-400">
            Report water, electrical, WiFi, or maintenance issues and track live resolution progress.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowCreate(true)}>
          Report Issue
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Total Tickets</p><p className="text-2xl font-black text-slate-100">{stats?.total ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Open</p><p className="text-2xl font-black text-brand-400">{stats?.open ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">In Progress</p><p className="text-2xl font-black text-amber-400">{stats?.in_progress ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-400">Resolved</p><p className="text-2xl font-black text-emerald-400">{stats?.resolved ?? 0}</p></CardContent></Card>
      </div>

      {loading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : tickets.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-slate-400">No facility tickets submitted yet.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {statusBadge(t.status)}
                    <Badge variant="outline" className="capitalize">{t.issue_category.replace('_', ' ')}</Badge>
                    <Badge variant={t.urgency === 'emergency' || t.urgency === 'high' ? 'danger' : 'default'}>
                      {t.urgency}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-slate-100">{t.title}</h3>
                  <p className="text-xs text-slate-300">{t.description}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>{t.block_or_building} • {t.room_or_location}</span>
                    <span>•</span>
                    <Clock className="w-3 h-3" /> {new Date(t.created_at).toLocaleString()}
                  </p>
                  {(t.assigned_staff || t.resolution_notes) && (
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                      {t.assigned_staff && <span className="font-semibold text-emerald-400">Assigned: {t.assigned_staff}. </span>}
                      {t.resolution_notes}
                    </div>
                  )}
                </div>

                {isStaff && (
                  <div className="flex flex-col gap-2 shrink-0">
                    <select
                      value={t.status}
                      onChange={(e) => handleStaffStatus(t.id, e.target.value)}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      <option value="open">Open</option>
                      <option value="acknowledged">Acknowledged</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    {t.status === 'resolved' && (
                      <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Closed
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        title="Report Maintenance Issue"
        footer={<div className="flex justify-end gap-2 w-full"><Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button><Button variant="primary" size="sm" isLoading={saving} onClick={handleCreate}>Submit Ticket</Button></div>}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Issue Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., WiFi router offline on 2nd floor" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Facility Area</label>
              <select value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100">
                <option value="hostel">Hostel</option>
                <option value="academic_block">Academic Block</option>
                <option value="lab">Lab</option>
                <option value="cafeteria">Cafeteria</option>
                <option value="sports">Sports</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100">
                <option value="water">Water</option>
                <option value="electricity">Electricity</option>
                <option value="internet_wifi">Internet / WiFi</option>
                <option value="carpentry">Carpentry</option>
                <option value="cleanliness">Cleanliness</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Block / Building" required value={block} onChange={(e) => setBlock(e.target.value)} />
            <Input label="Room / Location" required value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Room B-204" />
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Urgency</label>
              <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-xs text-slate-100">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
          </div>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} required placeholder="Describe the issue clearly..." className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100" />
        </form>
      </Modal>
    </div>
  );
};
