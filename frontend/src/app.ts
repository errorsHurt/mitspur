import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Profile { id: string; name: string; bio: string; photo: string; email?: string }
interface Ride {
  id: string; driver: Profile; origin: string; destination: string; date: string; pickup: string;
  dropoff: string; description: string; distanceKm: number; consumption: number; fuelPrice: number;
  seats: number; availableSeats: number; features: string[]; seatCents: number; status: string;
}
interface Luggage { carryOn: number; largeCase: number; backpack: number }
interface Booking {
  id: string; ride: Ride; passenger: Profile; role: 'driver' | 'passenger'; status: string;
  seats: number; luggage: Luggage; totalCents: number; canCancel: boolean; cancellationQuoteCents: number;
  payment: { amountCents: number; status: string } | null; refund: { amountCents: number } | null;
}
interface Message { id: string; senderId: string; body: string; sentAt: string }
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
type Page = 'search' | 'offer' | 'trips' | 'profile';
const features = [
  { id: 'trunk_large', label: 'Großer Kofferraum' }, { id: 'two_seater', label: 'Zweisitzer' },
  { id: 'no_trunk', label: 'Kein Kofferraum' }, { id: 'ac', label: 'Klimaanlage' },
  { id: 'non_smoking', label: 'Nichtraucherauto' }, { id: 'child_seat', label: 'Kindersitz' },
  { id: 'pets_allowed', label: 'Haustiere erlaubt' },
];
const labels: Record<string, string> = {
  requested: 'Angefragt', accepted: 'Angenommen', booked: 'Gebucht', cancelled: 'Storniert', declined: 'Abgelehnt',
};
const freshLuggage = (): Luggage => ({ carryOn: 0, largeCase: 0, backpack: 0 });
const freshOffer = (date: string) => ({
  origin: '', destination: '', date, pickup: '', dropoff: '', description: '',
  distanceKm: null as number | null, consumption: null as number | null, fuelPrice: null as number | null,
  seats: 2, features: [] as string[],
});
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const formatter = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

