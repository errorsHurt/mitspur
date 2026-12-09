export interface Profile { id: string; name: string; bio: string; photo: string; email?: string }
export interface Ride {
  id: string; driver: Profile; origin: string; destination: string; date: string; departureTime: string | null;
  arrivalTime: string | null; pickup: string; dropoff: string; description: string; distanceKm: number; consumption: number; fuelPrice: number;
  seats: number; availableSeats: number; features: string[]; seatCents: number; status: string;
}
export interface SearchCriteria { origin: string; destination: string; date: string }
export interface Luggage { carryOn: number; largeCase: number; backpack: number }
export interface Booking {
  id: string; ride: Ride; passenger: Profile; role: 'driver' | 'passenger'; status: string;
  seats: number; luggage: Luggage; totalCents: number; canCancel: boolean; cancellationQuoteCents: number;
  payment: { amountCents: number; status: string } | null; refund: { amountCents: number } | null;
}
export interface Message { id: string; senderId: string; body: string; sentAt: string }
export interface FeatureOption { id: string; label: string }
export interface LuggageOption { key: keyof Luggage; label: string }
export interface OfferDraft {
  origin: string; destination: string; date: string; departureTime: string; arrivalTime: string; pickup: string; dropoff: string;
  description: string; distanceKm: number | null; consumption: number | null; fuelPrice: number | null;
  seats: number; features: string[];
}
export interface ProfileDraft { name: string; bio: string; photo: string }
export interface Credentials { email: string; password: string; name: string }
export interface ConfirmationAction { title: string; body: string; do: () => Promise<void> }
export interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
export type Page = 'search' | 'offer' | 'trips' | 'profile';
