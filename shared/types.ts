export type FlockRole = 'owner' | 'admin' | 'member';
export type FlockStatus = 'draft' | 'open' | 'full' | 'closed' | 'in_progress' | 'completed' | 'cancelled';
export type FlockVisibility = 'public' | 'private';
export type JoinMode = 'instant' | 'approval';
export type MembershipBadgeStatus = 'not_joined' | 'pending' | 'approved' | 'rejected' | 'joined' | 'full' | 'closed';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  intro: string;
  home_city: string;
  travel_interests: string[];
  preferred_travel_style: string;
  previous_trips: string[];
  is_verified: boolean;
  wing_pass_status: 'none' | 'pending' | 'verified';
  show_home_city: boolean;
  show_previous_trips: boolean;
  email_notifications: boolean;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  created_at: string;
}

export interface FlockItineraryDay {
  day: number;
  title: string;
  activities: string;
  stay_note?: string;
}

export interface FlockBudgetItem {
  label: string;
  amount: number;
}

export interface Flock {
  id: string;
  slug: string;
  organizer_id: string;
  name: string;
  description: string;
  cover_image_url: string;
  travel_category: string;
  destination: string;
  destination_lat: number | null;
  destination_lng: number | null;
  starting_location: string;
  departure_date: string;
  return_date: string;
  estimated_budget: number;
  budget_breakdown: FlockBudgetItem[];
  transport_preference: string;
  accommodation_preference: string;
  itinerary: FlockItineraryDay[];
  min_members: number;
  max_members: number;
  visibility: FlockVisibility;
  join_mode: JoinMode;
  gender_preference: 'any' | 'women_only' | 'men_only';
  travel_style: string;
  member_requirements: string;
  community_guidelines: string;
  emergency_info: string;
  status: FlockStatus;
  is_featured: boolean;
  trending_score: number;
  created_at: string;
  updated_at: string;
}

export interface FlockSummary extends Flock {
  current_members: number;
  remaining_seats: number;
  organizer: {
    id: string;
    full_name: string;
    avatar_url: string;
    is_verified: boolean;
    preferred_travel_style: string;
    home_city?: string;
  };
  user_membership_status: MembershipBadgeStatus;
  user_role: FlockRole | null;
  compatibility_score: number | null;
  distance_km?: number | null;
}

export interface FlockMemberRecord {
  id: string;
  flock_id: string;
  user_id: string;
  role: FlockRole;
  status: 'joined' | 'left' | 'removed';
  joined_at: string;
  user: {
    id: string;
    full_name: string;
    avatar_url: string;
    intro: string;
    home_city?: string;
    travel_interests: string[];
    preferred_travel_style: string;
    is_verified: boolean;
    compatibility_score?: number;
  };
}

export interface FlockJoinRequest {
  id: string;
  flock_id: string;
  user_id: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  user?: {
    id: string;
    full_name: string;
    avatar_url: string;
    intro: string;
    preferred_travel_style: string;
    travel_interests: string[];
    is_verified: boolean;
  };
}

export interface FlockInvitation {
  id: string;
  flock_id: string;
  inviter_id: string;
  invitee_user_id: string | null;
  invitee_email: string | null;
  token: string;
  status: 'pending' | 'accepted' | 'declined' | 'revoked';
  expires_at: string;
  created_at: string;
  flock?: Pick<FlockSummary, 'id' | 'name' | 'destination' | 'departure_date' | 'return_date' | 'cover_image_url' | 'visibility'>;
  inviter?: { id: string; full_name: string; avatar_url: string };
}

export interface FlockPost {
  id: string;
  flock_id: string;
  author_id: string;
  post_type: 'update' | 'photo' | 'question' | 'tip' | 'announcement';
  content: string;
  image_url: string | null;
  is_pinned: boolean;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  author: {
    id: string;
    full_name: string;
    avatar_url: string;
    is_verified: boolean;
    role?: FlockRole;
  };
  reactions: { emoji: string; count: number; reacted_by_me: boolean }[];
  comments_count: number;
}

export interface FlockComment {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author: {
    id: string;
    full_name: string;
    avatar_url: string;
    is_verified: boolean;
  };
}

export interface FlockMessage {
  id: string;
  flock_id: string;
  sender_id: string;
  content: string;
  image_url: string | null;
  reply_to_id: string | null;
  reply_preview?: { sender_name: string; content: string } | null;
  is_announcement: boolean;
  is_deleted: boolean;
  created_at: string;
  sender: {
    id: string;
    full_name: string;
    avatar_url: string;
    role: FlockRole;
  };
  read_by_count: number;
}

export interface FlockEvent {
  id: string;
  flock_id: string;
  creator_id: string;
  event_type: 'pre_trip' | 'planning' | 'meetup' | 'departure' | 'reunion';
  title: string;
  description: string;
  event_date: string;
  event_time: string;
  location: string;
  meeting_link: string | null;
  created_at: string;
  attendees: {
    user_id: string;
    full_name: string;
    avatar_url: string;
    rsvp_status: 'going' | 'maybe' | 'not_going';
  }[];
  my_rsvp: 'going' | 'maybe' | 'not_going' | null;
}

export interface FlockExpense {
  id: string;
  flock_id: string;
  title: string;
  category: 'transport' | 'stay' | 'food' | 'activities' | 'gear' | 'other';
  amount: number;
  paid_by_user_id: string;
  paid_by_name: string;
  expense_date: string;
  notes: string;
  created_at: string;
  splits: {
    user_id: string;
    full_name: string;
    share_amount: number;
    is_settled: boolean;
  }[];
}

export interface FlockBalance {
  user_id: string;
  full_name: string;
  avatar_url: string;
  total_paid: number;
  total_owed: number;
  net_balance: number; // +ve means others owe them, -ve means they owe
}

export interface FlockNotification {
  id: string;
  user_id: string;
  flock_id: string | null;
  type:
    | 'invitation'
    | 'join_request'
    | 'join_approved'
    | 'join_rejected'
    | 'new_message'
    | 'new_post'
    | 'event'
    | 'flock_update'
    | 'announcement';
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface FlockReview {
  id: string;
  flock_id: string;
  reviewer_id: string;
  rating: number;
  comment: string;
  highlights: string[];
  created_at: string;
  reviewer: {
    id: string;
    full_name: string;
    avatar_url: string;
    is_verified: boolean;
  };
}

export interface FlockLocationShare {
  id: string;
  flock_id: string;
  user_id: string;
  full_name: string;
  avatar_url: string;
  lat: number;
  lng: number;
  label: string;
  expires_at: string;
  updated_at: string;
}
