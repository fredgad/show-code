import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LangService } from '@shared/services';
import { finalize, switchMap, type Observable } from 'rxjs';
import { AdminMobileAnalyticsApi, type MobileAnalyticsAccount, type MobileAnalyticsReport, type MobileAnalyticsSearchResult } from './admin-mobile-analytics-api.service';
import { mobileAnalyticsText } from './admin-mobile-analytics.text';
import { adminText } from './admin.text';
import { adminActivityText } from './analytics/admin-activity.text';
import { AdminAnalyticsPeriodComponent, type AdminAnalyticsPeriod } from './analytics/admin-analytics-period.component';
import { AdminDailyChartComponent } from './analytics/admin-daily-chart.component';

const labels = { ...adminText, ...mobileAnalyticsText, ...adminActivityText };

@Component({
  selector: 'org-admin-analytics',
  standalone: true,
  imports: [RouterLink, AdminAnalyticsPeriodComponent, AdminDailyChartComponent],
  templateUrl: './admin-mobile-analytics.component.html',
  styleUrls: ['./admin-site-analytics.component.scss', './admin-mobile-analytics.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAnalyticsComponent implements OnInit {
  private readonly api = inject(AdminMobileAnalyticsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  readonly tab = signal<'activity' | 'exclusions'>('activity');
  readonly period = signal<AdminAnalyticsPeriod>({ days: '7' });
  readonly report = signal<MobileAnalyticsReport | null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly matches = signal<MobileAnalyticsSearchResult[] | null>(null);
  readonly searchValue = signal('');
  readonly searching = signal(false);
  readonly searchFailed = signal(false);
  readonly excluded = computed(() => new Set(this.report()?.excludedAccounts.map(account => account.id)));
  readonly chartPoints = computed(() => (this.report()?.days ?? []).map(row => ({
    day: row.day, values: [row.opens, row.live, row.uploaded],
  })));
  readonly chartSeries = computed(() => [
    { label: this.text('appOpens') }, { label: this.text('recordingLive') }, { label: this.text('recordingUpload') },
  ]);
  readonly accountLinkParams = computed(() => {
    const period = this.period();
    return {
      from: 'app', q: this.searchValue() || null,
      ...('days' in period ? { days: period.days } : { activityFrom: period.from, activityTo: period.to }),
    };
  });

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const days = params.get('days');
    const from = params.get('from');
    const to = params.get('to');
    const query = params.get('q');
    if (from && to) this.period.set({ from, to });
    else if (days === '30' || days === 'all') this.period.set({ days });
    if (params.get('tab') === 'exclusions' || query) this.tab.set('exclusions');
    this.refresh();
    if (query) this.search(query);
  }

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }

  selectPeriod(period: AdminAnalyticsPeriod): void {
    if (this.busy()) return;
    this.period.set(period);
    this.report.set(null);
    this.refresh();
  }

  refresh(): void { this.load(() => this.api.report(this.period())); }

  search(query: string): void {
    const value = query.trim();
    if (!value || this.searching()) return;
    this.searchValue.set(value);
    this.searching.set(true);
    this.searchFailed.set(false);
    this.matches.set(null);
    this.api.searchAccounts(value).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.searching.set(false)),
    ).subscribe({ next: response => this.matches.set(response.items), error: () => this.searchFailed.set(true) });
  }

  setExcluded(account: MobileAnalyticsAccount, excluded: boolean): void {
    this.load(() => this.api.setExcluded(account.id, excluded).pipe(
      switchMap(() => this.api.report(this.period())),
    ));
  }

  private load(request: () => Observable<MobileAnalyticsReport>): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    request().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: report => this.report.set(report), error: () => this.failed.set(true),
    });
  }
}
