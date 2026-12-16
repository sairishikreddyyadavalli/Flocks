import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCheck, ImagePlus, Megaphone, Reply, Send, Trash2, X } from 'lucide-react';
import { apiFetch, apiUpload, createFlockWebSocket } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockMessage, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { ErrorState, LoadingState } from '@/components/ui';

export function FlockChatPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();
  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [messages, setMessages] = useState<FlockMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<FlockMessage | null>(null);
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadChat = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const detail = await apiFetch<{ flock: FlockSummary }>(`/flocks/${flockId}`);
      setFlock(detail.flock);
      const data = await apiFetch<{ messages: FlockMessage[] }>(`/flocks/${flockId}/messages`);
      setMessages(data.messages);
    } catch (err: any) {
      setError(err.message || 'Chat access restricted to Flock members.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadChat();
  }, [flockId, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!user || !flockId) return;
    const ws = createFlockWebSocket();
    if (!ws) return;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe_flock', flockId }));
    };
    ws.onmessage = (ev) => {
      try {
        const event = JSON.parse(ev.data);
        if (event.type === 'chat_message') {
          setMessages((prev) => (prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message]));
        } else if (event.type === 'chat_deleted') {
          setMessages((prev) =>
            prev.map((m) => (m.id === event.messageId ? { ...m, is_deleted: true, content: 'This message was deleted.', image_url: null } : m)),
          );
        }
      } catch {
        // Ignore
      }
    };

    return () => ws.close();
  }, [flockId, user?.id]);

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !flockId) return;
    const url = await apiUpload(file, flockId, 'chat');
    setImageUrl(url);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flockId || (!text.trim() && !imageUrl)) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: FlockMessage }>(`/flocks/${flockId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          content: text.trim() || 'Shared an image',
          image_url: imageUrl,
          reply_to_id: replyTo?.id ?? null,
          is_announcement: isAnnouncement,
        }),
      });
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setText('');
      setImageUrl(null);
      setReplyTo(null);
      setIsAnnouncement(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const deleteMessage = async (messageId: string) => {
    if (!flockId) return;
    await apiFetch(`/flocks/${flockId}/messages/${messageId}`, { method: 'DELETE' });
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, is_deleted: true, content: 'This message was deleted.', image_url: null } : m)),
    );
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in as a Flock member to open private group chat.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Connecting to private Flock chat..." />;
  if (error && messages.length === 0 && flock?.user_membership_status !== 'joined') {
    return (
      <div>
        {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={false} />}
        <ErrorState message={error} />
      </div>
    );
  }

  const isLeader = flock?.user_role === 'owner' || flock?.user_role === 'admin';

  return (
    <div className="flex flex-col min-h-[calc(100vh-140px)]">
      {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={true} />}

      <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col px-4 py-4">
        <div className="flex-1 rounded-2xl border border-border bg-card flex flex-col overflow-hidden shadow-subtle">
          <div className="px-4 py-3 border-b border-border bg-secondary/30 flex items-center justify-between text-xs">
            <span className="font-bold">Private Group Chat · Encrypted Session & RBAC Protected</span>
            <span className="text-emerald-600 dark:text-primary font-semibold">● Real-time WebSocket Active</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[55vh]">
            {messages.map((m) => {
              const mine = m.sender_id === user.id;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 border ${
                      m.is_announcement
                        ? 'bg-[#E5F76D]/25 border-[#005445] dark:border-[#E5F76D]'
                        : mine
                        ? 'bg-[#005445] text-white border-transparent'
                        : 'bg-secondary/50 border-border text-foreground'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-[11px] font-bold opacity-90">
                        {m.sender.full_name}
                        {m.is_announcement && ' · 📢 Announcement'}
                      </span>
                      <div className="flex items-center gap-1 opacity-75">
                        {!m.is_deleted && (
                          <button type="button" onClick={() => setReplyTo(m)} title="Reply">
                            <Reply className="h-3 w-3" />
                          </button>
                        )}
                        {(mine || isLeader) && !m.is_deleted && (
                          <button type="button" onClick={() => deleteMessage(m.id)} title="Delete">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {m.reply_preview && (
                      <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-black/15 text-[11px] border-l-2 border-[#E5F76D]">
                        <strong>{m.reply_preview.sender_name}:</strong> {m.reply_preview.content}
                      </div>
                    )}

                    <p className={`text-sm ${m.is_deleted ? 'italic opacity-70' : ''}`}>{m.content}</p>
                    {m.image_url && (
                      <img src={m.image_url} alt="Chat media" className="mt-2 rounded-xl max-h-56 object-cover" />
                    )}

                    <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] opacity-75">
                      <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {mine && (
                        <span className="inline-flex items-center gap-0.5">
                          <CheckCheck className="h-3 w-3" /> {m.read_by_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={sendMessage} className="p-3 border-t border-border bg-background space-y-2">
            {replyTo && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-secondary text-xs">
                <span>Replying to <strong>{replyTo.sender.full_name}</strong>: {replyTo.content.slice(0, 60)}</span>
                <button type="button" onClick={() => setReplyTo(null)}><X className="h-3.5 w-3.5" /></button>
              </div>
            )}
            {imageUrl && (
              <div className="flex items-center gap-2 text-xs">
                <img src={imageUrl} alt="Attachment" className="h-12 w-12 rounded object-cover" />
                <button type="button" onClick={() => setImageUrl(null)} className="text-destructive">Remove photo</button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="p-2.5 rounded-xl border border-border hover:bg-secondary cursor-pointer" title="Share image">
                <ImagePlus className="h-4 w-4" />
                <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
              </label>
              {isLeader && (
                <button
                  type="button"
                  onClick={() => setIsAnnouncement(!isAnnouncement)}
                  title="Toggle Organizer Announcement"
                  className={`p-2.5 rounded-xl border transition ${
                    isAnnouncement ? 'bg-[#E5F76D] text-[#003B30] border-[#005445]' : 'border-border hover:bg-secondary'
                  }`}
                >
                  <Megaphone className="h-4 w-4" />
                </button>
              )}
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Message your Flock..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-input bg-card text-sm"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] font-extrabold text-xs"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
