-- Xplorwing Flocks Community Upgrade Migration (Supabase / PostgreSQL)
-- Safe to run against existing Xplorwing Supabase database: extends existing tables and adds new community tables + RLS.

-- 1. Extend existing `flocks` table with social discovery & community columns
ALTER TABLE IF EXISTS public.flocks
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS travel_category text DEFAULT 'Adventure & Trekking',
  ADD COLUMN IF NOT EXISTS destination_lat double precision,
  ADD COLUMN IF NOT EXISTS destination_lng double precision,
  ADD COLUMN IF NOT EXISTS starting_location text,
  ADD COLUMN IF NOT EXISTS estimated_budget integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS budget_breakdown jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS transport_preference text DEFAULT '',
  ADD COLUMN IF NOT EXISTS accommodation_preference text DEFAULT '',
  ADD COLUMN IF NOT EXISTS itinerary jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS min_members integer DEFAULT 2,
  ADD COLUMN IF NOT EXISTS max_members integer DEFAULT 12,
  ADD COLUMN IF NOT EXISTS visibility text DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  ADD COLUMN IF NOT EXISTS join_mode text DEFAULT 'instant' CHECK (join_mode IN ('instant', 'approval')),
  ADD COLUMN IF NOT EXISTS gender_preference text DEFAULT 'any' CHECK (gender_preference IN ('any', 'women_only', 'men_only')),
  ADD COLUMN IF NOT EXISTS travel_style text DEFAULT 'Slow & Immersive',
  ADD COLUMN IF NOT EXISTS member_requirements text DEFAULT '',
  ADD COLUMN IF NOT EXISTS community_guidelines text DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_info text DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS trending_score integer DEFAULT 0;

-- 2. Extend `flock_members` with role & membership status
ALTER TABLE IF EXISTS public.flock_members
  ADD COLUMN IF NOT EXISTS role text DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member'));

-- 3. Extend `flock_messages` with reply, media, announcement
ALTER TABLE IF EXISTS public.flock_messages
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS reply_to_id uuid REFERENCES public.flock_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_announcement boolean DEFAULT false;

-- 4. Join Requests
CREATE TABLE IF NOT EXISTS public.flock_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Invitations
CREATE TABLE IF NOT EXISTS public.flock_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invitee_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  invitee_email text,
  token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Community Feed (Posts, Comments, Reactions)
CREATE TABLE IF NOT EXISTS public.flock_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_type text NOT NULL DEFAULT 'update' CHECK (post_type IN ('update', 'photo', 'question', 'tip', 'announcement')),
  content text NOT NULL,
  image_url text,
  is_pinned boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.flock_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.flock_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id, emoji)
);

-- 7. Events & RSVPs
CREATE TABLE IF NOT EXISTS public.flock_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('pre_trip', 'planning', 'meetup', 'departure', 'reunion')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  event_date date NOT NULL,
  event_time text NOT NULL,
  location text NOT NULL,
  meeting_link text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_event_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.flock_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rsvp_status text NOT NULL CHECK (rsvp_status IN ('going', 'maybe', 'not_going')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

-- 8. Shared Expenses & Splits
CREATE TABLE IF NOT EXISTS public.flock_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('transport', 'stay', 'food', 'activities', 'gear', 'other')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  paid_by_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expense_date date NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.flock_expenses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  share_amount numeric(12,2) NOT NULL CHECK (share_amount >= 0),
  is_settled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (expense_id, user_id)
);

-- 9. Notifications, Reports, Reviews, Media, Location Shares, Blocks
CREATE TABLE IF NOT EXISTS public.flock_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  flock_id uuid REFERENCES public.flocks(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('flock', 'post', 'message', 'user')),
  target_id text NOT NULL,
  flock_id uuid REFERENCES public.flocks(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flock_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS public.flock_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid REFERENCES public.flocks(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_url text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  context text NOT NULL DEFAULT 'post',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flock_location_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flock_id uuid NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  label text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flock_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.flock_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_user_id)
);

-- Enable Row Level Security & Helper Policy Pattern
ALTER TABLE public.flock_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flock_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flock_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flock_location_shares ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies: Only active Flock members read/write Flock posts, expenses, and opt-in location shares
CREATE POLICY "Flock members can read posts" ON public.flock_posts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.flock_members fm
      WHERE fm.flock_id = flock_posts.flock_id AND fm.user_id = auth.uid() AND fm.status IN ('joined', 'paid')
    )
  );

CREATE POLICY "Flock members can read expenses" ON public.flock_expenses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.flock_members fm
      WHERE fm.flock_id = flock_expenses.flock_id AND fm.user_id = auth.uid() AND fm.status IN ('joined', 'paid')
    )
  );

CREATE POLICY "Users read own notifications" ON public.flock_notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Flock members read active location shares" ON public.flock_location_shares
  FOR SELECT USING (
    expires_at > now() AND EXISTS (
      SELECT 1 FROM public.flock_members fm
      WHERE fm.flock_id = flock_location_shares.flock_id AND fm.user_id = auth.uid() AND fm.status IN ('joined', 'paid')
    )
  );
