import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AccountApi } from './app/core/account-api';
import { BookingsApi } from './app/core/bookings-api';
import { PaymentsApi } from './app/core/payments-api';
import { RidesApi } from './app/core/rides-api';
import { RideSearchStore } from './app/core/ride-search.store';
import { AuthDialog } from './app/features/auth/auth-dialog';
import { OfferPage } from './app/features/offer/offer-page';
import { ProfilePage } from './app/features/profile/profile-page';
import { RideDetailsDialog } from './app/features/rides/ride-details-dialog';
import { SearchPage } from './app/features/search/search-page';
import { TripsPage } from './app/features/trips/trips-page';
import { freshLuggage, freshOffer, freshProfileDraft, formatMoney } from './app/data';
import { Booking, ConfirmationAction, Credentials, InstallPrompt, Luggage, Message, Page, Profile, ProfileDraft, Ride, SearchCriteria } from './app/app.model';
import { AppHeader } from './app/shared/app-header';
import { ConfirmationDialog } from './app/shared/confirmation-dialog';
import { InstallHelpDialog } from './app/shared/install-help-dialog';
import { MobileNav } from './app/shared/mobile-nav';

@Component({
  selector: 'mitspur-app',
  imports: [AppHeader, AuthDialog, ConfirmationDialog, InstallHelpDialog, MobileNav, OfferPage, ProfilePage, RideDetailsDialog, SearchPage, TripsPage],
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly accountApi = inject(AccountApi);
  private readonly ridesApi = inject(RidesApi);
  readonly rideSearch = inject(RideSearchStore);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly paymentsApi = inject(PaymentsApi);
  readonly page = signal<Page>('search');
  readonly user = signal<Profile | null>(null);
  readonly rides = this.rideSearch.rides;
  readonly ownedRides = signal<Ride[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly booking = signal<Booking | null>(null);
  readonly messages = signal<Message[]>([]);
  readonly selectedRide = signal<Ride | null>(null);
  readonly showAuth = signal(false);
  readonly activeError = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  private readonly sessionLoading = signal(true);
  readonly loading = computed(() => this.sessionLoading() || this.rideSearch.loading());
  readonly searched = signal(false);
  readonly recentSearches = signal<SearchCriteria[]>([]);
  readonly installHelp = signal(false);
  readonly demo = signal(false);
  today = '';
  searchFields = { origin: '', destination: '', date: '' };
  offer = freshOffer('');
  profile: ProfileDraft = { name: '', bio: '', photo: '' };
  credentials = { email: '', password: '', name: '' };
  register = false;
  authReturn: Page = 'search';
  seats = 1;
  luggage = freshLuggage();
  consent = false;
  chatText = '';
  confirmAction: ConfirmationAction | null = null;
  private refreshTimer = 0;
  private routeSubscription?: Subscription;
  private modalFocusFrame = 0;
  private readonly modalTriggers: (HTMLElement | null)[] = [];
  private installPrompt?: InstallPrompt;
  private readonly detectInstall = (event: Event) => {
    event.preventDefault();
    this.installPrompt = event as InstallPrompt;
  };

  async ngOnInit() {
    window.addEventListener('beforeinstallprompt', this.detectInstall);
    this.routeSubscription = this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => this.applyRoute(event.urlAfterRedirects));
    this.applyRoute(this.router.url);
    try {
      const session = await this.accountApi.session();
      this.today = session.today;
      this.offer.date = this.today;
      this.demo.set(session.demo);
      this.setUser(session.user);
      const currentPage = this.page();
      if (currentPage !== 'search' && !session.user) {
        this.authReturn = currentPage;
        this.showAuth.set(true);
        this.openDialog();
        this.page.set('search');
        void this.router.navigateByUrl('/');
      }
      await this.fetchRides();
    } catch (error) {
      this.activeError.set(this.errorMessage(error));
    } finally {
      this.sessionLoading.set(false);
    }
    this.refreshTimer = window.setInterval(() => {
      if (!document.hidden && this.page() === 'trips' && !this.busy()) void this.refreshOpenBooking();
    }, 3500);
  }

  ngOnDestroy() {
    window.removeEventListener('beforeinstallprompt', this.detectInstall);
    this.routeSubscription?.unsubscribe();
    window.clearInterval(this.refreshTimer);
    window.cancelAnimationFrame(this.modalFocusFrame);
  }

  @HostListener('document:keydown', ['$event'])
  handleModalKeys(event: KeyboardEvent) {
    const dialog = this.activeDialog();
    if (!dialog) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeTopDialog();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = this.dialogFocusables(dialog);
    if (!focusable.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (!dialog.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  go(page: Page) {
    this.activeError.set('');
    this.notice.set('');
    this.booking.set(null);
    this.selectedRide.set(null);
    if (page !== 'search' && !this.user()) {
      this.authReturn = page;
      this.showAuth.set(true);
      this.openDialog();
      return;
    }
    this.page.set(page);
    void this.router.navigateByUrl(page === 'search' ? '/' : `/${page}`);
    if (page === 'trips') void this.run(() => this.fetchMine());
    if (page === 'search') void this.run(() => this.fetchRides());
    window.scrollTo({ top: 0 });
  }

  search(criteria: SearchCriteria = this.searchFields) {
    this.searched.set(true);
    void this.run(() => this.fetchRides(criteria));
  }

  retrySearch() { void this.run(() => this.fetchRides()); }

  resetSearch() {
    this.searchFields = { origin: '', destination: '', date: '' };
    this.searched.set(false);
    void this.run(() => this.fetchRides());
  }

  pickRide(ride: Ride) {
    this.activeError.set('');
    this.selectedRide.set(ride);
    this.luggage = freshLuggage();
    this.seats = 1;
    this.openDialog();
  }

  closeRideDialog() { this.closeDialog(() => this.selectedRide.set(null)); }
  closeAuthDialog() { this.closeDialog(() => this.showAuth.set(false)); }
  closeConfirmation() { this.closeDialog(() => { this.confirmAction = null; }); }
  closeInstallHelp() { this.closeDialog(() => this.installHelp.set(false)); }

  requestRide(ride: Ride) {
    if (!this.user()) {
      this.authReturn = 'search';
      this.showAuth.set(true);
      this.openDialog();
      return;
    }
    void this.run(async () => {
      const booking = await this.bookingsApi.requestRide(ride.id, this.seats, this.luggage);
      this.closeRideDialog();
      this.page.set('trips');
      void this.router.navigateByUrl('/trips');
      await this.fetchMine();
      await this.openBooking(booking);
      this.notice.set('Anfrage gesendet. Ihr könnt euch jetzt im Chat abstimmen.');
    });
  }

  publish() {
    void this.run(async () => {
      await this.ridesApi.publish(this.offer);
      this.offer = freshOffer(this.today);
      this.page.set('trips');
      void this.router.navigateByUrl('/trips');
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
      const updated = await this.bookingsApi.respond(current.id, action);
      this.booking.set(updated);
      await this.fetchMine();
      this.notice.set(action === 'accept' ? 'Anfrage angenommen. Die mitfahrende Person kann jetzt buchen.' : 'Anfrage abgelehnt.');
    });
  }

  checkout() {
    const item = this.booking();
    if (!item || !this.consent) return;
    void this.run(async () => {
      const mandate = await this.paymentsApi.createSepaMandate();
      const updated = await this.bookingsApi.checkout(item.id, mandate.id);
      this.booking.set(updated);
      await this.fetchMine();
      this.notice.set('Buchung bestätigt. Die SEPA-Testzahlung wurde simuliert.');
    });
  }

  askCancel(item: Booking) {
    this.openDialog();
    this.confirmAction = {
      title: 'Buchung stornieren?',
      body: item.payment ? 'Simulierte Erstattung: ' + formatMoney(item.cancellationQuoteCents) + '.' : 'Die Anfrage wird zurückgezogen.',
      do: async () => {
        this.booking.set(await this.bookingsApi.cancel(item.id));
        await this.fetchMine();
        this.notice.set('Die Buchung wurde storniert.');
      },
    };
  }

  cancelRide(ride: Ride) {
    this.openDialog();
    this.confirmAction = {
      title: 'Fahrt absagen?',
      body: 'Alle Anfragen werden geschlossen. Gebuchte Plätze werden vollständig erstattet.',
      do: async () => {
        await this.ridesApi.cancel(ride.id);
        await this.fetchMine();
        this.notice.set('Die Fahrt wurde abgesagt.');
      },
    };
  }

  confirm() {
    const action = this.confirmAction;
    this.closeConfirmation();
    if (action) void this.run(action.do);
  }

  sendMessage() {
    const item = this.booking();
    if (!item || !this.chatText.trim()) return;
    const body = this.chatText.trim();
    void this.run(async () => {
      const message = await this.bookingsApi.sendMessage(item.id, body);
      if (this.booking()?.id === item.id) this.messages.update(messages => [...messages.filter(entry => entry.id !== message.id), message]);
      this.chatText = '';
    });
  }

  authenticate() {
    void this.run(async () => {
      this.finishAuth(await this.accountApi.authenticate(this.register, this.credentials));
    });
  }

  setRegister(register: boolean) {
    this.register = register;
    this.activeError.set('');
  }

  demoLogin(account: string) {
    void this.run(async () => this.finishAuth(await this.accountApi.demoLogin(account)));
  }

  logout() {
    void this.run(async () => {
      await this.accountApi.logout();
      this.setUser(null);
      this.bookings.set([]);
      this.ownedRides.set([]);
      this.go('search');
    });
  }

  saveProfile() {
    void this.run(async () => {
      this.setUser(await this.accountApi.saveProfile(this.profile));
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
      this.openDialog();
      return;
    }
    await this.installPrompt.prompt();
    await this.installPrompt.userChoice;
    this.installPrompt = undefined;
  }

  private finishAuth(user: Profile) {
    this.setUser(user);
    this.credentials.password = '';
    this.closeAuthDialog();
    if (this.authReturn !== 'search') {
      const page = this.authReturn;
      this.authReturn = 'search';
      this.page.set(page);
      void this.router.navigateByUrl(`/${page}`);
      if (page === 'trips') void this.fetchMine().catch(error => this.activeError.set(this.errorMessage(error)));
    }
  }

  private setUser(user: Profile | null) {
    this.user.set(user);
    this.profile = freshProfileDraft(user);
  }

  private openDialog() {
    const active = document.activeElement;
    this.modalTriggers.push(active instanceof HTMLElement ? active : null);
    this.scheduleDialogFocus();
  }

  private closeDialog(update: () => void) {
    update();
    const trigger = this.modalTriggers.pop() ?? null;
    window.cancelAnimationFrame(this.modalFocusFrame);
    this.modalFocusFrame = window.requestAnimationFrame(() => {
      this.syncModalInert();
      const dialog = this.activeDialog();
      if (trigger?.isConnected && (!dialog || dialog.contains(trigger))) {
        trigger.focus({ preventScroll: true });
      } else if (dialog) {
        this.initialDialogFocus(dialog)?.focus({ preventScroll: true });
      }
    });
  }

  private scheduleDialogFocus() {
    window.cancelAnimationFrame(this.modalFocusFrame);
    this.modalFocusFrame = window.requestAnimationFrame(() => {
      this.syncModalInert();
      const dialog = this.activeDialog();
      if (dialog) this.initialDialogFocus(dialog)?.focus({ preventScroll: true });
    });
  }

  private syncModalInert() {
    const host = document.querySelector<HTMLElement>('mitspur-app');
    if (!host) return;
    const overlays = host.querySelectorAll<HTMLElement>('.overlay');
    const topOverlay = overlays.item(overlays.length - 1);
    let modalHost: HTMLElement | null = topOverlay || null;
    while (modalHost && modalHost.parentElement !== host) modalHost = modalHost.parentElement;
    Array.from(host.children).forEach(child => {
      if (child instanceof HTMLElement) child.toggleAttribute('inert', Boolean(topOverlay && child !== modalHost));
    });
  }

  private activeDialog(): HTMLElement | null {
    const overlays = document.querySelectorAll<HTMLElement>('.overlay');
    return overlays.item(overlays.length - 1)?.querySelector<HTMLElement>('[role="dialog"]') ?? null;
  }

  private initialDialogFocus(dialog: HTMLElement): HTMLElement | null {
    return dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')
      ?? this.dialogFocusables(dialog)[0]
      ?? dialog;
  }

  private dialogFocusables(dialog: HTMLElement): HTMLElement[] {
    return Array.from(dialog.querySelectorAll<HTMLElement>(
      'a[href],button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,[tabindex]:not([tabindex="-1"])',
    )).filter(element => element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true');
  }

  private closeTopDialog() {
    const overlays = document.querySelectorAll<HTMLElement>('.overlay');
    const top = overlays.item(overlays.length - 1);
    if (!top) return;
    if (top.classList.contains('auth-overlay')) this.closeAuthDialog();
    else if (top.querySelector('.ride-dialog')) this.closeRideDialog();
    else if (this.confirmAction) this.closeConfirmation();
    else if (this.installHelp()) this.closeInstallHelp();
  }

  private async fetchRides(criteria: SearchCriteria = this.searchFields) {
    const normalized = {
      origin: criteria.origin.trim(),
      destination: criteria.destination.trim(),
      date: criteria.date,
    };
    this.rideSearch.search(normalized);
    if (normalized.origin || normalized.destination || normalized.date) {
      this.recentSearches.update(items => [
        normalized,
        ...items.filter(item => item.origin.toLocaleLowerCase() !== normalized.origin.toLocaleLowerCase()
          || item.destination.toLocaleLowerCase() !== normalized.destination.toLocaleLowerCase()
          || item.date !== normalized.date),
      ].slice(0, 3));
    }
  }

  private async fetchMine() {
    const [rides, bookings] = await Promise.all([this.ridesApi.mine(), this.bookingsApi.list()]);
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
        this.bookingsApi.get(id), this.bookingsApi.messages(id),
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

  private applyRoute(url: string) {
    const path = url.split('?')[0].replace(/\/$/, '');
    const routes: Record<string, Page> = { '': 'search', '/offer': 'offer', '/trips': 'trips', '/profile': 'profile' };
    const page = routes[path];
    if (page) this.page.set(page);
  }

}
