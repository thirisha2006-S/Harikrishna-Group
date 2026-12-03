'use client';

import { useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { EmptyState, PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { Notification } from '@/lib/types';
import { useToast } from '@/context/ToastContext';

function NotificationsInner() {
  const { toast } = useToast();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.notifications().then((r) => setItems(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const markRead = async (id: string) => {
    await api.markNotificationRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAll = async () => {
    await api.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast('All marked as read');
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <PageHeader
        title="Notifications"
        action={items.some((n) => !n.isRead) ? <button onClick={markAll} className="btn-outline"><Check className="h-4 w-4" /> Mark all read</button> : undefined}
      />
      {items.length === 0 ? (
        <EmptyState title="No notifications" description="Order updates and offers will appear here." />
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <button
              key={n.id}
              onClick={() => markRead(n.id)}
              className={`card flex w-full items-start gap-3 p-4 text-left ${!n.isRead ? 'border-primary-200 bg-primary-50/40' : ''}`}
            >
              <Bell className={`mt-0.5 h-5 w-5 ${n.isRead ? 'text-gray-300' : 'text-primary-700'}`} />
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{n.title}</p>
                <p className="text-sm text-gray-600">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
              </div>
              {!n.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <Protected>
      <NotificationsInner />
    </Protected>
  );
}