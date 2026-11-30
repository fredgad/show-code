import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LangService } from '@shared/services';
import { finalize } from 'rxjs';
import { SiteAnalyticsService, type SiteAnalyticsPeriod, type SiteAnalyticsReport } from '../../shared/services/site-analytics.service';
import { billingLocales } from '../profile/billing/billing.text';
import { adminText } from './admin.text';
import { siteAnalyticsText } from './admin-site-analytics.text';

const messages = { ...adminText, ...siteAnalyticsText };

@Component({
  selector: 'org-admin-site-analytics',
  standalone: true,
  templateUrl: './admin-site-analytics.component.html',
  styleUrl: './admin-site-analytics.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSiteAnalyticsComponent implements OnInit {
  private readonly analytics = inject(SiteAnalyticsService);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly locale = computed(() => billingLocales[this.language.getLang$i()]);
  private readonly numberFormat = computed(() => new Intl.NumberFormat(this.locale()));
  private readonly percentFormat = computed(() => new Intl.NumberFormat(this.locale(), { style: 'percent', maximumFractionDigits: 1 }));
  private readonly dateFormat = computed(() => new Intl.DateTimeFormat(this.locale(), {
    day: 'numeric', month: 'short', timeZone: 'UTC',
  }));

  readonly period = signal<SiteAnalyticsPeriod>(7);
  readonly report = signal<SiteAnalyticsReport | null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly browserExcluded = signal(this.analytics.isBrowserExcluded());
  readonly preferenceFailed = signal(false);
  readonly peak = computed(() => Math.max(1, ...this.report()?.days.map(day => day.visits) ?? []));
  readonly downloadVisits = computed(() => this.report()?.actions.find(action => action.key === 'download')?.visits ?? 0);

  ngOnInit(): void { this.refresh(); }

  text(key: keyof typeof messages): string { return this.language.resolveText(messages[key]); }
  number(value: number): string { return this.numberFormat().format(value); }
  date(value: string): string { return this.dateFormat().format(new Date(value)); }
  share(count: number, total: number): string { return this.percentFormat().format(total ? count / total : 0); }

  duration(ms: number): string {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  changePeriod(event: Event): void {
    const days = (event.target as HTMLSelectElement).value === '30' ? 30 : 7;
    if (this.busy() || days === this.period()) return;
    this.period.set(days);
    this.report.set(null);
    this.refresh();
  }

  changeBrowserPreference(event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    this.preferenceFailed.set(!this.analytics.setBrowserExcluded(checkbox.checked));
    this.browserExcluded.set(this.analytics.isBrowserExcluded());
    checkbox.checked = this.browserExcluded();
  }

  refresh(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    this.analytics.report(this.period()).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)),
    ).subscribe({ next: report => this.report.set(report), error: () => this.failed.set(true) });
  }
}
