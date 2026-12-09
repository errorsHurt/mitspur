import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);

  async request<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
    try {
      const data = await firstValueFrom(this.http.request<T>(method, '/api' + path, {
        ...(body === undefined ? {} : { body }), credentials: 'same-origin',
      }));
      return data === null ? undefined as T : data;
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const serverMessage = typeof error.error?.error === 'string' ? error.error.error : null;
        throw new Error(serverMessage ?? (error.status === 401 ? 'Melde dich zuerst an.' : 'Die Aktion ist fehlgeschlagen.'));
      }
      throw error;
    }
  }
}
