import { Injectable, computed, resource, signal } from '@angular/core';
import { Ride, SearchCriteria } from '../app.model';
import { RidesApi } from './rides-api';

/** Reactive search state: changing criteria reloads results and exposes loading/error signals. */
@Injectable({ providedIn: 'root' })
export class RideSearchStore {
  private readonly criteria = signal<SearchCriteria | undefined>(undefined);
  readonly error = signal('');
  readonly result = resource({
    params: () => this.criteria(),
    loader: async ({ params }) => {
      try {
        this.error.set('');
        return await this.api.search(params);
      } catch (error) {
        this.error.set(error instanceof Error ? error.message : 'Die Suche ist fehlgeschlagen.');
        return [];
      }
    },
  });
  readonly rides = computed<Ride[]>(() => this.result.value() ?? []);
  readonly loading = this.result.isLoading;

  constructor(private readonly api: RidesApi) {}

  search(criteria: SearchCriteria) { this.criteria.set({ ...criteria }); }
  reload() { void this.result.reload(); }
}
