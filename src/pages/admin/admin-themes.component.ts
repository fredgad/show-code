import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LangService, SiteThemeService } from '@shared/services';
import { firstValueFrom } from 'rxjs';
import { AdminApiService, type AdminSiteThemes } from './admin-api.service';
import { adminText } from './admin.text';

@Component({
  selector: 'org-admin-themes',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './admin-themes.component.html',
  styleUrl: './admin-themes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminThemesComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly language = inject(LangService);
  private readonly siteTheme = inject(SiteThemeService);

  readonly settings = signal<AdminSiteThemes | null>(null);
  readonly selected = signal('');
  readonly loadFailed = signal(false);
  readonly saveState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  readonly canSave = computed(() => {
    const settings = this.settings();
    return !!settings && this.selected() !== settings.activeTheme.id && this.saveState() !== 'saving';
  });

  ngOnInit(): void {
    void this.load();
  }

  text(key: keyof typeof adminText): string {
    return this.language.resolveText(adminText[key]);
  }

  async load(): Promise<void> {
    this.loadFailed.set(false);
    try {
      const settings = await firstValueFrom(this.api.siteThemes());
      this.settings.set(settings);
      this.select(settings.activeTheme.id);
      this.siteTheme.apply(settings.activeTheme);
    } catch {
      this.loadFailed.set(true);
    }
  }

  select(id: string): void {
    this.selected.set(id);
    this.saveState.set('idle');
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    const settings = this.settings();
    if (!settings || !this.canSave()) return;
    this.saveState.set('saving');
    this.siteTheme.saving.set(true);
    try {
      const { theme } = await firstValueFrom(this.api.setSiteTheme(this.selected()));
      this.siteTheme.apply(theme);
      this.settings.set({ ...settings, activeTheme: theme });
      this.saveState.set('saved');
    } catch {
      this.saveState.set('error');
    } finally {
      this.siteTheme.saving.set(false);
    }
  }
}
