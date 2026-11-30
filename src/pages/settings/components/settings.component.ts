import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LangService } from '@shared/services';
import { PROFILE_NAVIGATION } from '../../profile/profile-navigation';
import { SETTINGS_SECTIONS } from '../settings.text';

@Component({
  selector: 'org-settings',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsComponent {
  readonly language = inject(LangService);
  readonly title = this.language.textByLanguage(PROFILE_NAVIGATION.settings.label);
  readonly sections = Object.values(SETTINGS_SECTIONS);
}
