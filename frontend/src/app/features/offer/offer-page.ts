import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FEATURES } from '../../data';
import { FeatureOption, OfferDraft } from '../../app.model';
import { formatMoney } from '../../data';

@Component({ selector: 'mitspur-offer-page', imports: [CommonModule, FormsModule], templateUrl: './offer-page.html' })
export class OfferPage {
  readonly offer = input.required<OfferDraft>();
  readonly today = input.required<string>();
  readonly busy = input(false);
  readonly featureOptions: FeatureOption[] = FEATURES;
  readonly offerChange = output<OfferDraft>();
  readonly publishRequested = output<void>();
  readonly money = formatMoney;

  updateField(field: keyof OfferDraft, value: string | number | null) {
    this.offerChange.emit({ ...this.offer(), [field]: value } as OfferDraft);
  }
  chooseFeature(id: string) {
    const current = this.offer();
    const features = current.features.includes(id) ? current.features.filter(item => item !== id) : [...current.features, id];
    this.offerChange.emit({ ...current, features, ...(id === 'two_seater' && features.includes(id) ? { seats: 1 } : {}) });
  }
  estimate() {
    const { distanceKm, consumption, fuelPrice, seats } = this.offer();
    return distanceKm && consumption && fuelPrice && seats > 0
      ? Math.floor(distanceKm * consumption * fuelPrice / (seats + 1) + 1e-8) : 0;
  }
}
