import { Injectable, inject } from '@angular/core';
import { ApiClient } from './api-client';
import { Booking, Luggage, Message } from '../app.model';

@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly api = inject(ApiClient);
  list(): Promise<Booking[]> { return this.api.request<Booking[]>('/bookings'); }
  get(id: string): Promise<Booking> { return this.api.request<Booking>(`/bookings/${id}`); }
  requestRide(rideId: string, seats: number, luggage: Luggage): Promise<Booking> {
    return this.api.request<Booking>('/bookings', 'POST', { rideId, seats, luggage });
  }
  respond(id: string, action: 'accept' | 'decline'): Promise<Booking> {
    return this.api.request<Booking>(`/bookings/${id}/${action}`, 'POST', {});
  }
  checkout(id: string, mandateId: string): Promise<Booking> {
    return this.api.request<Booking>(`/bookings/${id}/checkout`, 'POST', { mandateId });
  }
  cancel(id: string): Promise<Booking> { return this.api.request<Booking>(`/bookings/${id}/cancel`, 'POST', {}); }
  messages(id: string): Promise<Message[]> { return this.api.request<Message[]>(`/bookings/${id}/chat`); }
  sendMessage(id: string, body: string): Promise<Message> {
    return this.api.request<Message>(`/bookings/${id}/chat`, 'POST', { body });
  }
}
