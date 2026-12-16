import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { EyeOff, Flag, ImagePlus, MessageSquare, Pin, ShieldCheck } from 'lucide-react';
import { apiFetch, apiUpload } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockComment, FlockPost, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

const EMOJIS = ['👍', '🔥', '🙌', '❤️'];

export function FlockCommunityPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();
  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [posts, setPosts] = useState<FlockPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [postType, setPostType] = useState<FlockPost['post_type']>('update');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const [openComments, setOpenComments] = useState<Record<string, FlockComment[]>>({});
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});

  const loadFeed = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const detail = await apiFetch<{ flock: FlockSummary }>(`/flocks/${flockId}`);
      setFlock(detail.flock);
      if (user) {
        const feed = await apiFetch<{ posts: FlockPost[] }>(`/flocks/${flockId}/posts`);
        setPosts(feed.posts);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load community feed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [flockId, user?.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !flockId) return;
    const url = await apiUpload(file, flockId, 'post');
    setImageUrl(url);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flockId || !content.trim()) return;
    setPosting(true);
    try {
      await apiFetch(`/flocks/${flockId}/posts`, {
        method: 'POST',
        body: JSON.stringify({ post_type: postType, content, image_url: imageUrl }),
      });
      setContent('');
      setImageUrl(null);
      await loadFeed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const toggleReaction = async (postId: string, emoji: string) => {
    if (!flockId) return;
    await apiFetch(`/flocks/${flockId}/posts/${postId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
    await loadFeed();
  };

  const loadComments = async (postId: string) => {
    if (!flockId) return;
    const data = await apiFetch<{ comments: FlockComment[] }>(`/flocks/${flockId}/posts/${postId}/comments`);
    setOpenComments((prev) => ({ ...prev, [postId]: data.comments }));
  };

  const submitComment = async (postId: string) => {
    if (!flockId || !commentInput[postId]?.trim()) return;
    await apiFetch(`/flocks/${flockId}/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: commentInput[postId] }),
    });
    setCommentInput((prev) => ({ ...prev, [postId]: '' }));
    await loadComments(postId);
    await loadFeed();
  };

  const togglePin = async (post: FlockPost) => {
    await apiFetch(`/flocks/${flockId}/posts/${post.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_pinned: !post.is_pinned }),
    });
    await loadFeed();
  };

  const hidePost = async (postId: string) => {
    await apiFetch(`/flocks/${flockId}/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_hidden: true }),
    });
    await loadFeed();
  };

  const reportPost = async (postId: string) => {
    await apiFetch('/reports', {
      method: 'POST',
      body: JSON.stringify({ target_type: 'post', target_id: postId, flock_id: flockId, reason: 'Community guideline violation' }),
    });
    alert('Post reported for moderation.');
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in to view and participate in the Flock Community Feed.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Loading Community Feed..." />;
  if (error && !flock) return <ErrorState message={error} onRetry={loadFeed} />;

  const isMember = flock?.user_membership_status === 'joined';
  const isMod = flock?.user_role === 'owner' || flock?.user_role === 'admin';

  return (
    <div>
      {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={isMember} />}

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {error && <div className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{error}</div>}

        {isMember && (
          <form onSubmit={handlePublish} className="rounded-2xl border border-border bg-card p-5 shadow-subtle space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['update', 'question', 'tip', 'photo', ...(isMod ? ['announcement'] : [])] as FlockPost['post_type'][]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPostType(t)}
                  className={`px-3 py-1 rounded-full text-xs font-bold capitalize transition ${
                    postType === t ? 'bg-[#E5F76D] text-[#003B30]' : 'bg-secondary text-muted-foreground'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share a travel update, ask a gear question, or post useful local info..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
            />

            {imageUrl && (
              <div className="relative w-48 rounded-xl overflow-hidden border border-border">
                <img src={imageUrl} alt="Upload preview" className="w-full h-28 object-cover" />
                <button
                  type="button"
                  onClick={() => setImageUrl(null)}
                  className="absolute top-1 right-1 px-2 py-0.5 rounded bg-black/70 text-white text-[10px]"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer">
                <ImagePlus className="h-4 w-4" /> Attach Photo
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
              <button
                type="submit"
                disabled={posting || !content.trim()}
                className="px-5 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold disabled:opacity-50"
              >
                {posting ? 'Posting...' : 'Publish Post'}
              </button>
            </div>
          </form>
        )}

        {posts.length === 0 ? (
          <EmptyState
            title="No community posts yet"
            description="Start the conversation by sharing pickup tips, packing checklists, or questions."
          />
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <article
                key={post.id}
                className={`rounded-2xl border bg-card p-5 space-y-3 shadow-subtle ${
                  post.is_pinned ? 'border-[#005445] dark:border-[#E5F76D]' : 'border-border'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img src={post.author.avatar_url} alt={post.author.full_name} className="h-9 w-9 rounded-full bg-secondary" />
                    <div>
                      <p className="text-sm font-bold flex items-center gap-1">
                        {post.author.full_name}
                        {post.author.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary" />}
                        <span className="ml-1 text-[10px] uppercase px-2 py-0.5 rounded-full bg-secondary font-bold">
                          {post.post_type}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">{new Date(post.created_at).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {post.is_pinned && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E5F76D] text-[#003B30]">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    )}
                    {isMod && (
                      <>
                        <button onClick={() => togglePin(post)} title="Pin/Unpin" className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => hidePost(post.id)} title="Hide post" className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
                          <EyeOff className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button onClick={() => reportPost(post.id)} title="Report post" className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-foreground whitespace-pre-line">{post.content}</p>
                {post.image_url && (
                  <img src={post.image_url} alt="Post attachment" className="rounded-xl max-h-80 w-full object-cover border border-border" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-1.5">
                    {EMOJIS.map((em) => {
                      const found = post.reactions.find((r) => r.emoji === em);
                      return (
                        <button
                          key={em}
                          type="button"
                          disabled={!isMember}
                          onClick={() => toggleReaction(post.id, em)}
                          className={`px-2.5 py-1 rounded-full text-xs border transition ${
                            found?.reacted_by_me ? 'bg-[#E5F76D]/40 border-[#005445] font-bold' : 'border-border hover:bg-secondary'
                          }`}
                        >
                          {em} {found?.count || ''}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => loadComments(post.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> {post.comments_count} Comments
                  </button>
                </div>

                {openComments[post.id] && (
                  <div className="pt-3 border-t border-border space-y-2.5">
                    {openComments[post.id].map((c) => (
                      <div key={c.id} className="flex gap-2.5 text-xs bg-secondary/30 p-2.5 rounded-xl">
                        <img src={c.author.avatar_url} alt={c.author.full_name} className="h-6 w-6 rounded-full" />
                        <div>
                          <span className="font-bold mr-2">{c.author.full_name}</span>
                          <span className="text-muted-foreground">{c.content}</span>
                        </div>
                      </div>
                    ))}
                    {isMember && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentInput[post.id] || ''}
                          onChange={(e) => setCommentInput((prev) => ({ ...prev, [post.id]: e.target.value }))}
                          placeholder="Write a comment..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-input bg-background text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => submitComment(post.id)}
                          className="px-3 py-1.5 rounded-lg bg-accent text-accent-foreground text-xs font-bold"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
