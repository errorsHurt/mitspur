import { Booking, FeatureOption, Luggage, LuggageOption, OfferDraft, Profile, ProfileDraft } from './app.model';

export const FEATURES: FeatureOption[] = [
  { id: 'trunk_large', label: 'Großer Kofferraum' }, { id: 'two_seater', label: 'Zweisitzer' },
  { id: 'no_trunk', label: 'Kein Kofferraum' }, { id: 'ac', label: 'Klimaanlage' },
  { id: 'non_smoking', label: 'Nichtraucherauto' }, { id: 'child_seat', label: 'Kindersitz' },
  { id: 'pets_allowed', label: 'Haustiere erlaubt' },
];

export const LUGGAGE_OPTIONS: LuggageOption[] = [
  { key: 'carryOn', label: 'Handgepäckkoffer' }, { key: 'largeCase', label: 'Großer Reisekoffer' },
  { key: 'backpack', label: 'Rucksack' },
];

const STATUS_LABELS: Record<string, string> = {
  requested: 'Angefragt', accepted: 'Angenommen', booked: 'Gebucht', cancelled: 'Storniert', declined: 'Abgelehnt',
};
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
});

export const freshLuggage = (): Luggage => ({ carryOn: 0, largeCase: 0, backpack: 0 });
export const freshProfileDraft = (profile: Profile | null): ProfileDraft => ({
  name: profile?.name ?? '', bio: profile?.bio ?? '', photo: profile?.photo ?? '',
});
export const freshOffer = (date: string): OfferDraft => ({
  origin: '', destination: '', date, departureTime: '09:00', arrivalTime: '', pickup: '', dropoff: '', description: '',
  distanceKm: null, consumption: null, fuelPrice: null, seats: 2, features: [],
});
export const formatMoney = (cents: number) => euro.format(cents / 100);
export const formatDate = (date: string) => dateFormatter.format(new Date(date + 'T12:00:00Z'));
export const formatTime = (time: string | null | undefined) => time ? time.slice(0, 5) : '';
export const formatFeature = (id: string) => FEATURES.find(item => item.id === id)?.label ?? id;
export const formatStatus = (key: string) => STATUS_LABELS[key] ?? key;
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0] ?? '').join('').toUpperCase();
export const counterparty = (booking: Booking) => booking.role === 'driver' ? booking.passenger : booking.ride.driver;
