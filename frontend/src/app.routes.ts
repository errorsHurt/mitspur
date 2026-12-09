import { Routes } from '@angular/router';

/** The app shell renders the routed page from its page data while preserving shared dialogs and navigation. */
export const APP_ROUTES: Routes = [
  { path: '', pathMatch: 'full', data: { page: 'search' } },
  { path: 'offer', data: { page: 'offer' } },
  { path: 'trips', data: { page: 'trips' } },
  { path: 'profile', data: { page: 'profile' } },
  { path: '**', redirectTo: '' },
];
