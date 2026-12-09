import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

@Component({ selector: 'mitspur-install-help-dialog', imports: [CommonModule], templateUrl: './install-help-dialog.html' })
export class InstallHelpDialog {
  readonly open = input(false);
  readonly close = output<void>();
}
