import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  Clock,
  Copy,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { marketplaceService } from '../services/platformService';
import { MarketplaceItemRecord } from '../types/platform';

const CATEGORIES = ['all', 'books', 'calculators_lab', 'electronics', 'furniture', 'tutoring', 'services'];
const CONDITIONS = ['all', 'brand_new', 'like_new', 'used_good', 'used_fair'];

const formatLabel = (val: string) =>
  val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const MarketplacePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { success: toastSuccess, error: toastError } = useToast();

  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [scope, setScope] = useState<'campus' | 'all'>('campus');
  const [items, setItems] = useState<MarketplaceItemRecord[]>([]);
  const [myItems, setMyItems] = useState<MarketplaceItemRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState<MarketplaceItemRecord | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [itemCat, setItemCat] = useState('books');
  const [price, setPrice] = useState('500');
  const [condition, setCondition] = useState('used_good');
  const [contactMethod, setContactMethod] = useState('campus_email');
  const [contactDetails, setContactDetails] = useState(user?.email || '');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [all, mine] = await Promise.all([
        marketplaceService.list({
          category: category !== 'all' ? category : undefined,
          condition: conditionFilter !== 'all' ? conditionFilter : undefined,
          search: search.trim() || undefined,
          scope,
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
  }, [category, conditionFilter, search, scope, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyContact = async (item: MarketplaceItemRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await navigator.clipboard.writeText(item.contact_details);
      setCopiedId(item.id);
      toastSuccess(`Copied contact: ${item.contact_details}`);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      toastError('Could not copy automatically. Please select and copy the contact details.');
    }
  };

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (title.trim().length < 3 || desc.trim().length < 10) {
      toastError('Please provide a clear title (3+ chars) and description (10+ chars).');
      return;
    }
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
      setPrice('500');
      toastSuccess('Listing published to the campus marketplace!');
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to publish listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, status: 'available' | 'reserved' | 'sold') => {
    try {
      const updated = await marketplaceService.updateStatus(id, status);
      toastSuccess(`Marked as ${formatLabel(status)}`);
      if (selectedItem?.id === id) setSelectedItem(updated);
      loadData();
    } catch {
      toastError('Failed to update status.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await marketplaceService.remove(id);
      toastSuccess('Listing removed.');
      if (selectedItem?.id === id) setSelectedItem(null);
      loadData();
    } catch {
      toastError('Failed to remove listing.');
    }
  };

  const contactIcon = (method: string) => {
    if (method === 'phone') return <Phone className="w-3.5 h-3.5 text-brand-400" />;
    if (method === 'hostel_room') return <Building2 className="w-3.5 h-3.5 text-brand-400" />;
    return <Mail className="w-3.5 h-3.5 text-brand-400" />;
  };

  const canManage = (item: MarketplaceItemRecord) =>
    item.is_owner || user?.role === 'admin' || user?.role === 'campus_staff';

  const shown = tab === 'mine' ? myItems : items;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="p-2 rounded-xl bg-brand-50 text-brand-400 border border-brand-800">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus P2P Marketplace</h1>
          </div>
          <p className="text-sm text-slate-400">
            Buy and sell textbooks, calculators, furniture, and tutoring services within{' '}
            <span className="font-semibold text-brand-400 capitalize">
              {(user?.campus_name || 'your campus').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim()}
            </span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-3.5 h-3.5" />} onClick={loadData}>
            Refresh
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowCreate(true)}>
            Post Listing
          </Button>
        </div>
      </div>

      {/* Tabs + Scope + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'browse' ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
            }`}
          >
            Marketplace Feed ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'mine' ? 'bg-brand-400 text-white' : 'bg-white text-slate-300 border border-slate-800 hover:border-brand-300'
            }`}
          >
            My Listings ({myItems.length})
          </button>

          {tab === 'browse' && (
            <div className="flex items-center rounded-lg border border-slate-800 bg-white p-0.5 ml-1">
              <button
                type="button"
                onClick={() => setScope('campus')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  scope === 'campus' ? 'bg-brand-50 text-brand-400' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                My Campus
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  scope === 'all' ? 'bg-brand-50 text-brand-400' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                All Campuses
              </button>
            </div>
          )}
        </div>

        {tab === 'browse' && (
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items, seller, campus..."
                className="rounded-lg bg-white border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Categories' : formatLabel(c)}
                </option>
              ))}
            </select>
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="rounded-lg bg-white border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Conditions' : formatLabel(c)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <ShoppingBag className="w-9 h-9 text-slate-500 mx-auto" />
            <h3 className="text-sm font-bold text-slate-100">
              {tab === 'mine' ? 'You have not posted any listings yet' : 'No listings found for the selected filters'}
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {tab === 'browse' && scope === 'campus'
                ? `Showing listings matching "${user?.campus_name || 'your campus'}". You can also check all registered campuses.`
                : 'Try clearing your search or posting a new listing.'}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              {tab === 'browse' && scope === 'campus' && (
                <Button variant="outline" size="sm" onClick={() => setScope('all')}>
                  Browse All Campuses
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
                Post Listing
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((item) => (
            <Card
              key={item.id}
              hoverEffect
              className="cursor-pointer flex flex-col justify-between"
              onClick={() => setSelectedItem(item)}
            >
              <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{formatLabel(item.category)}</Badge>
                    <Badge variant={item.status === 'available' ? 'success' : item.status === 'reserved' ? 'warning' : 'default'}>
                      {formatLabel(item.status)}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-100 leading-snug">{item.title}</h3>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1 truncate">
                      <Building2 className="w-3 h-3 text-brand-400 shrink-0" />
                      <span className="truncate">{item.campus_name}</span>
                    </p>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">{item.description}</p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xl font-black text-brand-400">₹{Number(item.price).toLocaleString('en-IN')}</span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
                      <Tag className="w-3 h-3" /> {formatLabel(item.condition)}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-850 border border-slate-800 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5 font-medium truncate">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {item.seller_name}
                        {item.is_owner && <span className="text-[10px] text-brand-400 font-bold">(You)</span>}
                      </span>
                      <span className="flex items-center gap-1 text-slate-400 shrink-0">
                        <Clock className="w-3 h-3" />
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
                      <span className="flex items-center gap-1.5 text-slate-200 truncate">
                        {contactIcon(item.contact_method)}
                        <span className="truncate">{item.contact_details}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopyContact(item, e)}
                        className="shrink-0 p-1 rounded hover:bg-white text-slate-400 hover:text-brand-400 transition-colors"
                        title="Copy contact"
                        aria-label="Copy contact"
                      >
                        {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {canManage(item) && (
                  <div
                    className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      value={item.status}
                      onChange={(e) => handleStatus(item.id, e.target.value as any)}
                      className="rounded-lg bg-white border border-slate-700 px-2.5 py-1 text-xs text-slate-100"
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-50 transition-colors"
                      aria-label="Delete listing"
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

      {/* Item Detail Modal */}
      {selectedItem && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedItem(null)}
          size="lg"
          title={selectedItem.title}
          description={`${formatLabel(selectedItem.category)} • Posted ${new Date(selectedItem.created_at).toLocaleString()}`}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
              <div className="flex items-center gap-2">
                {String(selectedItem.seller_id) !== String(user?.id) && (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<MessageSquare className="w-4 h-4" />}
                    onClick={() => {
                      const target = selectedItem;
                      setSelectedItem(null);
                      navigate(`/messages?partner=${target.seller_id}&context=${encodeURIComponent(target.title)}`);
                    }}
                  >
                    Message Seller
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={copiedId === selectedItem.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  onClick={() => handleCopyContact(selectedItem)}
                >
                  {copiedId === selectedItem.id ? 'Contact Copied' : 'Copy Seller Contact'}
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-850 border border-slate-800">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Asking Price</p>
                <p className="text-3xl font-black text-brand-400">₹{Number(selectedItem.price).toLocaleString('en-IN')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={selectedItem.status === 'available' ? 'success' : selectedItem.status === 'reserved' ? 'warning' : 'default'}>
                  {formatLabel(selectedItem.status)}
                </Badge>
                <Badge variant="outline">{formatLabel(selectedItem.condition)}</Badge>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Description</h4>
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{selectedItem.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-850 border border-slate-800 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 font-semibold uppercase text-[10px]">Seller & Campus</span>
                <p className="font-semibold text-slate-100">{selectedItem.seller_name}</p>
                <p className="text-slate-300 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-brand-400" /> {selectedItem.campus_name}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-semibold uppercase text-[10px]">Contact ({formatLabel(selectedItem.contact_method)})</span>
                <p className="font-semibold text-slate-100 flex items-center gap-1.5">
                  {contactIcon(selectedItem.contact_method)} {selectedItem.contact_details}
                </p>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Listing Modal */}
      <Modal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        size="lg"
        title="Post Campus Marketplace Listing"
        description={`Will be visible to students on ${user?.campus_name || 'your campus'}.`}
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" isLoading={saving} onClick={handleCreate}>
              Publish Listing
            </Button>
          </div>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Item Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Casio fx-991EX Scientific Calculator" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
              <select value={itemCat} onChange={(e) => setItemCat(e.target.value)} className="w-full rounded-lg bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                  <option key={c} value={c}>{formatLabel(c)}</option>
                ))}
              </select>
            </div>
            <Input label="Price (₹)" type="number" min={0} required value={price} onChange={(e) => setPrice(e.target.value)} />
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Condition</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full rounded-lg bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                {CONDITIONS.filter((c) => c !== 'all').map((c) => (
                  <option key={c} value={c}>{formatLabel(c)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Contact Method</label>
              <select value={contactMethod} onChange={(e) => setContactMethod(e.target.value)} className="w-full rounded-lg bg-white border border-slate-700 px-3 py-2 text-xs text-slate-100">
                <option value="campus_email">Campus Email</option>
                <option value="hostel_room">Hostel Room</option>
                <option value="phone">Phone</option>
              </select>
            </div>
            <Input label="Contact Details" required value={contactDetails} onChange={(e) => setContactDetails(e.target.value)} placeholder="e.g., Block B, Room 204 or email" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Description</label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={4}
              required
              placeholder="Describe item condition, age, pickup location, whether price is negotiable..."
              className="w-full rounded-lg bg-white border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-brand-400"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
