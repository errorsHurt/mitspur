import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { ConfirmationAction } from '../app.model';

@Component({ selector: 'mitspur-confirmation-dialog', imports: [CommonModule], templateUrl: './confirmation-dialog.html' })
export class ConfirmationDialog {
  readonly action = input<ConfirmationAction | null>(null);
  readonly close = output<void>();
  readonly confirm = output<void>();
}
