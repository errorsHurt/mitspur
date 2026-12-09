import { Component, input, output } from '@angular/core';
import { Page } from '../app.model';

@Component({ selector: 'mitspur-mobile-nav', templateUrl: './mobile-nav.html' })
export class MobileNav {
  readonly page = input.required<Page>();
  readonly navigate = output<Page>();
}
