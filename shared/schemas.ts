import { z } from 'zod';

export const TRAVEL_CATEGORIES = [
  'Adventure & Trekking',
  'Beach & Coastal',
  'Culture & Heritage',
  'Road Trip & Biking',
  'Backpacking & Budget',
  'Wellness & Nature',
  'Food & Nightlife',
  'Photography & Wildlife',
] as const;

export const TRAVEL_STYLES = [
  'Slow & Immersive',
  'Backpacker',
  'Comfort & Boutique',
  'Fast-Paced Explorer',
  'Adventure Seekers',
  'Digital Nomad',
] as const;

export const registerSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(6).max(100),
  full_name: z.string().min(2).max(80),
  home_city: z.string().max(80).optional().default(''),
  preferred_travel_style: z.string().max(60).optional().default('Slow & Immersive'),
  travel_interests: z.array(z.string()).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const flockPayloadSchema = z
  .object({
    name: z.string().min(3, 'Flock name must be at least 3 characters').max(120),
    description: z.string().min(15, 'Description must be at least 15 characters').max(2500),
    cover_image_url: z.string().min(1, 'Cover photo is required'),
    travel_category: z.string().min(2),
    destination: z.string().min(2).max(120),
    destination_lat: z.number().nullable().optional().default(null),
    destination_lng: z.number().nullable().optional().default(null),
    starting_location: z.string().min(2).max(120),
    departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid departure date'),
    return_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid return date'),
    estimated_budget: z.number().min(0).max(5000000),
    budget_breakdown: z
      .array(z.object({ label: z.string().min(1), amount: z.number().min(0) }))
      .optional()
      .default([]),
    transport_preference: z.string().min(2).max(120),
    accommodation_preference: z.string().min(2).max(120),
    itinerary: z
      .array(
        z.object({
          day: z.number().int().min(1),
          title: z.string().min(1),
          activities: z.string().min(1),
          stay_note: z.string().optional(),
        }),
      )
      .optional()
      .default([]),
    min_members: z.number().int().min(2).max(100),
    max_members: z.number().int().min(2).max(100),
    visibility: z.enum(['public', 'private']),
    join_mode: z.enum(['instant', 'approval']),
    gender_preference: z.enum(['any', 'women_only', 'men_only']).optional().default('any'),
    travel_style: z.string().min(2),
    member_requirements: z.string().max(1000).optional().default(''),
    community_guidelines: z.string().max(1500).optional().default('Be respectful, communicate transparently, and follow safety guidelines.'),
    emergency_info: z.string().max(1000).optional().default(''),
    status: z.enum(['draft', 'open']).optional().default('open'),
  })
  .refine((d) => d.max_members >= d.min_members, {
    message: 'Maximum members must be greater than or equal to minimum members',
    path: ['max_members'],
  })
  .refine((d) => d.return_date >= d.departure_date, {
    message: 'Return date must be on or after departure date',
    path: ['return_date'],
  });

export const createPostSchema = z.object({
  post_type: z.enum(['update', 'photo', 'question', 'tip', 'announcement']).default('update'),
  content: z.string().min(1).max(2000),
  image_url: z.string().nullable().optional(),
});

export const createCommentSchema = z.object({
  content: z.string().min(1).max(1000),
});

export const createMessageSchema = z.object({
  content: z.string().min(1).max(2000),
  image_url: z.string().nullable().optional(),
  reply_to_id: z.string().nullable().optional(),
  is_announcement: z.boolean().optional().default(false),
});

export const createEventSchema = z.object({
  event_type: z.enum(['pre_trip', 'planning', 'meetup', 'departure', 'reunion']),
  title: z.string().min(3).max(140),
  description: z.string().max(1000).optional().default(''),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  event_time: z.string().min(1).max(20),
  location: z.string().min(2).max(200),
  meeting_link: z.string().nullable().optional(),
});

export const createExpenseSchema = z.object({
  title: z.string().min(2).max(140),
  category: z.enum(['transport', 'stay', 'food', 'activities', 'gear', 'other']),
  amount: z.number().positive(),
  paid_by_user_id: z.string().min(1),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(500).optional().default(''),
  split_among_user_ids: z.array(z.string()).min(1, 'Select at least one member to split with'),
});

export const createReportSchema = z.object({
  target_type: z.enum(['flock', 'post', 'message', 'user']),
  target_id: z.string().min(1),
  reason: z.string().min(3).max(120),
  details: z.string().max(1000).optional().default(''),
});

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(5).max(1500),
  highlights: z.array(z.string()).optional().default([]),
});
