import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { initials } from '../../data';
import { Profile, ProfileDraft } from '../../app.model';

@Component({ selector: 'mitspur-profile-page', imports: [CommonModule, FormsModule], templateUrl: './profile-page.html' })
export class ProfilePage {
  readonly user = input<Profile | null>(null);
  readonly profile = input.required<ProfileDraft>();
  readonly busy = input(false);
  readonly profileChange = output<ProfileDraft>();
  readonly saveRequested = output<void>();
  readonly logoutRequested = output<void>();
  readonly photoChanged = output<Event>();
  readonly initials = initials;

  updateField(field: keyof ProfileDraft, value: string) {
    this.profileChange.emit({ ...this.profile(), [field]: value });
  }
  removePhoto() { this.updateField('photo', ''); }
}
