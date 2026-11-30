import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LangTextI } from '@shared/interfaces';
import { LangService } from '@shared/services';
import { PROFILE_NAVIGATION } from '../../profile/profile-navigation';
import { SETTINGS_TEXT } from '../settings.text';

@Component({
  selector: 'org-settings-heading',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a [routerLink]="overview">
      <svg viewBox="0 0 24 24" aria-hidden="true"><use href="assets/icons/profile.svg#next" /></svg>
      {{ back() }}
    </a>
    <h1>{{ language.resolveText(title) }}</h1>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 2.75rem;
      gap: .5rem;
      margin-bottom: .35rem;
      color: #34566f;
      font-size: .9rem;
      font-weight: 650;
    }
    a:hover { text-decoration: underline; text-underline-offset: .2em; }
    svg {
      flex: 0 0 auto;
      width: 1.1rem;
      height: 1.1rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
      transform: rotate(180deg);
    }
    h1 {
      font-size: clamp(1.8rem, 4vw, 2.65rem);
      font-weight: 750;
      letter-spacing: -.05em;
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    a:focus-visible { outline: 2px solid #3265a2; outline-offset: 3px; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsHeadingComponent {
  @Input({ required: true }) title!: LangTextI;

  readonly language = inject(LangService);
  readonly overview = PROFILE_NAVIGATION.settings.route;
  readonly back = this.language.textByLanguage(SETTINGS_TEXT.back);
}
