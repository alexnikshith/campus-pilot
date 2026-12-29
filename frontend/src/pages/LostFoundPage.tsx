import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  PackageSearch,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { LostFoundItemRecord, lostFoundService } from '../services/platformService';

const CATEGORIES = ['id_card', 'electronics', 'charger', 'books', 'keys', 'wallet', 'bag', 'other'];

export const LostFoundPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [items, setItems] = useState<LostFoundItemRecord[]>([]);
  const [itemType, setItemType] = useState<'all' | 'lost' | 'found' | 'notice'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'claimed' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [fType, setFType] = useState<'lost' | 'found' | 'notice'>('lost');
  const [fCategory, setFCategory] = useState('id_card');
  const [fTitle, setFTitle] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fContact, setFContact] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await lostFoundService.list({
        item_type: itemType !== 'all' ? itemType : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
      });
      setItems(data);
    } catch {
      toastError('Failed to load Lost & Found board.');
    } finally {
      setLoading(false);
    }
  }, [itemType, statusFilter, search, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (fTitle.trim().length < 2 || fDesc.trim().length < 2) {
      toastError('Enter a title and brief description.');
      return;
    }
    setSaving(true);
    try {
      await lostFoundService.create({
        item_type: fType,
        category: fCategory,
        title: fTitle.trim(),
        description: fDesc.trim(),
        location: fLocation.trim() || 'Campus',
        contact_info: fContact.trim() || undefined,
      });
      setShowCreate(false);
      setFTitle('');
      setFLocation('');
      setFContact('');
      setFDesc('');
      toastSuccess('Posted to Campus Lost & Found board!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Could not publish post.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, status: 'open' | 'claimed' | 'resolved') => {
    try {
      await lostFoundService.updateStatus(id, status);
      toastSuccess(`Marked as ${status}.`);
      loadData();
    } catch {
      toastError('Could not update status.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await lostFoundService.remove(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      toastSuccess('Post deleted.');
    } catch {
      toastError('Could not delete post.');
    }
  };

  const typeBadge = (t: string) => {
    if (t === 'lost') return <Badge variant="danger">Lost</Badge>;
    if (t === 'found') return <Badge variant="success">Found</Badge>;
    return <Badge variant="brand">Notice</Badge>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <PackageSearch className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Lost &amp; Found + Notice Board</h1>
          </div>
          <p className="text-sm text-slate-400">
            Report lost ID cards, chargers, keys, or post helpful campus notices for your peers.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowCreate(true)}>
          New Post
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex flex-wrap gap-2">
          {([
            { id: 'all', label: 'All Posts' },
            { id: 'lost', label: 'Lost' },
            { id: 'found', label: 'Found' },
            { id: 'notice', label: 'Notices' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setItemType(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                itemType === t.id ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item or location..."
              className="rounded-xl bg-white border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="claimed">Claimed</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <PackageSearch className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">No items posted yet</p>
            <p className="text-xs text-slate-400">Found a calculator or lost your ID card? Post it here to alert campus.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between bg-white border-slate-800 hover:border-brand-300 transition-colors">
              <CardContent className="p-5 flex flex-col h-full justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {typeBadge(item.item_type)}
                      <Badge variant={item.status === 'open' ? 'warning' : 'success'}>{item.status}</Badge>
                    </div>
                    <span className="text-[10.5px] text-slate-400">{new Date(item.created_at).toLocaleDateString()}</span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="text-[11px] text-slate-400 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                      <span>{item.location} • {item.category.replace('_', ' ')}</span>
                    </p>
                    <p>Posted by <strong className="text-slate-200">{item.reporter_name}</strong></p>
                    {item.contact_info && <p className="text-brand-400 font-medium truncate">Contact: {item.contact_info}</p>}
                  </div>
                </div>

                {item.can_manage && (
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    {item.status === 'open' ? (
                      <Button
                        variant="success"
                        size="sm"
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => handleStatus(item.id, item.item_type === 'notice' ? 'resolved' : 'claimed')}
                      >
                        {item.item_type === 'notice' ? 'Mark Resolved' : 'Mark Claimed'}
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => handleStatus(item.id, 'open')}>
                        Reopen
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 transition-colors"
                      aria-label="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
        title="Post to Lost & Found / Notice Board"
        description="Share details clearly so campus peers can help quickly."
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={saving} onClick={() => handleCreate()}>Publish Post</Button>
          </div>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Post Type</label>
              <select value={fType} onChange={(e) => setFType(e.target.value as any)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                <option value="lost">Lost Item</option>
                <option value="found">Found Item</option>
                <option value="notice">Campus Notice</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
              <select value={fCategory} onChange={(e) => setFCategory(e.target.value)} className="w-full rounded-xl bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
            </div>
          </div>
          <Input label="Title" required value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="e.g., Black Casio Calculator near AB-2" />
          <Input label="Location" value={fLocation} onChange={(e) => setFLocation(e.target.value)} placeholder="e.g., Library 2nd Floor / Canteen" />
          <Input label="Contact (Email / Room)" value={fContact} onChange={(e) => setFContact(e.target.value)} placeholder="Optional — defaults to your email" />
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
            <textarea
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              rows={3}
              required
              placeholder="Describe identifying marks, time, or notice details..."
              className="w-full rounded-xl bg-white border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
