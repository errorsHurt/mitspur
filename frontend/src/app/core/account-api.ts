import { Injectable, inject } from '@angular/core';
import { ApiClient } from './api-client';
import { Profile, ProfileDraft } from '../app.model';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly api = inject(ApiClient);
  session(): Promise<{ user: Profile | null; demo: boolean; today: string }> {
    return this.api.request<{ user: Profile | null; demo: boolean; today: string }>('/auth/session');
  }
  authenticate(register: boolean, credentials: unknown): Promise<Profile> {
    return this.api.request<Profile>(register ? '/auth/register' : '/auth/login', 'POST', credentials);
  }
  demoLogin(account: string): Promise<Profile> { return this.api.request<Profile>('/auth/demo', 'POST', { account }); }
  logout(): Promise<void> { return this.api.request<void>('/auth/logout', 'POST', {}); }
  saveProfile(profile: ProfileDraft): Promise<Profile> { return this.api.request<Profile>('/auth/profile', 'PATCH', profile); }
}
