import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { marketplaceService } from '../services/platformService';
import { MarketplaceItemRecord } from '../types/platform';

const CATEGORIES = ['all', 'books', 'calculators_lab', 'electronics', 'furniture', 'tutoring', 'services'];

export const MarketplacePage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();

  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [items, setItems] = useState<MarketplaceItemRecord[]>([]);
  const [myItems, setMyItems] = useState<MarketplaceItemRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [itemCat, setItemCat] = useState('books');
  const [price, setPrice] = useState('500');
  const [condition, setCondition] = useState('used_good');
  const [contactMethod, setContactMethod] = useState('campus_email');
  const [contactDetails, setContactDetails] = useState('');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [all, mine] = await Promise.all([
        marketplaceService.list({
          category: category !== 'all' ? category : undefined,
          search: search.trim() || undefined,
        }),
        marketplaceService.listMine(),
      ]);
      setItems(all);
      setMyItems(mine);
    } catch {
      toastError('Failed to load marketplace listings.');
    } finally {
      setLoading(false);
    }
  }, [category, search, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await marketplaceService.create({
        title: title.trim(),
        category: itemCat,
        description: desc.trim(),
        price: Number(price),
        condition,
        contact_method: contactMethod,
        contact_details: contactDetails.trim(),
      });
      setShowCreate(false);
      setTitle('');
      setDesc('');
      setContactDetails('');
      toastSuccess('Listing published to your campus!');
      loadData();
    } catch {
      toastError('Failed to publish listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, status: 'available' | 'reserved' | 'sold') => {
    try {
      await marketplaceService.updateStatus(id, status);
      toastSuccess(`Marked as ${status}`);
      loadData();
    } catch {
      toastError('Failed to update status.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await marketplaceService.remove(id);
      toastSuccess('Listing removed.');
      loadData();
    } catch {
      toastError('Failed to remove listing.');
    }
  };

  const shown = tab === 'mine' ? myItems : items;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus P2P Marketplace</h1>
          </div>
          <p className="text-sm text-slate-400">Buy and sell textbooks, calculators, furniture, and tutoring services within your campus.</p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowCreate(true)}>
          Post Listing
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('browse')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'browse' ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}>
            Campus Feed ({items.length})
          </button>
          <button type="button" onClick={() => setTab('mine')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'mine' ? 'bg-brand-400 text-white font-semibold' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}>
            My Listings ({myItems.length})
          </button>
        </div>
        {tab === 'browse' && (
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items..." className="rounded-xl bg-slate-900 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-100" />
            </div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs text-slate-100">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c.replace('_', ' ')}</option>)}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : shown.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-slate-400">No campus listings found.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((item) => (
            <Card key={item.id} hoverEffect>
              <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="capitalize">{item.category.replace('_', ' ')}</Badge>
                    <Badge variant={item.status === 'available' ? 'success' : item.status === 'reserved' ? 'warning' : 'default'}>
                      {item.status}
                    </Badge>
                  </div>
                  <h3 className="text-sm font-bold text-slate-100 leading-snug">{item.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{item.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-lg font-black text-emerald-400">₹{item.price}</span>
                    <span className="text-[11px] text-slate-400 capitalize flex items-center gap-1">
                      <Tag className="w-3 h-3" /> {item.condition.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Seller: <span className="text-slate-200">{item.seller_name}</span> • {item.contact_details}
                  </p>
                </div>

                {item.is_owner && (
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => handleStatus(item.id, e.target.value as any)}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-slate-100"
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                    </select>
                    <button type="button" onClick={() => handleDelete(item.id)} className="p-1.5 text-slate-400 hover:text-rose-400" aria-label="Delete listing">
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
        title="Post Campus Marketplace Listing"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button variant="primary" size="sm" isLoading={saving} onClick={handleCreate}>Publish Listing</Button>
          </div>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Item Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Casio fx-991EX Scientific Calculator" />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
              <select value={itemCat} onChange={(e) => setItemCat(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-xs text-slate-100">
                {CATEGORIES.filter((c) => c !== 'all').map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
            </div>
            <Input label="Price (₹)" type="number" min={0} required value={price} onChange={(e) => setPrice(e.target.value)} />
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Condition</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-xs text-slate-100">
                <option value="brand_new">Brand New</option>
                <option value="like_new">Like New</option>
                <option value="used_good">Used - Good</option>
                <option value="used_fair">Used - Fair</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Contact Method</label>
              <select value={contactMethod} onChange={(e) => setContactMethod(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-xs text-slate-100">
                <option value="campus_email">Campus Email</option>
                <option value="hostel_room">Hostel Room</option>
                <option value="phone">Phone</option>
              </select>
            </div>
            <Input label="Contact Details" required value={contactDetails} onChange={(e) => setContactDetails(e.target.value)} placeholder="e.g., Block B, Room 204" />
          </div>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} required placeholder="Describe item condition, pickup location, etc..." className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100" />
        </form>
      </Modal>
    </div>
  );
};
