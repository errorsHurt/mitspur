import { Component, input, output } from '@angular/core';
import { formatDate, formatFeature, formatMoney, formatTime, initials } from '../data';
import { Ride } from '../app.model';

@Component({ selector: 'mitspur-ride-card', templateUrl: './ride-card.html' })
export class RideCard {
  readonly ride = input.required<Ride>();
  readonly selected = output<Ride>();
  readonly dateLabel = formatDate;
  readonly timeLabel = formatTime;
  readonly money = formatMoney;
  readonly feature = formatFeature;
  readonly initials = initials;

  actionLabel(ride: Ride) {
    const departure = ride.departureTime ? `, Abfahrt ${formatTime(ride.departureTime)} Uhr` : '';
    const seats = `${ride.availableSeats} ${ride.availableSeats === 1 ? 'Platz frei' : 'Plätze frei'}`;
    return `Fahrt ansehen: ${ride.origin} nach ${ride.destination}, ${formatDate(ride.date)}${departure}, ${formatMoney(ride.seatCents)} pro Platz, ${seats}`;
  }
}
