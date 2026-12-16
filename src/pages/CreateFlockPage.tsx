import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, ImagePlus, Plus, Save, Trash2 } from 'lucide-react';
import { apiFetch, apiUpload } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { TRAVEL_CATEGORIES, TRAVEL_STYLES } from '@shared/schemas';
import type { FlockBudgetItem, FlockItineraryDay, FlockSummary } from '@shared/types';

const COVER_PRESETS = [
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
];

export function CreateFlockPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftId = searchParams.get('draft');

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Step 1
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_PRESETS[0]);
  const [category, setCategory] = useState<string>(TRAVEL_CATEGORIES[0]);
  const [destination, setDestination] = useState('');

  // Step 2
  const [startingLocation, setStartingLocation] = useState('');
  const [departureDate, setDepartureDate] = useState('2027-03-15');
  const [returnDate, setReturnDate] = useState('2027-03-19');
  const [estimatedBudget, setEstimatedBudget] = useState(8500);
  const [transportPreference, setTransportPreference] = useState('Xplorwing Shared Cab / Tempo');
  const [accommodationPreference, setAccommodationPreference] = useState('Boutique Homestay / Hostel');
  const [budgetBreakdown, setBudgetBreakdown] = useState<FlockBudgetItem[]>([
    { label: 'Transport & Transfers', amount: 3000 },
    { label: 'Accommodation', amount: 3500 },
    { label: 'Meals & Activities', amount: 2000 },
  ]);
  const [itinerary, setItinerary] = useState<FlockItineraryDay[]>([
    { day: 1, title: 'Arrival & Group Icebreaker', activities: 'Check-in, sunset viewpoint walk, welcome dinner.' },
  ]);

  // Step 3
  const [minMembers, setMinMembers] = useState(3);
  const [maxMembers, setMaxMembers] = useState(10);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [joinMode, setJoinMode] = useState<'instant' | 'approval'>('instant');
  const [genderPreference, setGenderPreference] = useState<'any' | 'women_only' | 'men_only'>('any');
  const [travelStyle, setTravelStyle] = useState<string>(TRAVEL_STYLES[0]);
  const [memberRequirements, setMemberRequirements] = useState('');
  const [communityGuidelines, setCommunityGuidelines] = useState(
    'Respect fellow travelers, keep shared spaces clean, and honor safety guidelines.',
  );
  const [emergencyInfo, setEmergencyInfo] = useState('');

  useEffect(() => {
    if (!draftId || !user) return;
    apiFetch<{ drafts: FlockSummary[] }>('/my-flocks')
      .then((res) => {
        const found = res.drafts.find((d) => d.id === draftId);
        if (!found) return;
        setName(found.name);
        setDescription(found.description);
        setCoverUrl(found.cover_image_url);
        setCategory(found.travel_category);
        setDestination(found.destination);
        setStartingLocation(found.starting_location);
        setDepartureDate(found.departure_date);
        setReturnDate(found.return_date);
        setEstimatedBudget(found.estimated_budget);
        setTransportPreference(found.transport_preference);
        setAccommodationPreference(found.accommodation_preference);
        if (found.budget_breakdown.length) setBudgetBreakdown(found.budget_breakdown);
        if (found.itinerary.length) setItinerary(found.itinerary);
        setMinMembers(found.min_members);
        setMaxMembers(found.max_members);
        setVisibility(found.visibility);
        setJoinMode(found.join_mode);
        setGenderPreference(found.gender_preference);
        setTravelStyle(found.travel_style);
        setMemberRequirements(found.member_requirements);
        setCommunityGuidelines(found.community_guidelines);
        setEmergencyInfo(found.emergency_info);
      })
      .catch(() => {});
  }, [draftId, user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-extrabold text-2xl mb-2">Sign in to Start a Flock</h1>
        <p className="text-sm text-muted-foreground mb-5">
          Create travel groups, manage member approvals, and coordinate group itineraries with your Xplorwing profile.
        </p>
        <Link to="/auth" className="inline-block px-6 py-3 rounded-xl bg-[#E5F76D] text-[#003B30] font-bold text-sm">
          Sign In / Switch Demo Traveler
        </Link>
      </div>
    );
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await apiUpload(file, undefined, 'flock_cover');
      setCoverUrl(url);
    } catch (err: any) {
      setError(err.message || 'Cover upload failed');
    }
  };

  const validateStep = (currentStep: number): boolean => {
    setError('');
    if (currentStep === 1) {
      if (name.trim().length < 3) return setError('Flock name must be at least 3 characters.'), false;
      if (description.trim().length < 15) return setError('Description must be at least 15 characters.'), false;
      if (!destination.trim()) return setError('Destination is required.'), false;
    } else if (currentStep === 2) {
      if (!startingLocation.trim()) return setError('Starting location is required.'), false;
      if (returnDate < departureDate) return setError('Return date must be on or after departure date.'), false;
      if (estimatedBudget < 0) return setError('Estimated budget cannot be negative.'), false;
    } else if (currentStep === 3) {
      if (maxMembers < minMembers) return setError('Max members must be >= Min members.'), false;
    }
    return true;
  };

  const submitFlock = async (status: 'draft' | 'open') => {
    if (status === 'open' && (!validateStep(1) || !validateStep(2) || !validateStep(3))) return;
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: name.trim() || 'Untitled Draft Flock',
        description: description.trim() || 'Draft travel Flock description pending completion.',
        cover_image_url: coverUrl,
        travel_category: category,
        destination: destination.trim() || 'TBD',
        starting_location: startingLocation.trim() || 'TBD',
        departure_date: departureDate,
        return_date: returnDate,
        estimated_budget: Number(estimatedBudget) || 0,
        budget_breakdown: budgetBreakdown.filter((b) => b.label.trim()),
        transport_preference: transportPreference,
        accommodation_preference: accommodationPreference,
        itinerary: itinerary.filter((i) => i.title.trim() && i.activities.trim()),
        min_members: Number(minMembers),
        max_members: Number(maxMembers),
        visibility,
        join_mode: joinMode,
        gender_preference: genderPreference,
        travel_style: travelStyle,
        member_requirements: memberRequirements,
        community_guidelines: communityGuidelines,
        emergency_info: emergencyInfo,
        status,
      };

      const res = draftId
        ? await apiFetch<{ flock: FlockSummary }>(`/flocks/${draftId}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiFetch<{ flock: FlockSummary }>('/flocks', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      navigate(status === 'draft' ? '/my-flocks' : `/flocks/${res.flock.id}`);
    } catch (err: any) {
      setError(err.message || 'Could not save Flock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Create a Travel Flock</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Step {step} of 4 · Save as draft anytime or publish to Xplorwing Discover.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => submitFlock('draft')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card text-xs font-bold hover:bg-secondary self-start"
        >
          <Save className="h-3.5 w-3.5" /> Save Draft
        </button>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-2 mb-6">
        {['Basic Info', 'Travel & Itinerary', 'Community Settings', 'Review & Publish'].map((label, idx) => {
          const sNum = idx + 1;
          const active = step === sNum;
          const done = step > sNum;
          return (
            <button
              key={label}
              type="button"
              onClick={() => sNum < step && setStep(sNum)}
              className={`p-2.5 rounded-xl border text-left transition ${
                active
                  ? 'border-[#005445] bg-[#E5F76D]/25 dark:border-[#E5F76D]'
                  : done
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-border bg-card opacity-70'
              }`}
            >
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Step {sNum}</p>
              <p className="text-xs font-bold truncate">{label}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-subtle space-y-6">
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1">Flock Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Coorg Monsoon Coffee & Waterfall Trail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Destination *</label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g., Coorg, Karnataka"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Travel Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                >
                  {TRAVEL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Description *</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the trip vibe, who should join, and what makes this Flock special..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-2">Cover Photo *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                {COVER_PRESETS.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setCoverUrl(url)}
                    className={`h-20 rounded-xl overflow-hidden border-2 transition ${
                      coverUrl === url ? 'border-[#005445] dark:border-[#E5F76D]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt="Preset cover" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-secondary text-xs font-semibold cursor-pointer hover:opacity-90">
                  <ImagePlus className="h-4 w-4" /> Upload Custom Cover
                  <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                </label>
                <input
                  type="text"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="Or paste image URL"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Starting Location *</label>
                <input
                  type="text"
                  value={startingLocation}
                  onChange={(e) => setStartingLocation(e.target.value)}
                  placeholder="e.g., Bengaluru"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Estimated Budget per Person (₹) *</label>
                <input
                  type="number"
                  value={estimatedBudget}
                  onChange={(e) => setEstimatedBudget(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Departure Date *</label>
                <input
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Return Date *</label>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Transport Preference *</label>
                <input
                  type="text"
                  value={transportPreference}
                  onChange={(e) => setTransportPreference(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Accommodation Preference *</label>
                <input
                  type="text"
                  value={accommodationPreference}
                  onChange={(e) => setAccommodationPreference(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
            </div>

            {/* Budget Breakdown */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold">Budget Breakdown</label>
                <button
                  type="button"
                  onClick={() => setBudgetBreakdown([...budgetBreakdown, { label: '', amount: 0 }])}
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent dark:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </button>
              </div>
              <div className="space-y-2">
                {budgetBreakdown.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => {
                        const copy = [...budgetBreakdown];
                        copy[idx].label = e.target.value;
                        setBudgetBreakdown(copy);
                      }}
                      placeholder="Category (e.g., Stay)"
                      className="flex-1 px-3 py-2 rounded-lg border border-input bg-background text-xs"
                    />
                    <input
                      type="number"
                      value={item.amount}
                      onChange={(e) => {
                        const copy = [...budgetBreakdown];
                        copy[idx].amount = Number(e.target.value);
                        setBudgetBreakdown(copy);
                      }}
                      className="w-28 px-3 py-2 rounded-lg border border-input bg-background text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setBudgetBreakdown(budgetBreakdown.filter((_, i) => i !== idx))}
                      className="p-2 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Travel Itinerary */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold">Day-by-Day Itinerary</label>
                <button
                  type="button"
                  onClick={() =>
                    setItinerary([...itinerary, { day: itinerary.length + 1, title: '', activities: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent dark:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Day
                </button>
              </div>
              <div className="space-y-3">
                {itinerary.map((day, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-border bg-secondary/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-accent dark:text-primary">Day {day.day}</span>
                      {itinerary.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItinerary(
                              itinerary.filter((_, i) => i !== idx).map((d, i) => ({ ...d, day: i + 1 })),
                            )
                          }
                          className="text-xs text-destructive"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={day.title}
                      onChange={(e) => {
                        const copy = [...itinerary];
                        copy[idx].title = e.target.value;
                        setItinerary(copy);
                      }}
                      placeholder="Day headline"
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                    />
                    <textarea
                      rows={2}
                      value={day.activities}
                      onChange={(e) => {
                        const copy = [...itinerary];
                        copy[idx].activities = e.target.value;
                        setItinerary(copy);
                      }}
                      placeholder="Key stops, activities, and stay details"
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Minimum Members *</label>
                <input
                  type="number"
                  min={2}
                  value={minMembers}
                  onChange={(e) => setMinMembers(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Maximum Members *</label>
                <input
                  type="number"
                  min={2}
                  value={maxMembers}
                  onChange={(e) => setMaxMembers(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                >
                  <option value="public">Public (Visible on Discover)</option>
                  <option value="private">Private (Invite & Members Only)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Joining Workflow</label>
                <select
                  value={joinMode}
                  onChange={(e) => setJoinMode(e.target.value as 'instant' | 'approval')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                >
                  <option value="instant">Instant Join (Open seats)</option>
                  <option value="approval">Approval Required (Organizer reviews)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Travel Style</label>
                <select
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                >
                  {TRAVEL_STYLES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Group Preference</label>
                <select
                  value={genderPreference}
                  onChange={(e) => setGenderPreference(e.target.value as 'any' | 'women_only' | 'men_only')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
                >
                  <option value="any">Open to All</option>
                  <option value="women_only">Women-Only Safety Group</option>
                  <option value="men_only">Men-Only Group</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Member Requirements</label>
              <textarea
                rows={2}
                value={memberRequirements}
                onChange={(e) => setMemberRequirements(e.target.value)}
                placeholder="Fitness expectations, age/license requirements, gear notes..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Community Guidelines</label>
              <textarea
                rows={2}
                value={communityGuidelines}
                onChange={(e) => setCommunityGuidelines(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Emergency & Safety Info (Nearest hospital / SOS)</label>
              <input
                type="text"
                value={emergencyInfo}
                onChange={(e) => setEmergencyInfo(e.target.value)}
                placeholder="Nearest district hospital, highway emergency contact..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 p-3 text-xs">
              <span className="font-bold">Organizer on record:</span> {user.full_name} ({user.home_city || 'India'})
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="rounded-xl overflow-hidden border border-border">
              <img src={coverUrl} alt={name} className="h-48 w-full object-cover" />
              <div className="p-4 space-y-2">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary font-semibold">{category}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary font-semibold">{travelStyle}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E5F76D] text-[#003B30] font-bold">
                    {visibility.toUpperCase()} · {joinMode === 'instant' ? 'INSTANT JOIN' : 'APPROVAL'}
                  </span>
                </div>
                <h2 className="font-display font-extrabold text-xl">{name}</h2>
                <p className="text-xs text-muted-foreground">{description}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border text-xs">
                  <div><span className="text-muted-foreground block">Destination</span><strong>{destination}</strong></div>
                  <div><span className="text-muted-foreground block">Starts From</span><strong>{startingLocation}</strong></div>
                  <div><span className="text-muted-foreground block">Dates</span><strong>{departureDate} → {returnDate}</strong></div>
                  <div><span className="text-muted-foreground block">Budget / Person</span><strong>₹{estimatedBudget.toLocaleString('en-IN')}</strong></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-xs font-bold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => validateStep(step) && setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-xs font-bold hover:opacity-90"
            >
              Continue <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => submitFlock('open')}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              <Check className="h-4 w-4" /> {saving ? 'Publishing...' : 'Publish Flock'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
