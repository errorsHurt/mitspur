import { Component, input, output } from '@angular/core';
import { initials } from '../data';
import { Page, Profile } from '../app.model';

@Component({ selector: 'mitspur-header', templateUrl: './app-header.html' })
export class AppHeader {
  readonly page = input.required<Page>();
  readonly user = input<Profile | null>(null);
  readonly navigate = output<Page>();
  readonly initials = initials;
}
