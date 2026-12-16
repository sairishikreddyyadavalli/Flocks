import { execute, queryOne } from './db';
import { hashPassword } from './auth';

export function seedDatabaseIfEmpty(): void {
  const count = queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM users');
  if (count && Number(count.cnt) > 0) return;

  const now = new Date().toISOString();
  const pw = hashPassword('FlockDemo123!');

  // 1. Seed Users (Organizer, Traveler, Adventurer, Rider)
  const users = [
    {
      id: 'usr_aarav',
      email: 'aarav@xplorwing.com',
      full_name: 'Aarav Menon',
      avatar_url: 'https://api.dicebear.com/9.x/notionists/svg?seed=Aarav',
      intro: 'Mountain trail leader & overland photographer based in Bengaluru. Organized 8 community trips across Himachal and Spiti.',
      home_city: 'Bengaluru',
      interests: ['Trekking', 'Photography', 'Road Trips', 'Local Cuisine'],
      style: 'Adventure Seekers',
      trips: ['Spiti Winter Circuit', 'Zanskar Valley', 'Coorg Coffee Trails'],
      verified: 1,
      wing_pass: 'verified',
      em_name: 'Meera Menon',
      em_phone: '+91-98450-11223',
    },
    {
      id: 'usr_ananya',
      email: 'ananya@xplorwing.com',
      full_name: 'Ananya Rao',
      avatar_url: 'https://api.dicebear.com/9.x/notionists/svg?seed=Ananya',
      intro: 'Coastal slow-traveler & surf beginner. Always chasing quiet cafes, sunsets, and heritage walks.',
      home_city: 'Hyderabad',
      interests: ['Beaches', 'Surfing', 'Heritage', 'Cafes'],
      style: 'Slow & Immersive',
      trips: ['Varkala Cliffs', 'Pondicherry Walk', 'Gokarna Beach Trail'],
      verified: 1,
      wing_pass: 'verified',
      em_name: 'Raghav Rao',
      em_phone: '+91-98490-44556',
    },
    {
      id: 'usr_kabir',
      email: 'kabir@xplorwing.com',
      full_name: 'Kabir Verma',
      avatar_url: 'https://api.dicebear.com/9.x/notionists/svg?seed=Kabir',
      intro: 'Backpacker & boulderer who loves budget hostels, sunrise treks, and meeting fellow creators on the road.',
      home_city: 'Pune',
      interests: ['Backpacking', 'Trekking', 'Photography', 'Bouldering'],
      style: 'Backpacker',
      trips: ['Hampi Bouldering', 'Kasol & Tosh', 'Munnar Mist'],
      verified: 1,
      wing_pass: 'verified',
      em_name: 'Neha Verma',
      em_phone: '+91-98220-77889',
    },
    {
      id: 'usr_diya',
      email: 'diya@xplorwing.com',
      full_name: 'Diya Nair',
      avatar_url: 'https://api.dicebear.com/9.x/notionists/svg?seed=Diya',
      intro: 'Product designer working remotely from the hills & coasts. Loves boutique homestays and thoughtful group trips.',
      home_city: 'Kochi',
      interests: ['Wellness', 'Coffee Estates', 'Beaches', 'Digital Nomad'],
      style: 'Comfort & Boutique',
      trips: ['Chikmagalur Retreat', 'Alleppey Backwaters'],
      verified: 0,
      wing_pass: 'none',
      em_name: 'Suresh Nair',
      em_phone: '+91-98470-33441',
    },
  ];

  for (const u of users) {
    execute(
      `INSERT INTO users (
        id, email, password_hash, full_name, avatar_url, intro, home_city,
        travel_interests, preferred_travel_style, previous_trips, is_verified, wing_pass_status,
        show_home_city, show_previous_trips, email_notifications, emergency_contact_name, emergency_contact_phone, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?)`,
      [
        u.id,
        u.email,
        pw,
        u.full_name,
        u.avatar_url,
        u.intro,
        u.home_city,
        JSON.stringify(u.interests),
        u.style,
        JSON.stringify(u.trips),
        u.verified,
        u.wing_pass,
        u.em_name,
        u.em_phone,
        now,
        now,
      ],
      false,
    );
  }

  // 2. Seed Flocks (Public Instant, Public Approval, Private Invite, Completed)
  const flocks = [
    {
      id: 'flk_gokarna',
      slug: 'gokarna-coastal-trail-2027',
      organizer_id: 'usr_ananya',
      name: 'Gokarna Coastal & Beach Trek Flock',
      description:
        'A 4-day coastal trek connecting Belekan, Paradise, Half Moon, and Om beaches with sunset kayaking, cliffside stays, and local Malnad seafood.',
      cover_image_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Beach & Coastal',
      destination: 'Gokarna, Karnataka',
      lat: 14.5479,
      lng: 74.3188,
      starting_location: 'Bengaluru',
      departure_date: '2027-01-16',
      return_date: '2027-01-19',
      estimated_budget: 7800,
      budget_breakdown: [
        { label: 'Xplorwing Outstation Sleeper / Shared Tempo', amount: 2400 },
        { label: 'Beachfront Bamboo Huts (3 nights)', amount: 3000 },
        { label: 'Meals, Kayaking & Local Ferry', amount: 2400 },
      ],
      transport_preference: 'Overnight Shared Tempo Traveller from Bengaluru',
      accommodation_preference: 'Eco Beach Cottages & Boutique Hostels',
      itinerary: [
        { day: 1, title: 'Arrive & Kumta Coast Sunset', activities: 'Check into cliffside huts, sunset walk at Kudle Beach, group icebreaker dinner.', stay_note: 'Kudle Beach Eco Stay' },
        { day: 2, title: 'Five-Beach Coastal Trek', activities: 'Guided hike from Belekan to Om Beach via Paradise and Half Moon coves.', stay_note: 'Om Beach Cottage' },
        { day: 3, title: 'Kayaking & Mirjan Fort', activities: 'Morning sea kayaking, afternoon visit to Mirjan Fort and local spice farm.', stay_note: 'Om Beach Cottage' },
        { day: 4, title: 'Sunrise Yoga & Return', activities: 'Morning stretch, coastal brunch, overnight return to Bengaluru.' },
      ],
      min_members: 4,
      max_members: 10,
      visibility: 'public',
      join_mode: 'instant',
      gender_preference: 'any',
      travel_style: 'Slow & Immersive',
      member_requirements: 'Comfortable walking 10km coastal trails; bring reef-safe sunscreen and reusable bottle.',
      community_guidelines: 'Leave beaches cleaner than we found them. Respect quiet hours after 11 PM.',
      emergency_info: 'Nearest PHC: Gokarna Government Hospital (+91-8386-256222). Coast Guard Helpline: 1554.',
      status: 'open',
      is_featured: 1,
      trending_score: 94,
    },
    {
      id: 'flk_spiti',
      slug: 'spiti-overland-expedition-2027',
      organizer_id: 'usr_aarav',
      name: 'Spiti Valley Overland & Stargazing Expedition',
      description:
        'Explore Kaza, Key Monastery, Langza, Hikkim, and Chandratal in a tight-knit 8-person SUV convoy. Ideal for landscape photographers and high-altitude explorers.',
      cover_image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Adventure & Trekking',
      destination: 'Spiti Valley, Himachal Pradesh',
      lat: 32.2461,
      lng: 78.0349,
      starting_location: 'Chandigarh',
      departure_date: '2027-05-15',
      return_date: '2027-05-22',
      estimated_budget: 24500,
      budget_breakdown: [
        { label: '4x4 SUV Convoy & Fuel (Xplorwing Partner)', amount: 9500 },
        { label: 'Local Homestays & Monastery Stays', amount: 8500 },
        { label: 'Meals, Permits & Oxygen Backup', amount: 6500 },
      ],
      transport_preference: '4x4 SUV Convoy (Innova / Scorpio-N)',
      accommodation_preference: 'Curated Spitian Homestays',
      itinerary: [
        { day: 1, title: 'Chandigarh to Narkanda', activities: 'Convoy briefing, scenic drive through Shimla pine ridges.', stay_note: 'Narkanda Pine Homestay' },
        { day: 2, title: 'Kalpa & Kinnaur Kailash Views', activities: 'Apple orchards and Roghi cliff viewpoint.', stay_note: 'Kalpa Heritage Stay' },
        { day: 3, title: 'Nako & Tabo Monastery', activities: 'Enter Spiti gorge, visit 1000-year-old Tabo mud monastery.', stay_note: 'Tabo Homestay' },
        { day: 4, title: 'Kaza, Key & Kibber', activities: 'Sunrise at Key Monastery, Chicham Bridge & snow leopard trail.', stay_note: 'Kaza Boutique Homestay' },
      ],
      min_members: 4,
      max_members: 8,
      visibility: 'public',
      join_mode: 'approval',
      gender_preference: 'any',
      travel_style: 'Adventure Seekers',
      member_requirements: 'Mandatory acclimatization mindset; WingPass KYC verified profile preferred.',
      community_guidelines: 'Zero single-use plastic in Spiti. Follow convoy speed and buddy-system rules.',
      emergency_info: 'Kaza CHC Hospital (+91-1906-222230). Satellite SOS & portable oxygen cylinders carried by organizer.',
      status: 'open',
      is_featured: 1,
      trending_score: 98,
    },
    {
      id: 'flk_hampi',
      slug: 'hampi-heritage-bouldering-2027',
      organizer_id: 'usr_kabir',
      name: 'Hampi Heritage, Bouldering & Coracle Weekend',
      description:
        'A budget-friendly 3-day exploration of Hampi ruins, sunset climbs at Matanga Hill, Tungabhadra coracle rides, and Hippie Island jam sessions.',
      cover_image_url: 'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Culture & Heritage',
      destination: 'Hampi, Karnataka',
      lat: 15.335,
      lng: 76.46,
      starting_location: 'Hyderabad',
      departure_date: '2027-02-06',
      return_date: '2027-02-08',
      estimated_budget: 5600,
      budget_breakdown: [
        { label: 'Overnight Sleeper Train / Shared Cab', amount: 1800 },
        { label: 'Backpacker Hostel & Guesthouse', amount: 1800 },
        { label: 'Moped Rentals, Guide & Food', amount: 2000 },
      ],
      transport_preference: 'Overnight Train + Local Mopeds',
      accommodation_preference: 'Community Backpacker Hostel',
      itinerary: [
        { day: 1, title: 'Vittala Temple & Matanga Sunset', activities: 'Guided architectural walk, stone chariot, sunset scramble.', stay_note: 'Hampi Boulders Hostel' },
        { day: 2, title: 'Bouldering & Sanapur Lake', activities: 'Morning bouldering session, coracle ride & cliffside cafes.' },
        { day: 3, title: 'Anegundi Village & Departure', activities: 'Slow morning in heritage village, catch evening train.' },
      ],
      min_members: 3,
      max_members: 12,
      visibility: 'public',
      join_mode: 'instant',
      gender_preference: 'any',
      travel_style: 'Backpacker',
      member_requirements: 'Carry grippy sneakers for boulder trails.',
      community_guidelines: 'Respect heritage monuments and local temple dress codes.',
      emergency_info: 'Hospet Government Hospital (13 km away).',
      status: 'open',
      is_featured: 0,
      trending_score: 82,
    },
    {
      id: 'flk_coorg',
      slug: 'coorg-coffee-women-retreat-2027',
      organizer_id: 'usr_ananya',
      name: 'Coorg Coffee Estate & Waterfall Trail (Women-Led)',
      description:
        'A restorative weekend in a heritage Coorg coffee plantation with estate walks, Kodava cooking workshop, and hidden waterfall treks.',
      cover_image_url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Wellness & Nature',
      destination: 'Coorg, Karnataka',
      lat: 12.4244,
      lng: 75.7382,
      starting_location: 'Bengaluru',
      departure_date: '2027-02-20',
      return_date: '2027-02-22',
      estimated_budget: 9200,
      budget_breakdown: [
        { label: 'Xplorwing Comfort Cab Pool', amount: 2200 },
        { label: 'Heritage Plantation Villa', amount: 4800 },
        { label: 'Estate Meals & Jeep Transfer', amount: 2200 },
      ],
      transport_preference: 'Xplorwing SUV Cab Pool',
      accommodation_preference: 'Heritage Plantation Homestay',
      itinerary: [
        { day: 1, title: 'Bengaluru to Madikeri', activities: 'Drive via Mysore, coffee tasting & bonfire evening.' },
        { day: 2, title: 'Mandalpatti & Chelavara Falls', activities: '4x4 sunrise jeep ride and guided estate waterfall walk.' },
        { day: 3, title: 'Kodava Brunch & Return', activities: 'Cook traditional Pandi/Veg curry, return by 7 PM.' },
      ],
      min_members: 4,
      max_members: 8,
      visibility: 'public',
      join_mode: 'approval',
      gender_preference: 'women_only',
      travel_style: 'Comfort & Boutique',
      member_requirements: 'Women travelers 21+; WingPass verification encouraged.',
      community_guidelines: 'Supportive, inclusive space. Share emergency contacts with organizer before departure.',
      emergency_info: 'Madikeri District Hospital (+91-8272-225262).',
      status: 'open',
      is_featured: 1,
      trending_score: 88,
    },
    {
      id: 'flk_ladakh_private',
      slug: 'ladakh-riders-private-convoy',
      organizer_id: 'usr_aarav',
      name: 'Ladakh Riders Brotherhood (Invite Only)',
      description:
        'Private motorcycle expedition from Manali to Leh, Nubra, and Pangong with backup mechanic truck and satellite tracker.',
      cover_image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Road Trip & Biking',
      destination: 'Leh-Ladakh',
      lat: 34.1526,
      lng: 77.5771,
      starting_location: 'Manali',
      departure_date: '2027-06-10',
      return_date: '2027-06-20',
      estimated_budget: 32000,
      budget_breakdown: [
        { label: 'Backup Mechanic Vehicle & Fuel', amount: 12000 },
        { label: 'Camps & Ladakhi Homestays', amount: 12000 },
        { label: 'Meals & Inner Line Permits', amount: 8000 },
      ],
      transport_preference: 'Personal / Rental Adventure Motorcycles (350cc+)',
      accommodation_preference: 'Mountain Camps & Guesthouses',
      itinerary: [
        { day: 1, title: 'Manali Briefing & Bike Check', activities: 'Safety inspection & luggage strapping.' },
        { day: 2, title: 'Atal Tunnel to Jispa', activities: 'Cross Rohtang via Atal Tunnel.' },
      ],
      min_members: 4,
      max_members: 10,
      visibility: 'private',
      join_mode: 'approval',
      gender_preference: 'any',
      travel_style: 'Adventure Seekers',
      member_requirements: 'Valid driving license, full riding gear, minimum 2,000 km highway riding experience.',
      community_guidelines: 'Strict staggered riding formation. Zero alcohol before riding days.',
      emergency_info: 'SNM Hospital Leh (+91-1982-252014).',
      status: 'open',
      is_featured: 0,
      trending_score: 76,
    },
    {
      id: 'flk_meghalaya_done',
      slug: 'meghalaya-living-root-bridges-2026',
      organizer_id: 'usr_aarav',
      name: 'Meghalaya Living Root Bridges & Caves',
      description:
        'Completed 5-day trek across Cherrapunji, Nongriat Double Decker Bridge, Mawlynnong, and Dawki crystal river.',
      cover_image_url: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80',
      travel_category: 'Adventure & Trekking',
      destination: 'Cherrapunji & Shillong, Meghalaya',
      lat: 25.2702,
      lng: 91.7323,
      starting_location: 'Guwahati',
      departure_date: '2026-10-12',
      return_date: '2026-10-16',
      estimated_budget: 16500,
      budget_breakdown: [
        { label: 'SUV Cab Pool from Guwahati', amount: 5500 },
        { label: 'Khasi Homestays', amount: 6000 },
        { label: 'Guides & Permits', amount: 5000 },
      ],
      transport_preference: 'Innova Crysta Cab Pool',
      accommodation_preference: 'Local Khasi Homestays',
      itinerary: [
        { day: 1, title: 'Guwahati to Shillong', activities: 'Umiam Lake stop and Police Bazar food walk.' },
        { day: 2, title: 'Nongriat 3,500 Steps', activities: 'Trek to Double Decker Living Root Bridge and Rainbow Falls.' },
      ],
      min_members: 4,
      max_members: 8,
      visibility: 'public',
      join_mode: 'approval',
      gender_preference: 'any',
      travel_style: 'Slow & Immersive',
      member_requirements: 'Moderate trek fitness.',
      community_guidelines: 'Respect Khasi village customs and sacred forests.',
      emergency_info: 'NEIGRIHMS Shillong.',
      status: 'completed',
      is_featured: 0,
      trending_score: 91,
    },
  ];

  for (const f of flocks) {
    execute(
      `INSERT INTO flocks (
        id, slug, organizer_id, name, description, cover_image_url, travel_category,
        destination, destination_lat, destination_lng, starting_location,
        departure_date, return_date, estimated_budget, budget_breakdown,
        transport_preference, accommodation_preference, itinerary,
        min_members, max_members, visibility, join_mode, gender_preference,
        travel_style, member_requirements, community_guidelines, emergency_info,
        status, is_featured, trending_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        f.id,
        f.slug,
        f.organizer_id,
        f.name,
        f.description,
        f.cover_image_url,
        f.travel_category,
        f.destination,
        f.lat,
        f.lng,
        f.starting_location,
        f.departure_date,
        f.return_date,
        f.estimated_budget,
        JSON.stringify(f.budget_breakdown),
        f.transport_preference,
        f.accommodation_preference,
        JSON.stringify(f.itinerary),
        f.min_members,
        f.max_members,
        f.visibility,
        f.join_mode,
        f.gender_preference,
        f.travel_style,
        f.member_requirements,
        f.community_guidelines,
        f.emergency_info,
        f.status,
        f.is_featured,
        f.trending_score,
        now,
        now,
      ],
      false,
    );
  }

  // 3. Seed Memberships
  const memberships = [
    ['mem_1', 'flk_gokarna', 'usr_ananya', 'owner'],
    ['mem_2', 'flk_gokarna', 'usr_aarav', 'admin'],
    ['mem_3', 'flk_gokarna', 'usr_kabir', 'member'],
    ['mem_4', 'flk_spiti', 'usr_aarav', 'owner'],
    ['mem_5', 'flk_spiti', 'usr_kabir', 'member'],
    ['mem_6', 'flk_hampi', 'usr_kabir', 'owner'],
    ['mem_7', 'flk_hampi', 'usr_diya', 'member'],
    ['mem_8', 'flk_coorg', 'usr_ananya', 'owner'],
    ['mem_9', 'flk_coorg', 'usr_diya', 'member'],
    ['mem_10', 'flk_ladakh_private', 'usr_aarav', 'owner'],
    ['mem_11', 'flk_ladakh_private', 'usr_kabir', 'member'],
    ['mem_12', 'flk_meghalaya_done', 'usr_aarav', 'owner'],
    ['mem_13', 'flk_meghalaya_done', 'usr_ananya', 'member'],
    ['mem_14', 'flk_meghalaya_done', 'usr_kabir', 'member'],
  ];
  for (const [id, fid, uid, role] of memberships) {
    execute(
      `INSERT INTO flock_members (id, flock_id, user_id, role, status, joined_at, updated_at) VALUES (?, ?, ?, ?, 'joined', ?, ?)`,
      [id, fid, uid, role, now, now],
      false,
    );
  }

  // 4. Seed Pending Join Request + Invitation
  execute(
    `INSERT INTO flock_join_requests (id, flock_id, user_id, message, status, created_at, updated_at)
     VALUES ('jreq_1', 'flk_spiti', 'usr_diya', 'I have done Sikkim high-altitude drives before and would love to join the photography convoy!', 'pending', ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_invitations (id, flock_id, inviter_id, invitee_user_id, invitee_email, token, status, expires_at, created_at, updated_at)
     VALUES ('inv_1', 'flk_ladakh_private', 'usr_aarav', 'usr_ananya', 'ananya@xplorwing.com', 'ladakh-vip-2027', 'pending', '2027-06-01T00:00:00.000Z', ?, ?)`,
    [now, now],
    false,
  );

  // 5. Seed Community Posts, Comments & Reactions
  execute(
    `INSERT INTO flock_posts (id, flock_id, author_id, post_type, content, image_url, is_pinned, is_hidden, created_at, updated_at)
     VALUES ('pst_1', 'flk_gokarna', 'usr_ananya', 'announcement', 'Welcome to the Gokarna Flock! Please confirm your Bengaluru pickup point (Indiranagar or Silk Board) in the comments by Friday so we can lock our Xplorwing Tempo Traveller.', NULL, 1, 0, ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_posts (id, flock_id, author_id, post_type, content, image_url, is_pinned, is_hidden, created_at, updated_at)
     VALUES ('pst_2', 'flk_gokarna', 'usr_kabir', 'tip', 'Pro tip for the 5-beach trail: pack quick-dry trail sandals instead of heavy trekking boots — there is a shallow rocky crossing near Half Moon cove!', 'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=900&q=80', 0, 0, ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_comments (id, post_id, author_id, content, created_at, updated_at)
     VALUES ('cmt_1', 'pst_1', 'usr_aarav', 'Indiranagar 100ft Road works best for me! Also bringing a dry bag for everyone’s phones during kayaking.', ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_reactions (id, post_id, user_id, emoji, created_at) VALUES ('rxn_1', 'pst_1', 'usr_kabir', '🔥', ?)`,
    [now],
    false,
  );
  execute(
    `INSERT INTO flock_reactions (id, post_id, user_id, emoji, created_at) VALUES ('rxn_2', 'pst_2', 'usr_ananya', '🙌', ?)`,
    [now],
    false,
  );

  // 6. Seed Chat Messages
  execute(
    `INSERT INTO flock_messages (id, flock_id, sender_id, content, image_url, reply_to_id, is_announcement, is_deleted, created_at, updated_at)
     VALUES ('msg_1', 'flk_gokarna', 'usr_ananya', 'Hey everyone! Excited for our coastal trail next month. Drop any dietary preferences here.', NULL, NULL, 1, 0, ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_messages (id, flock_id, sender_id, content, image_url, reply_to_id, is_announcement, is_deleted, created_at, updated_at)
     VALUES ('msg_2', 'flk_gokarna', 'usr_kabir', 'Veg/eggetarian here! Are we doing sunrise kayaking on Day 3?', NULL, 'msg_1', 0, 0, ?, ?)`,
    [now, now],
    false,
  );

  // 7. Seed Events
  execute(
    `INSERT INTO flock_events (id, flock_id, creator_id, event_type, title, description, event_date, event_time, location, meeting_link, created_at, updated_at)
     VALUES ('evt_1', 'flk_gokarna', 'usr_ananya', 'pre_trip', 'Pre-Trip Gear & Pickup Briefing', 'Quick 30-min call to finalize packing list, Tempo pickup stops, and buddy pairings.', '2027-01-10', '19:30', 'Google Meet / Online', 'https://meet.xplorwing.com/gokarna-prep', ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_event_attendees (id, event_id, user_id, rsvp_status, updated_at) VALUES ('rsvp_1', 'evt_1', 'usr_ananya', 'going', ?)`,
    [now],
    false,
  );
  execute(
    `INSERT INTO flock_event_attendees (id, event_id, user_id, rsvp_status, updated_at) VALUES ('rsvp_2', 'evt_1', 'usr_aarav', 'going', ?)`,
    [now],
    false,
  );

  // 8. Seed Shared Expenses
  execute(
    `INSERT INTO flock_expenses (id, flock_id, title, category, amount, paid_by_user_id, expense_date, notes, created_at, updated_at)
     VALUES ('exp_1', 'flk_gokarna', 'Xplorwing Tempo Advance Booking', 'transport', 3600, 'usr_ananya', '2026-12-14', 'Advance paid for 12-seater outstation cab', ?, ?)`,
    [now, now],
    false,
  );
  for (const [sid, uid, settled] of [
    ['spl_1', 'usr_ananya', 1],
    ['spl_2', 'usr_aarav', 0],
    ['spl_3', 'usr_kabir', 0],
  ] as const) {
    execute(
      `INSERT INTO flock_expense_splits (id, expense_id, user_id, share_amount, is_settled, updated_at) VALUES (?, 'exp_1', ?, 1200, ?, ?)`,
      [sid, uid, settled, now],
      false,
    );
  }

  // 9. Seed Reviews on Completed Trip
  execute(
    `INSERT INTO flock_reviews (id, flock_id, reviewer_id, rating, comment, highlights, created_at, updated_at)
     VALUES ('rev_1', 'flk_meghalaya_done', 'usr_ananya', 5, 'Aarav paced the Nongriat trek brilliantly and our Khasi homestay hosts were unforgettable!', '["Well Organized","Great Safety","Authentic Local Stays"]', ?, ?)`,
    [now, now],
    false,
  );
  execute(
    `INSERT INTO flock_reviews (id, flock_id, reviewer_id, rating, comment, highlights, created_at, updated_at)
     VALUES ('rev_2', 'flk_meghalaya_done', 'usr_kabir', 5, 'Best group travel vibe I have ever experienced. Expense splitting and cab coordination were effortless.', '["Transparent Expenses","Great Companions"]', ?, ?)`,
    [now, now],
    false,
  );

  // 10. Seed Notifications
  execute(
    `INSERT INTO flock_notifications (id, user_id, flock_id, type, title, body, action_url, is_read, created_at)
     VALUES ('notif_1', 'usr_aarav', 'flk_spiti', 'join_request', 'New join request for Spiti Valley Overland', 'Diya Nair requested to join your Spiti convoy.', '/flocks/flk_spiti/members', 0, ?)`,
    [now],
    false,
  );
  execute(
    `INSERT INTO flock_notifications (id, user_id, flock_id, type, title, body, action_url, is_read, created_at)
     VALUES ('notif_2', 'usr_ananya', 'flk_ladakh_private', 'invitation', 'Invitation to Ladakh Riders Brotherhood', 'Aarav Menon invited you to a private Flock.', '/flock-invitations', 0, ?)`,
    [now],
    true,
  );
}
