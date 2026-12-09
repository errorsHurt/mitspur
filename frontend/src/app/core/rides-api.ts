import { Injectable, inject } from '@angular/core';
import { ApiClient } from './api-client';
import { Ride, SearchCriteria } from '../app.model';

@Injectable({ providedIn: 'root' })
export class RidesApi {
  private readonly api = inject(ApiClient);
  search(criteria: SearchCriteria): Promise<Ride[]> {
    const query = new URLSearchParams({ origin: criteria.origin.trim(), destination: criteria.destination.trim(), date: criteria.date });
    return this.api.request<Ride[]>('/rides?' + query);
  }
  publish(draft: unknown): Promise<Ride> { return this.api.request<Ride>('/rides', 'POST', draft); }
  mine(): Promise<Ride[]> { return this.api.request<Ride[]>('/my/rides'); }
  cancel(id: string): Promise<void> { return this.api.request<void>(`/rides/${id}/cancel`, 'POST', {}); }
}
