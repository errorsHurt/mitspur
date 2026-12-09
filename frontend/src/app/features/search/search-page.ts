import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { formatDate } from '../../data';
import { Ride, SearchCriteria } from '../../app.model';
import { RideCard } from '../../shared/ride-card';

@Component({ selector: 'mitspur-search-page', imports: [CommonModule, FormsModule, RideCard], templateUrl: './search-page.html' })
export class SearchPage {
  readonly rides = input.required<Ride[]>();
  readonly loading = input(false);
  readonly busy = input(false);
  readonly searched = input(false);
  readonly today = input.required<string>();
  readonly activeError = input('');
  readonly searchFields = input.required<SearchCriteria>();
  readonly recentSearches = input<SearchCriteria[]>([]);
  readonly searchFieldsChange = output<SearchCriteria>();
  readonly searchedChange = output<boolean>();
  readonly searchRequested = output<SearchCriteria>();
  readonly searchRetried = output<void>();
  readonly searchReset = output<void>();
  readonly rideSelected = output<Ride>();
  readonly offerRequested = output<void>();
  readonly dateLabel = formatDate;

  updateField(field: keyof SearchCriteria, value: string) {
    this.searchFieldsChange.emit({ ...this.searchFields(), [field]: value });
  }

  search(criteria: SearchCriteria = this.searchFields()) {
    this.searchedChange.emit(true);
    this.searchRequested.emit(criteria);
  }

  swapRoute() {
    const { origin, destination } = this.searchFields();
    const swapped = { ...this.searchFields(), origin: destination, destination: origin };
    this.searchFieldsChange.emit(swapped);
    this.search(swapped);
  }

  resetSearch() { this.searchReset.emit(); }
  retrySearch() { this.searchRetried.emit(); }
  broadenRoute() {
    const broadened = { ...this.searchFields(), origin: '', destination: '' };
    this.searchFieldsChange.emit(broadened);
    this.search(broadened);
  }
  searchWithoutDate() {
    const withoutDate = { ...this.searchFields(), date: '' };
    this.searchFieldsChange.emit(withoutDate);
    this.search(withoutDate);
  }
  repeatSearch(criteria: SearchCriteria) {
    this.searchFieldsChange.emit({ ...criteria });
    this.searchedChange.emit(true);
    this.searchRequested.emit(criteria);
  }
  hasRouteFilter() { return Boolean(this.searchFields().origin.trim() || this.searchFields().destination.trim()); }
  searchSummary() {
    const { origin, destination, date } = this.searchFields();
    const parts = [origin.trim() && `Ab ${origin.trim()}`, destination.trim() && `nach ${destination.trim()}`];
    if (date) parts.push(this.dateLabel(date));
    return parts.filter(Boolean).join(' · ');
  }
  recentSearchLabel(criteria: SearchCriteria) {
    const route = [criteria.origin || 'Alle Startorte', criteria.destination || 'Alle Ziele'].join(' → ');
    return criteria.date ? `${route} · ${this.dateLabel(criteria.date)}` : `${route} · alle Tage`;
  }
}
