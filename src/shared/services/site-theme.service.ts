import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, Injector, PLATFORM_ID, signal } from '@angular/core';
import { APP_API_URL } from '@shared/constants';
import { firstValueFrom, timeout } from 'rxjs';

const colorProperties = {
  brand: '--site-brand',
  ink: '--site-ink',
  muted: '--site-muted',
  paper: '--site-paper',
  line: '--site-line',
  deep: '--site-deep',
  action: '--site-action',
  actionHover: '--site-action-hover',
  onAction: '--site-on-action',
  tint: '--site-tint',
  tintHover: '--site-tint-hover',
  focus: '--site-focus',
} as const;

type PaletteRole = keyof typeof colorProperties;

export interface SiteTheme {
  id: string;
  label: string;
  brandName?: string;
  logoPath: string;
  iconPath?: string;
  wordmarkPath?: string;
  colors: Partial<Record<PaletteRole, string>>;
}

const defaultSiteTheme: SiteTheme = {
  id: 'estream',
  label: 'E-stream',
  logoPath: '/assets/images/e-stream-logotype.svg',
  colors: {},
};

const themeIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const logoPathPattern = /^\/(?:assets\/images|api\/public\/site-theme\/logos)\/[a-z0-9-]+\.svg$/;
const hexColor = /^#[0-9a-f]{6}$/i;

@Injectable({ providedIn: 'root' })
export class SiteThemeService {
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly activeTheme = signal<SiteTheme | null>(null);
  private startup?: Promise<void>;
  readonly saving = signal(false);

  readonly brandReady = computed(() => this.activeTheme() !== null && !this.saving());
  readonly theme = computed(() => this.activeTheme() ?? defaultSiteTheme);
  readonly brandName = computed(() => this.theme().brandName ?? defaultSiteTheme.label);
  readonly logoPath = computed(() => this.theme().logoPath);
  readonly iconPath = computed(() => this.theme().iconPath ?? this.logoPath());

  initialize(): Promise<void> {
    return this.startup ??= this.browser ? this.loadInitialTheme() : Promise.resolve();
  }

  private async loadInitialTheme(): Promise<void> {
    try {
      const http = new HttpClient(this.injector.get(HttpBackend));
      const { theme } = await firstValueFrom(http.get<{ theme: SiteTheme }>(
        `${APP_API_URL}/api/public/site-theme`
      ).pipe(timeout(2000)));
      if (!this.activeTheme()) this.apply(theme);
    } catch {
      // The built-in theme also serves offline visits.
    } finally {
      if (!this.activeTheme()) this.apply(defaultSiteTheme);
    }
  }

  apply(theme: SiteTheme): void {
    if (!this.browser || !themeIdPattern.test(theme?.id ?? '') || !logoPathPattern.test(theme.logoPath)) return;

    const root = this.document.documentElement;
    root.dataset['siteTheme'] = theme.id;
    for (const [role, property] of Object.entries(colorProperties)) {
      const value = theme.colors?.[role as PaletteRole];
      if (value && hexColor.test(value)) root.style.setProperty(property, value);
      else root.style.removeProperty(property);
    }
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content', root.style.getPropertyValue('--site-brand') || '#003366'
    );

    const { iconPath, wordmarkPath } = theme;
    const activeTheme: SiteTheme = {
      ...theme,
      iconPath: iconPath && logoPathPattern.test(iconPath) ? iconPath : undefined,
      wordmarkPath: wordmarkPath && logoPathPattern.test(wordmarkPath) ? wordmarkPath : undefined,
    };
    this.applyFavicon(activeTheme);
    this.activeTheme.set(activeTheme);
  }

  private applyFavicon(theme: SiteTheme): void {
    const useThemedIcon = theme.id !== defaultSiteTheme.id;
    const head = this.document.head;
    for (const icon of Array.from(head.querySelectorAll<HTMLLinkElement>('[data-default-favicon]'))) {
      icon.rel = useThemedIcon ? '' : 'icon';
    }

    const themedIcon = head.querySelector<HTMLLinkElement>('#site-theme-favicon');
    if (!useThemedIcon) {
      themedIcon?.remove();
      return;
    }

    const icon = themedIcon ?? this.document.createElement('link');
    icon.id = 'site-theme-favicon';
    icon.rel = 'icon';
    icon.type = 'image/svg+xml';
    icon.href = theme.iconPath ?? theme.logoPath;
    icon.setAttribute('sizes', 'any');
    if (!themedIcon) head.append(icon);
  }
}
