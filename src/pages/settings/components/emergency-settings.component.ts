import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { LangTextI, SosLocationMode } from '@shared/interfaces';
import { AuthService, LangService } from '@shared/services';
import { AppStoreFacade } from '@store';
import { firstValueFrom } from 'rxjs';
import { PROFILE_TEXT } from '../../profile/profile.text';
import { ANDROID_LAUNCH_METHODS, EMERGENCY_SETTINGS_TEXT, SETTINGS_SECTIONS, SETTINGS_TEXT, SOS_LOCATION_OPTIONS } from '../settings.text';
import { SettingsHeadingComponent } from './settings-heading.component';

@Component({
  selector: 'org-emergency-settings',
  standalone: true,
  imports: [SettingsHeadingComponent],
  templateUrl: './emergency-settings.component.html',
  styleUrls: ['./settings-section.scss', './emergency-settings.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EmergencySettingsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AppStoreFacade);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly user = toSignal(this.store.userData$);

  readonly title = SETTINGS_SECTIONS.emergency.title;
  readonly copy = EMERGENCY_SETTINGS_TEXT;
  readonly shared = SETTINGS_TEXT;
  readonly profile = PROFILE_TEXT;
  readonly options = SOS_LOCATION_OPTIONS;
  readonly methods = ANDROID_LAUNCH_METHODS;
  readonly loadStatus = toSignal(this.store.userLoadStatus$);
  readonly savedMode = computed(() => this.user()?.preferences?.sosLocationMode ?? null);
  readonly draft = signal<SosLocationMode | null>(null);
  readonly selected = computed(() => this.draft() ?? this.savedMode());
  readonly saving = signal(false);
  readonly feedback = signal<'saved' | 'saveError' | null>(null);

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.store.getUserData(true);
  }

  text(label: LangTextI): string {
    return this.language.resolveText(label);
  }

  select(mode: SosLocationMode): void {
    this.draft.set(mode);
    this.feedback.set(null);
  }

  async save(): Promise<void> {
    const mode = this.selected();
    if (this.saving() || this.loadStatus() !== 'ready' || !mode || mode === this.savedMode()) return;

    this.saving.set(true);
    this.feedback.set(null);
    try {
      const saved = await firstValueFrom(this.auth.updateSosLocationMode(mode).pipe(takeUntilDestroyed(this.destroyRef)));
      this.store.applyUserSettings({ preferences: { sosLocationMode: saved } });
      this.draft.set(null);
      this.feedback.set('saved');
    } catch {
      this.feedback.set('saveError');
    } finally {
      this.saving.set(false);
    }
  }
}
