'use client';

import { useEffect, useState } from 'react';
import { Heart, MessageSquare, Plus } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { PageHeader, Spinner, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import type { CommunityPost } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export default function CommunityPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api.community().then((r) => setPosts(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createPost({ title, body, images: [] });
      toast('Posted to community');
      setTitle('');
      setBody('');
      setShowForm(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const like = async (id: string) => {
    try {
      const r = (await api.likePost(id)) as { data: { likes: number } };
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, likes: r.data.likes } : p)));
    } catch {
      /* ignore */
    }
  };

  return (
    <Protected>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <PageHeader
          title="Farmer Community"
          subtitle="Tips, questions and photos from fellow poultry farmers"
          action={user ? <button onClick={() => setShowForm((v) => !v)} className="btn-primary"><Plus className="h-4 w-4" /> New Post</button> : undefined}
        />

        {showForm && (
          <form onSubmit={submit} className="card mb-5 space-y-3 p-5">
            <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <textarea className="input h-24" placeholder="Share your question or tip..." value={body} onChange={(e) => setBody(e.target.value)} required />
            <div className="flex gap-2">
              <button disabled={busy} className="btn-primary">{busy ? 'Posting...' : 'Post'}</button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-outline">Cancel</button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : posts.length === 0 ? (
          <EmptyState title="No posts yet" description="Be the first to share a tip with the community." />
        ) : (
          <div className="space-y-4">
            {posts.map((p) => (
              <div key={p.id} className="card p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-primary-900">
                    {p.user?.customerProfile ? `${p.user.customerProfile.firstName} ${p.user.customerProfile.lastName}` : 'Farmer'}
                  </p>
                  <span className="text-xs text-gray-400">{new Date(p.createdAt).toLocaleDateString('en-IN')}</span>
                </div>
                <h3 className="mt-1 font-semibold text-gray-900">{p.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{p.body}</p>
                <button onClick={() => like(p.id)} className="mt-3 flex items-center gap-1 text-sm text-gray-500 hover:text-red-600">
                  <Heart className="h-4 w-4" /> {p.likes}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Protected>
  );
}