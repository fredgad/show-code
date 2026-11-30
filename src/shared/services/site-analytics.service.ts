import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_API_URL } from '@shared/constants';
import { LocalStorageService } from './local-storage/local-storage.service';
import { SiteThemeService } from './site-theme.service';

const excludedBrowserKey = 'excludeSiteAnalytics';
const siteSections = ['hero', 'how', 'presentation', 'situations', 'verify', 'faq'] as const;
const siteActions = ['download', 'presentation', 'verify'] as const;
type SiteSection = typeof siteSections[number];
type SiteAction = typeof siteActions[number];
type SiteDevice = 'desktop' | 'phone' | 'tablet';

export type SiteAnalyticsPeriod = 7 | 30;
type VisitCount<T extends string = string> = { key: T; visits: number };

export interface SiteAnalyticsReport {
  visits: number;
  averageVisibleMs: number;
  days: VisitCount[];
  devices: VisitCount<SiteDevice>[];
  actions: VisitCount<SiteAction>[];
  sections: (VisitCount<SiteSection> & { lastVisits: number })[];
}

const deviceType = ({ userAgent, maxTouchPoints }: Navigator): SiteDevice => {
  if (/ipad|tablet/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1) ||
      (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) return 'tablet';
  return /mobi|iphone|ipod/i.test(userAgent) ? 'phone' : 'desktop';
};

@Injectable({ providedIn: 'root' })
export class SiteAnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(LocalStorageService);
  private readonly siteTheme = inject(SiteThemeService);

  report(days: SiteAnalyticsPeriod) {
    return this.http.get<SiteAnalyticsReport>(`${APP_API_URL}/api/admin/analytics/site`, { params: { days } });
  }

  isBrowserExcluded(): boolean {
    try {
      return this.storage.getItem(excludedBrowserKey) === '1';
    } catch {
      return false;
    }
  }

  setBrowserExcluded(excluded: boolean): boolean {
    try {
      this.storage.setItem(excludedBrowserKey, excluded ? '1' : '0');
      return this.isBrowserExcluded() === excluded;
    } catch {
      return false;
    }
  }

  trackLanding(root: HTMLElement): () => void {
    const browser = this.document.defaultView;
    if (!browser?.crypto?.randomUUID || this.isBrowserExcluded()) return () => undefined;

    const visitId = browser.crypto.randomUUID();
    const device = deviceType(browser.navigator);
    const themeId = this.siteTheme.theme().id;
    const sectionNodes = Array.from(root.querySelectorAll<HTMLElement>('[data-site-section]')).flatMap(node => {
      const key = siteSections.find(section => section === node.dataset['siteSection']);
      return key ? [{ key, node }] : [];
    });
    const sections = new Set<SiteSection>();
    const actions = new Set<SiteAction>();
    let sequence = 0;
    let visibleSince: number | null = null;
    let visibleMs = 0;
    let lastSentAt = 0;
    let lastSection: SiteSection | null = null;
    let currentSection: SiteSection | null = null;
    let sectionSince = 0;
    let excluded = false;

    const send = (now: number) => {
      excluded ||= this.isBrowserExcluded();
      if (excluded) return;
      const elapsed = visibleMs + (visibleSince === null ? 0 : now - visibleSince);
      let token: string | null = null;
      try { token = this.storage.getItem('token'); } catch { /* The public site can be opened without storage. */ }
      lastSentAt = now;
      void browser.fetch(`${APP_API_URL}/api/analytics/site/visit`, {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify({
          visitId, device, themeId, sequence: ++sequence, visibleMs: Math.min(86_400_000, Math.floor(elapsed)),
          sections: [...sections], actions: [...actions], lastSection,
        }),
      }).catch(() => undefined);
    };

    const sampleSection = (now: number) => {
      let current: SiteSection | null = null;
      let largest = 0;
      const viewport = browser.innerHeight;
      for (const { key, node } of sectionNodes) {
        const { top, bottom, height } = node.getBoundingClientRect();
        const visible = Math.min(viewport, bottom) - Math.max(0, top);
        if (visible > largest && visible >= 0.35 * Math.min(height, viewport)) {
          largest = visible;
          current = key;
        }
      }
      if (current !== currentSection) {
        currentSection = current;
        sectionSince = now;
      } else if (current && now - sectionSince >= 1500) {
        sections.add(current);
        lastSection = current;
      }
    };

    const pause = () => {
      if (visibleSince === null) return;
      const now = browser.performance.now();
      visibleMs += now - visibleSince;
      visibleSince = null;
      currentSection = null;
      send(now);
    };
    const updateVisibility = () => {
      if (this.document.visibilityState !== 'visible') {
        pause();
      } else if (visibleSince === null) {
        visibleSince = browser.performance.now();
        sampleSection(visibleSince);
        send(visibleSince);
      }
    };
    const click = (event: MouseEvent) => {
      if (visibleSince === null || !(event.target instanceof Element)) return;
      const element = event.target.closest<HTMLElement>('[data-site-action]');
      const action = siteActions.find(key => key === element?.dataset['siteAction']);
      if (!action || actions.has(action)) return;
      actions.add(action);
      send(browser.performance.now());
    };

    updateVisibility();
    const timer = browser.setInterval(() => {
      if (visibleSince === null || excluded) return;
      const now = browser.performance.now();
      sampleSection(now);
      if (now - lastSentAt >= 15_000) send(now);
    }, 1000);
    this.document.addEventListener('visibilitychange', updateVisibility);
    browser.addEventListener('pagehide', pause);
    browser.addEventListener('pageshow', updateVisibility);
    root.addEventListener('click', click, true);
    return () => {
      pause();
      browser.clearInterval(timer);
      this.document.removeEventListener('visibilitychange', updateVisibility);
      browser.removeEventListener('pagehide', pause);
      browser.removeEventListener('pageshow', updateVisibility);
      root.removeEventListener('click', click, true);
    };
  }
}
