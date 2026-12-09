import { Injectable, inject } from '@angular/core';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class PaymentsApi {
  private readonly api = inject(ApiClient);
  createSepaMandate(): Promise<{ id: string }> {
    return this.api.request<{ id: string }>('/payments/sepa/mandates', 'POST', { consent: true });
  }
}
