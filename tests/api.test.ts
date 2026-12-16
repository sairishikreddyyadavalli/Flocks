import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { initDb } from '../server/db';
import { createApp } from '../server/app';
import { seedDatabaseIfEmpty } from '../server/seed';

let app: ReturnType<typeof createApp>;
let aaravToken = '';
let ananyaToken = '';
let diyaToken = '';

describe('Xplorwing Flocks Full Functional & Security Test Suite', () => {
  beforeAll(async () => {
    await initDb(':memory:');
    seedDatabaseIfEmpty();
    app = createApp();

    const [aaravRes, ananyaRes, diyaRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'aarav@xplorwing.com', password: 'FlockDemo123!' }),
      request(app).post('/api/auth/login').send({ email: 'ananya@xplorwing.com', password: 'FlockDemo123!' }),
      request(app).post('/api/auth/login').send({ email: 'diya@xplorwing.com', password: 'FlockDemo123!' }),
    ]);

    expect(aaravRes.status).toBe(200);
    expect(ananyaRes.status).toBe(200);
    expect(diyaRes.status).toBe(200);

    aaravToken = aaravRes.body.token;
    ananyaToken = ananyaRes.body.token;
    diyaToken = diyaRes.body.token;
  });

  it('discovers public flocks with filters and hides private flocks from non-members', async () => {
    const anonRes = await request(app).get('/api/flocks');
    expect(anonRes.status).toBe(200);
    const ids = anonRes.body.flocks.map((f: { id: string }) => f.id);
    expect(ids).toContain('flk_gokarna');
    expect(ids).not.toContain('flk_ladakh_private');

    const filteredRes = await request(app).get('/api/flocks?destination=Gokarna&budget_max=10000&min_seats=1');
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.flocks.some((f: { id: string }) => f.id === 'flk_gokarna')).toBe(true);

    const memberRes = await request(app).get('/api/flocks').set('Authorization', `Bearer ${aaravToken}`);
    expect(memberRes.body.flocks.map((f: { id: string }) => f.id)).toContain('flk_ladakh_private');
  });

  it('enforces server-side RBAC on private Flock chat, members, and events', async () => {
    const chatRes = await request(app)
      .get('/api/flocks/flk_ladakh_private/messages')
      .set('Authorization', `Bearer ${diyaToken}`);
    expect(chatRes.status).toBe(403);

    const membersRes = await request(app)
      .get('/api/flocks/flk_ladakh_private/members')
      .set('Authorization', `Bearer ${diyaToken}`);
    expect(membersRes.status).toBe(403);

    const ownerChatRes = await request(app)
      .get('/api/flocks/flk_ladakh_private/messages')
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(ownerChatRes.status).toBe(200);
  });

  it('supports instant join, duplicate guard, and leaving', async () => {
    const joinRes = await request(app)
      .post('/api/flocks/flk_gokarna/join')
      .set('Authorization', `Bearer ${diyaToken}`)
      .send({});
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.status).toBe('joined');

    const dupRes = await request(app)
      .post('/api/flocks/flk_gokarna/join')
      .set('Authorization', `Bearer ${diyaToken}`)
      .send({});
    expect(dupRes.status).toBe(409);

    const leaveRes = await request(app)
      .post('/api/flocks/flk_gokarna/leave')
      .set('Authorization', `Bearer ${diyaToken}`);
    expect(leaveRes.status).toBe(200);
  });

  it('supports approval-based join workflow and rejects unauthorized approval', async () => {
    const unauthApprove = await request(app)
      .post('/api/flocks/flk_spiti/requests/jreq_1/decision')
      .set('Authorization', `Bearer ${diyaToken}`)
      .send({ decision: 'approve' });
    expect(unauthApprove.status).toBe(403);

    const ownerApprove = await request(app)
      .post('/api/flocks/flk_spiti/requests/jreq_1/decision')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ decision: 'approve' });
    expect(ownerApprove.status).toBe(200);
    expect(ownerApprove.body.status).toBe('approved');
  });

  it('supports invitation acceptance for private Flocks and grants chat access afterward', async () => {
    const invList = await request(app).get('/api/invitations').set('Authorization', `Bearer ${ananyaToken}`);
    expect(invList.status).toBe(200);
    expect(invList.body.invitations.some((i: { token: string }) => i.token === 'ladakh-vip-2027')).toBe(true);

    const acceptRes = await request(app)
      .post('/api/invitations/ladakh-vip-2027/respond')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ action: 'accept' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.status).toBe('accepted');

    const chatAccess = await request(app)
      .get('/api/flocks/flk_ladakh_private/messages')
      .set('Authorization', `Bearer ${ananyaToken}`);
    expect(chatAccess.status).toBe(200);
  });

  it('supports community feed posts, XSS escaping, reactions, comments, and pinning', async () => {
    const postRes = await request(app)
      .post('/api/flocks/flk_gokarna/posts')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({
        post_type: 'tip',
        content: '<script>alert(1)</script>Bring waterproof phone pouches!',
      });
    expect(postRes.status).toBe(201);
    const postId = postRes.body.id;

    const pinRes = await request(app)
      .patch(`/api/flocks/flk_gokarna/posts/${postId}`)
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ is_pinned: true });
    expect(pinRes.status).toBe(200);

    await request(app)
      .post(`/api/flocks/flk_gokarna/posts/${postId}/reactions`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ emoji: '🔥' });

    await request(app)
      .post(`/api/flocks/flk_gokarna/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ content: 'Great reminder!' });

    const feed = await request(app)
      .get('/api/flocks/flk_gokarna/posts')
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(feed.status).toBe(200);
    const createdPost = feed.body.posts.find((p: { id: string }) => p.id === postId);
    expect(createdPost.content).not.toContain('<script>');
    expect(createdPost.is_pinned).toBe(true);
    expect(createdPost.comments_count).toBe(1);
  });

  it('supports chat messaging, announcements, events, RSVPs, expenses, location consent, and trip completion reviews', async () => {
    // Chat message + deletion
    const msgRes = await request(app)
      .post('/api/flocks/flk_gokarna/messages')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ content: 'Meeting at 9 PM!', is_announcement: true });
    expect(msgRes.status).toBe(201);

    const delRes = await request(app)
      .delete(`/api/flocks/flk_gokarna/messages/${msgRes.body.message.id}`)
      .set('Authorization', `Bearer ${ananyaToken}`);
    expect(delRes.status).toBe(200);

    // Event creation & RSVP
    const evtRes = await request(app)
      .post('/api/flocks/flk_gokarna/events')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({
        event_type: 'departure',
        title: 'Indiranagar Bus Pickup',
        event_date: '2027-01-15',
        event_time: '21:30',
        location: 'Indiranagar Metro Gate',
      });
    expect(evtRes.status).toBe(201);

    const rsvpRes = await request(app)
      .post(`/api/flocks/flk_gokarna/events/${evtRes.body.id}/rsvp`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ rsvp_status: 'going' });
    expect(rsvpRes.status).toBe(200);

    // Consent-based location sharing check
    const noConsentRes = await request(app)
      .post('/api/flocks/flk_gokarna/location-shares')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ lat: 12.97, lng: 77.59, consent_confirmed: false });
    expect(noConsentRes.status).toBe(400);

    const consentRes = await request(app)
      .post('/api/flocks/flk_gokarna/location-shares')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ lat: 12.97, lng: 77.59, label: 'Metro Gate', consent_confirmed: true });
    expect(consentRes.status).toBe(200);

    // Draft creation -> update/publish -> complete -> review -> expenses
    const draftRes = await request(app)
      .post('/api/flocks')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        name: 'Ziro Music & Valley Trail',
        description: 'Explore Ziro pine hills, Apatani villages, and acoustic indie nights with fellow travelers.',
        cover_image_url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
        travel_category: 'Culture & Heritage',
        destination: 'Ziro Valley, Arunachal Pradesh',
        starting_location: 'Guwahati',
        departure_date: '2027-09-20',
        return_date: '2027-09-25',
        estimated_budget: 18500,
        transport_preference: 'Shared SUV',
        accommodation_preference: 'Bamboo Homestays',
        min_members: 3,
        max_members: 8,
        visibility: 'public',
        join_mode: 'instant',
        travel_style: 'Slow & Immersive',
        status: 'draft',
      });
    expect(draftRes.status).toBe(201);
    const flockId = draftRes.body.flock.id;

    // Publish draft
    await request(app)
      .patch(`/api/flocks/${flockId}`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        name: 'Ziro Music & Valley Trail',
        description: 'Explore Ziro pine hills, Apatani villages, and acoustic indie nights with fellow travelers.',
        cover_image_url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
        travel_category: 'Culture & Heritage',
        destination: 'Ziro Valley, Arunachal Pradesh',
        starting_location: 'Guwahati',
        departure_date: '2027-09-20',
        return_date: '2027-09-25',
        estimated_budget: 18500,
        transport_preference: 'Shared SUV',
        accommodation_preference: 'Bamboo Homestays',
        min_members: 3,
        max_members: 8,
        visibility: 'public',
        join_mode: 'instant',
        travel_style: 'Slow & Immersive',
        status: 'open',
      });

    await request(app).post(`/api/flocks/${flockId}/join`).set('Authorization', `Bearer ${diyaToken}`).send({});

    const expRes = await request(app)
      .post(`/api/flocks/${flockId}/expenses`)
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({
        title: 'Homestay Advance',
        category: 'stay',
        amount: 4000,
        paid_by_user_id: 'usr_aarav',
        expense_date: '2027-09-20',
        split_among_user_ids: ['usr_aarav', 'usr_diya'],
      });
    expect(expRes.status).toBe(201);

    const listExp = await request(app)
      .get(`/api/flocks/${flockId}/expenses`)
      .set('Authorization', `Bearer ${diyaToken}`);
    expect(listExp.status).toBe(200);
    expect(listExp.body.total_spend).toBe(4000);
    const diyaBal = listExp.body.balances.find((b: { user_id: string }) => b.user_id === 'usr_diya');
    expect(diyaBal.net_balance).toBe(-2000);
    expect(diyaBal.total_owed).toBe(2000);

    // Complete trip & submit review
    const compRes = await request(app)
      .post(`/api/flocks/${flockId}/complete`)
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(compRes.status).toBe(200);

    const revRes = await request(app)
      .post(`/api/flocks/${flockId}/reviews`)
      .set('Authorization', `Bearer ${diyaToken}`)
      .send({ rating: 5, comment: 'Wonderful itinerary and very supportive group!' });
    expect(revRes.status).toBe(201);
  });
});
