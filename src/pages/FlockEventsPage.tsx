import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CalendarDays, Clock, MapPin, Plus, Users, Video } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockEvent, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

const EVENT_LABELS: Record<FlockEvent['event_type'], string> = {
  pre_trip: 'Pre-Trip Briefing',
  planning: 'Planning Session',
  meetup: 'Group Meetup',
  departure: 'Departure Coordination',
  reunion: 'Post-Trip Reunion',
};

export function FlockEventsPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();
  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [events, setEvents] = useState<FlockEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [eventType, setEventType] = useState<FlockEvent['event_type']>('pre_trip');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('2027-01-12');
  const [eventTime, setEventTime] = useState('19:00');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');

  const loadEvents = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const [detail, evRes] = await Promise.all([
        apiFetch<{ flock: FlockSummary }>(`/flocks/${flockId}`),
        apiFetch<{ events: FlockEvent[] }>(`/flocks/${flockId}/events`),
      ]);
      setFlock(detail.flock);
      setEvents(evRes.events);
    } catch (err: any) {
      setError(err.message || 'Unable to load events');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadEvents();
  }, [flockId, user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/flocks/${flockId}/events`, {
      method: 'POST',
      body: JSON.stringify({
        event_type: eventType,
        title,
        description,
        event_date: eventDate,
        event_time: eventTime,
        location,
        meeting_link: meetingLink.trim() || null,
      }),
    });
    setTitle('');
    setDescription('');
    setLocation('');
    setMeetingLink('');
    setShowCreate(false);
    await loadEvents();
  };

  const handleRsvp = async (eventId: string, status: 'going' | 'maybe' | 'not_going') => {
    await apiFetch(`/flocks/${flockId}/events/${eventId}/rsvp`, {
      method: 'POST',
      body: JSON.stringify({ rsvp_status: status }),
    });
    await loadEvents();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in to view Flock events and RSVP.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Loading Flock events..." />;
  if (error) return <ErrorState message={error} onRetry={loadEvents} />;

  const isMember = flock?.user_membership_status === 'joined';
  const isLeader = flock?.user_role === 'owner' || flock?.user_role === 'admin';

  return (
    <div>
      {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={isMember} />}

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display font-extrabold text-2xl">Events & Meetups</h1>
            <p className="text-xs text-muted-foreground">Pre-trip briefings, departure coordination, and reunions.</p>
          </div>
          {isLeader && (
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold"
            >
              <Plus className="h-4 w-4" /> Schedule Meetup
            </button>
          )}
        </div>

        {showCreate && (
          <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-subtle">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Event Type</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as FlockEvent['event_type'])}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                >
                  {Object.entries(EVENT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Departure Pickup at Indiranagar"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Time</label>
                <input
                  type="time"
                  required
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Third Wave Coffee, Indiranagar / Online"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Online Meeting Link (Optional)</label>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda, what to bring, or pickup instructions..."
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-xs font-bold">
                Create Event
              </button>
            </div>
          </form>
        )}

        {events.length === 0 ? (
          <EmptyState
            title="No meetups scheduled yet"
            description="Organizers can schedule pre-trip planning calls, departure pickups, or post-trip reunions here."
          />
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <div key={ev.id} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-subtle">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-secondary text-[11px] font-bold text-accent dark:text-primary mb-2">
                      {EVENT_LABELS[ev.event_type]}
                    </span>
                    <h2 className="font-display font-bold text-lg">{ev.title}</h2>
                    <p className="text-xs text-muted-foreground mt-1">{ev.description}</p>
                  </div>

                  {isMember && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(['going', 'maybe', 'not_going'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => handleRsvp(ev.id, status)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize border transition ${
                            ev.my_rsvp === status
                              ? 'bg-[#E5F76D] text-[#003B30] border-[#005445]'
                              : 'border-border hover:bg-secondary'
                          }`}
                        >
                          {status.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {ev.event_date}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {ev.event_time}</span>
                  <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {ev.location}</span>
                  {ev.meeting_link && (
                    <a href={ev.meeting_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent dark:text-primary font-semibold hover:underline">
                      <Video className="h-3.5 w-3.5" /> Join Link
                    </a>
                  )}
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Users className="h-3.5 w-3.5" />
                    {ev.attendees.filter((a) => a.rsvp_status === 'going').length} Going ·{' '}
                    {ev.attendees.filter((a) => a.rsvp_status === 'maybe').length} Maybe
                  </span>
                  <div className="flex -space-x-2">
                    {ev.attendees.filter((a) => a.rsvp_status === 'going').slice(0, 6).map((a) => (
                      <img key={a.user_id} src={a.avatar_url} alt={a.full_name} title={a.full_name} className="h-6 w-6 rounded-full border border-card bg-secondary" />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
