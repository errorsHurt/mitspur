import { CommonModule } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { LUGGAGE_OPTIONS, formatDate, formatFeature, formatMoney, formatTime } from '../../data';
import { Luggage, Ride } from '../../app.model';

@Component({ selector: 'mitspur-ride-details-dialog', imports: [CommonModule], templateUrl: './ride-details-dialog.html' })
export class RideDetailsDialog {
  readonly ride = input<Ride | null>(null);
  readonly userId = input<string | null>(null);
  readonly busy = input(false);
  readonly activeError = input('');
  readonly seats = input(1);
  readonly luggage = input<Luggage>({ carryOn: 0, largeCase: 0, backpack: 0 });
  readonly close = output<void>();
  readonly request = output<Ride>();
  readonly seatsChange = output<number>();
  readonly luggageChange = output<Luggage>();
  readonly luggageOptions = LUGGAGE_OPTIONS;
  readonly dateLabel = formatDate;
  readonly timeLabel = formatTime;
  readonly money = formatMoney;
  readonly feature = formatFeature;
  readonly seatOptions = computed(() => {
    const ride = this.ride();
    return ride ? Array.from({ length: Math.min(8, Math.max(1, ride.availableSeats)) }, (_, index) => index + 1) : [];
  });
  readonly luggageSummary = computed(() => {
    const luggage = this.luggage();
    const summary = this.luggageOptions.filter(item => luggage[item.key] > 0)
      .map(item => `${luggage[item.key]} ${item.label}`);
    return summary.length ? summary.join(', ') : 'Kein Gepäck ausgewählt';
  });
  adjustLuggage(item: keyof Luggage, change: number) {
    this.luggageChange.emit({ ...this.luggage(), [item]: Math.max(0, Math.min(20, this.luggage()[item] + change)) });
  }
}
