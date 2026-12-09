import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LUGGAGE_OPTIONS, counterparty, formatDate, formatMoney, formatStatus, formatTime } from '../../data';
import { Booking, Message, Profile, Ride } from '../../app.model';

@Component({ selector: 'mitspur-trips-page', imports: [CommonModule, FormsModule], templateUrl: './trips-page.html' })
export class TripsPage {
  readonly booking = input<Booking | null>(null);
  readonly bookings = input<Booking[]>([]);
  readonly ownedRides = input<Ride[]>([]);
  readonly messages = input<Message[]>([]);
  readonly user = input<Profile | null>(null);
  readonly today = input('');
  readonly busy = input(false);
  readonly consent = input(false);
  readonly chatText = input('');
  readonly consentChange = output<boolean>();
  readonly chatTextChange = output<string>();
  readonly backToTrips = output<void>();
  readonly bookingSelected = output<Booking>();
  readonly messageSent = output<void>();
  readonly responseRequested = output<'accept' | 'decline'>();
  readonly checkoutRequested = output<void>();
  readonly cancellationRequested = output<Booking>();
  readonly rideCancellationRequested = output<Ride>();
  readonly offerRequested = output<void>();
  readonly luggageOptions = LUGGAGE_OPTIONS;
  readonly dateLabel = formatDate;
  readonly timeLabel = formatTime;
  readonly money = formatMoney;
  readonly status = formatStatus;
  readonly counterparty = counterparty;
}
