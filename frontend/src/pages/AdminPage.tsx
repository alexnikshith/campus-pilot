import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Users, Database, ShoppingBag } from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { adminService } from '../services/platformService';
import { AdminStatsRecord } from '../types/platform';

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const allowed = user?.role === 'admin' || user?.role === 'campus_staff';

  const [stats, setStats] = useState<AdminStatsRecord | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const [st, us, mk] = await Promise.all([
        adminService.getStats(),
        adminService.getUsers(),
        adminService.getMarketplaceQueue(),
      ]);
      setStats(st);
      setUsers(us);
      setItems(mk);
    } catch {
      toastError('Failed to load admin console metrics.');
    } finally {
      setLoading(false);
    }
  }, [allowed, toastError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <Card>
        <CardContent className="p-10 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-100">Restricted Console</h2>
          <p className="text-xs text-slate-400">This panel requires administrator or campus staff privileges.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="p-2 rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Campus Admin & Oversight Console</h1>
        </div>
        <p className="text-sm text-slate-400">Institutional metrics across PlacementPilot and all 5 Campus Super-App pillars.</p>
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Students', val: stats?.total_students ?? 0 },
              { label: 'Assessment Attempts', val: stats?.completed_attempts ?? 0 },
              { label: 'Resumes Scanned', val: stats?.total_resumes ?? 0 },
              { label: 'Mock Interviews', val: stats?.total_mock_interviews ?? 0 },
              { label: 'Study Plans', val: stats?.total_study_plans ?? 0 },
              { label: 'Lecture Notes', val: stats?.total_lecture_notes ?? 0 },
              { label: 'Verified Opportunities', val: `${stats?.verified_opportunities ?? 0}/${stats?.total_opportunities ?? 0}` },
              { label: 'Open Facility Tickets', val: stats?.open_facility_tickets ?? 0 },
            ].map((k) => (
              <Card key={k.label}>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-400 flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-brand-400" /> {k.label}</p>
                  <p className="text-2xl font-black text-slate-100 mt-1">{k.val}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-400" /> Campus Directory ({users.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {users.map((u) => (
                    <div key={u.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-100">{u.full_name}</p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                      </div>
                      <Badge variant={u.role === 'admin' ? 'danger' : u.role === 'campus_staff' ? 'warning' : 'brand'}>
                        {u.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-brand-400" /> Marketplace Moderation ({items.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {items.map((it) => (
                    <div key={it.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-100 truncate">{it.title}</p>
                        <p className="text-[11px] text-slate-400">₹{it.price} • {it.status}</p>
                      </div>
                      <Button
                        variant={it.status === 'deactivated' ? 'success' : 'danger'}
                        size="sm"
                        onClick={async () => {
                          const next = it.status === 'deactivated' ? 'available' : 'deactivated';
                          await adminService.moderateItem(it.id, next);
                          toastSuccess(`Item marked ${next}`);
                          loadData();
                        }}
                      >
                        {it.status === 'deactivated' ? 'Restore' : 'Deactivate'}
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
