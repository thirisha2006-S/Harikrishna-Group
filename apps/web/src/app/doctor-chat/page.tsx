'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Plus, Stethoscope, Bot } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { DoctorMessage, DoctorSession } from '@/lib/types';
import { useToast } from '@/context/ToastContext';

const QUICK = [
  'Vaccination schedule for layers',
  'My hens stopped laying eggs',
  'Best feed for broilers',
  'How to deworm my flock',
];

function DoctorChatInner() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<DoctorSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DoctorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = async (id: string) => {
    const r = await api.doctorMessages(id);
    setMessages(r.data);
    setActiveId(id);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const newSession = async (firstMessage?: string) => {
    const r = await api.createDoctorSession({});
    const s = r.data;
    setSessions((prev) => [s, ...prev]);
    await loadMessages(s.id);
    if (firstMessage) {
      await sendTo(s.id, firstMessage);
    }
  };

  const sendTo = async (id: string, text: string) => {
    setSending(true);
    try {
      const r = await api.sendDoctorMessage(id, text);
      setMessages((prev) => [...prev, r.data.userMessage, r.data.doctorMessage]);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !activeId) return;
    setInput('');
    await sendTo(activeId, text);
  };

  useEffect(() => {
    (async () => {
      try {
        const r = await api.doctorSessions();
        setSessions(r.data);
        if (r.data.length > 0) {
          await loadMessages(r.data[0].id);
        } else {
          await newSession();
        }
      } catch (err) {
        toast((err as Error).message, 'error');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <PageHeader
        title="Poultry Doctor Chat"
        subtitle="Ask the Harikrishna Group care assistant about your flock"
        action={
          <button onClick={() => newSession()} className="btn-primary">
            <Plus className="h-4 w-4" /> New Chat
          </button>
        }
      />

      <div className="card flex h-[65vh] flex-col overflow-hidden">
        <div className="flex items-center gap-2 border-b border-gray-100 bg-primary-50 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-700 text-white"><Stethoscope className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-semibold text-primary-900">Dr. Poultry Assistant</p>
            <p className="text-xs text-green-700">● Online · automated guidance</p>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="mx-auto max-w-md rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-600">
                  <Bot className="mx-auto mb-2 h-8 w-8 text-primary-600" />
                  Hi! I can help with vaccination, feeding, egg production, disease symptoms, deworming and housing. What's happening with your birds?
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.sender === 'USER' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
                      m.sender === 'USER'
                        ? 'rounded-br-sm bg-primary-700 text-white'
                        : 'rounded-bl-sm bg-gray-100 text-gray-800'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-2 text-sm text-gray-500">Typing…</div>
                </div>
              )}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        <div className="border-t border-gray-100 p-3">
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
            {QUICK.map((q) => (
              <button
                key={q}
                onClick={() => activeId && sendTo(activeId, q)}
                className="whitespace-nowrap rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-600 hover:border-primary-400 hover:text-primary-700"
              >
                {q}
              </button>
            ))}
          </div>
          <form onSubmit={send} className="flex items-center gap-2">
            <input
              className="input flex-1"
              placeholder="Describe the problem with your birds..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button disabled={sending || !input.trim()} className="btn-primary px-4">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {sessions.length > 1 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium uppercase text-gray-500">Previous chats</p>
          <div className="flex flex-col gap-2">
            {sessions.slice(1).map((s) => (
              <button
                key={s.id}
                onClick={() => loadMessages(s.id)}
                className={`card p-3 text-left text-sm hover:border-primary-300 ${activeId === s.id ? 'border-primary-500' : ''}`}
              >
                <span className="font-medium text-gray-800">{s.subject ?? 'Untitled chat'}</span>
                <span className="ml-2 text-xs text-gray-400">{new Date(s.updatedAt).toLocaleDateString('en-IN')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DoctorChatPage() {
  return (
    <Protected>
      <DoctorChatInner />
    </Protected>
  );
}