@Component({
  selector: 'mitspur-app',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  readonly page = signal<Page>('search');
  readonly user = signal<Profile | null>(null);
  readonly rides = signal<Ride[]>([]);
  readonly ownedRides = signal<Ride[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly booking = signal<Booking | null>(null);
  readonly messages = signal<Message[]>([]);
  readonly selectedRide = signal<Ride | null>(null);
  readonly showAuth = signal(false);
  readonly activeError = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly searched = signal(false);
  readonly installHelp = signal(false);
  readonly demo = signal(false);
  readonly featureOptions = features;
  readonly luggageOptions: { key: keyof Luggage; label: string }[] = [
    { key: 'carryOn', label: 'Handgepäckkoffer' }, { key: 'largeCase', label: 'Großer Reisekoffer' },
    { key: 'backpack', label: 'Rucksack' },
  ];

  today = '';
  searchFields = { origin: '', destination: '', date: '' };
  offer = freshOffer('');
  profile = { name: '', bio: '', photo: '' };
  credentials = { email: '', password: '', name: '' };
  register = false;
  authReturn: Page = 'search';
  seats = 1;
  luggage = freshLuggage();
  consent = false;
  chatText = '';
  confirmAction: { title: string; body: string; do: () => Promise<void> } | null = null;
  private refreshTimer = 0;
  private installPrompt?: InstallPrompt;
  private readonly detectInstall = (event: Event) => {
    event.preventDefault();
    this.installPrompt = event as InstallPrompt;
  };

  async ngOnInit() {
    window.addEventListener('beforeinstallprompt', this.detectInstall);
    try {
      const session = await this.api<{ user: Profile | null; demo: boolean; today: string }>('/auth/session');
      this.today = session.today;
      this.offer.date = this.today;
      this.demo.set(session.demo);
      this.setUser(session.user);
      await this.fetchRides();
    } catch (error) {
      this.activeError.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
    this.refreshTimer = window.setInterval(() => {
      if (!document.hidden && this.page() === 'trips' && !this.busy()) void this.refreshOpenBooking();
    }, 3500);
  }

  ngOnDestroy() {
    window.removeEventListener('beforeinstallprompt', this.detectInstall);
    window.clearInterval(this.refreshTimer);
  }

  go(page: Page) {
    this.activeError.set('');
    this.notice.set('');
    this.booking.set(null);
    this.selectedRide.set(null);
    if (page !== 'search' && !this.user()) {
      this.authReturn = page;
      this.showAuth.set(true);
      return;
    }
    this.page.set(page);
    if (page === 'trips') void this.run(() => this.fetchMine());
    if (page === 'search') void this.run(() => this.fetchRides());
    window.scrollTo({ top: 0 });
  }

  search() {
    this.searched.set(Boolean(this.searchFields.origin.trim() || this.searchFields.destination.trim() || this.searchFields.date));
    void this.run(() => this.fetchRides());
  }

  swapRoute() {
    const { origin, destination } = this.searchFields;
    this.searchFields = { ...this.searchFields, origin: destination, destination: origin };
    this.search();
  }

  resetSearch() {
    this.searchFields = { origin: '', destination: '', date: '' };
    this.search();
  }

  pickRide(ride: Ride) {
    this.activeError.set('');
    this.selectedRide.set(ride);
    this.luggage = freshLuggage();
    this.seats = 1;
  }

  requestRide(ride: Ride) {
    if (!this.user()) {
      this.authReturn = 'search';
      this.showAuth.set(true);
      return;
    }
    void this.run(async () => {
      const booking = await this.api<Booking>('/bookings', 'POST', { rideId: ride.id, seats: this.seats, luggage: this.luggage });
      this.selectedRide.set(null);
      this.page.set('trips');
      await this.fetchMine();
      await this.openBooking(booking);
      this.notice.set('Anfrage gesendet. Ihr könnt euch jetzt im Chat abstimmen.');
    });
  }

  chooseFeature(id: string) {
    this.offer.features = this.offer.features.includes(id) ? this.offer.features.filter(item => item !== id) : [...this.offer.features, id];
    if (id === 'two_seater' && this.offer.features.includes(id)) this.offer.seats = 1;
  }

  estimate() {
    const { distanceKm, consumption, fuelPrice, seats } = this.offer;
    return distanceKm && consumption && fuelPrice && seats > 0
      ? Math.floor(distanceKm * consumption * fuelPrice / (seats + 1) + 1e-8) : 0;
  }

  publish() {
    void this.run(async () => {
      await this.api<Ride>('/rides', 'POST', this.offer);
      this.offer = freshOffer(this.today);
      this.page.set('trips');
      await this.fetchMine();
      this.notice.set('Deine Fahrt wurde veröffentlicht.');
      window.scrollTo({ top: 0 });
    });
  }

  async openBooking(item: Booking) {
    this.booking.set(item);
    this.messages.set([]);
    this.consent = false;
    this.chatText = '';
    this.activeError.set('');
    await this.refreshOpenBooking(true);
    window.scrollTo({ top: 0 });
  }

  respond(action: 'accept' | 'decline') {
    const current = this.booking();
    if (!current) return;
    void this.run(async () => {
      const updated = await this.api<Booking>('/bookings/' + current.id + '/' + action, 'POST', {});
      this.booking.set(updated);
      await this.fetchMine();
      this.notice.set(action === 'accept' ? 'Anfrage angenommen. Die mitfahrende Person kann jetzt buchen.' : 'Anfrage abgelehnt.');
    });
  }

  checkout() {
    const item = this.booking();
    if (!item || !this.consent) return;
    void this.run(async () => {
      const mandate = await this.api<{ id: string }>('/payments/sepa/mandates', 'POST', { consent: true });
      const updated = await this.api<Booking>('/bookings/' + item.id + '/checkout', 'POST', { mandateId: mandate.id });
      this.booking.set(updated);
      await this.fetchMine();
      this.notice.set('Buchung bestätigt. Die SEPA-Testzahlung wurde simuliert.');
    });
  }

  askCancel(item: Booking) {
    this.confirmAction = {
      title: 'Buchung stornieren?',
      body: item.payment ? 'Simulierte Erstattung: ' + this.money(item.cancellationQuoteCents) + '.' : 'Die Anfrage wird zurückgezogen.',
      do: async () => {
        this.booking.set(await this.api<Booking>('/bookings/' + item.id + '/cancel', 'POST', {}));
        await this.fetchMine();
        this.notice.set('Die Buchung wurde storniert.');
      },
    };
  }

  cancelRide(ride: Ride) {
    this.confirmAction = {
      title: 'Fahrt absagen?',
      body: 'Alle Anfragen werden geschlossen. Gebuchte Plätze werden vollständig erstattet.',
      do: async () => {
        await this.api('/rides/' + ride.id + '/cancel', 'POST', {});
        await this.fetchMine();
        this.notice.set('Die Fahrt wurde abgesagt.');
      },
    };
  }

  confirm() {
    const action = this.confirmAction;
    this.confirmAction = null;
    if (action) void this.run(action.do);
  }

  sendMessage() {
    const item = this.booking();
    if (!item || !this.chatText.trim()) return;
    const body = this.chatText.trim();
    void this.run(async () => {
      const message = await this.api<Message>('/bookings/' + item.id + '/chat', 'POST', { body });
      if (this.booking()?.id === item.id) this.messages.update(messages => [...messages.filter(entry => entry.id !== message.id), message]);
      this.chatText = '';
    });
  }

  authenticate() {
    void this.run(async () => {
      const path = this.register ? '/auth/register' : '/auth/login';
      this.finishAuth(await this.api<Profile>(path, 'POST', this.credentials));
    });
  }

  demoLogin(account: string) {
    void this.run(async () => this.finishAuth(await this.api<Profile>('/auth/demo', 'POST', { account })));
  }

  logout() {
    void this.run(async () => {
      await this.api('/auth/logout', 'POST', {});
      this.setUser(null);
      this.bookings.set([]);
      this.ownedRides.set([]);
      this.go('search');
    });
  }

  saveProfile() {
    void this.run(async () => {
      this.setUser(await this.api<Profile>('/auth/profile', 'PATCH', this.profile));
      this.notice.set('Profil gespeichert.');
    });
  }

  photoChange(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 440_000) {
      this.activeError.set('Das Profilbild muss ein PNG, JPEG oder WebP mit höchstens 440 KB sein.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { this.profile = { ...this.profile, photo: String(reader.result) }; };
    reader.onerror = () => this.activeError.set('Das Bild konnte nicht gelesen werden.');
    reader.readAsDataURL(file);
  }

  async install() {
    if (!this.installPrompt) {
      this.installHelp.set(true);
      return;
    }
    await this.installPrompt.prompt();
    await this.installPrompt.userChoice;
    this.installPrompt = undefined;
  }

  money(cents: number) { return euro.format(cents / 100); }
  dateLabel(date: string) { return formatter.format(new Date(date + 'T12:00:00Z')); }
  feature(id: string) { return this.featureOptions.find(feature => feature.id === id)?.label ?? id; }
  status(key: string) { return labels[key] ?? key; }
  initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] ?? '').join('').toUpperCase(); }
  trackMessage(_index: number, message: Message) { return message.id; }
  counterparty(booking: Booking) { return booking.role === 'driver' ? booking.passenger : booking.ride.driver; }

  private finishAuth(user: Profile) {
    this.setUser(user);
    this.credentials.password = '';
    this.showAuth.set(false);
    if (this.authReturn !== 'search') {
      const page = this.authReturn;
      this.authReturn = 'search';
      this.page.set(page);
      if (page === 'trips') void this.fetchMine().catch(error => this.activeError.set(this.errorMessage(error)));
    }
  }

  private setUser(user: Profile | null) {
    this.user.set(user);
    this.profile = { name: user?.name ?? '', bio: user?.bio ?? '', photo: user?.photo ?? '' };
  }

  private async fetchRides() {
    const query = new URLSearchParams(this.searchFields).toString();
    this.rides.set(await this.api<Ride[]>('/rides?' + query));
  }

  private async fetchMine() {
    const [rides, bookings] = await Promise.all([this.api<Ride[]>('/my/rides'), this.api<Booking[]>('/bookings')]);
    this.ownedRides.set(rides);
    this.bookings.set(bookings);
  }

  private async refreshOpenBooking(report = false) {
    const id = this.booking()?.id;
    try {
      if (!id) {
        if (this.user()) await this.fetchMine();
        return;
      }
      const [booking, messages] = await Promise.all([
        this.api<Booking>('/bookings/' + id), this.api<Message[]>('/bookings/' + id + '/chat'),
      ]);
      if (this.booking()?.id === id && (report || !this.busy())) {
        this.booking.set(booking);
        this.messages.set(messages);
      }
    } catch (error) {
      if (report) this.activeError.set(this.errorMessage(error));
    }
  }

  private async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.activeError.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.activeError.set(this.errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  private errorMessage(error: unknown) {
    if (!navigator.onLine || error instanceof TypeError) return 'Zurzeit ist keine Verbindung zur App verfügbar. Versuche es online erneut.';
    return error instanceof Error ? error.message : 'Die Aktion ist fehlgeschlagen.';
  }

  private async api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch('/api' + path, {
      method, credentials: 'same-origin',
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error ?? (response.status === 401 ? 'Melde dich zuerst an.' : 'Die Aktion ist fehlgeschlagen.'));
    if (data === null) throw new Error('Das Backend hat keine gültige Antwort gesendet.');
    return data;
  }
}
