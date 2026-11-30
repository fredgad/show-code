import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, Input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LangService } from '@shared/services';
import { finalize, type Subscription } from 'rxjs';
import { billingLocales } from '../../profile/billing/billing.text';
import { AdminMobileAnalyticsApi, type MobileAccountActivity, type MobileActivityEvent } from '../admin-mobile-analytics-api.service';
import { mobileAnalyticsText } from '../admin-mobile-analytics.text';
import { adminText } from '../admin.text';
import { adminActivityText } from './admin-activity.text';
import { AdminAnalyticsPeriodComponent, type AdminAnalyticsPeriod } from './admin-analytics-period.component';
import { AdminDailyChartComponent } from './admin-daily-chart.component';

const labels = { ...adminText, ...mobileAnalyticsText, ...adminActivityText };

@Component({
  selector: 'org-admin-account-activity',
  standalone: true,
  imports: [AdminAnalyticsPeriodComponent, AdminDailyChartComponent],
  templateUrl: './admin-account-activity.component.html',
  styleUrls: ['../admin-site-analytics.component.scss', './admin-account-activity.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccountActivityComponent implements OnInit {
  private readonly api = inject(AdminMobileAnalyticsApi);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly locale = computed(() => billingLocales[this.language.getLang$i()]);
  private readonly dayFormat = computed(() => new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium', timeZone: 'UTC' }));
  private readonly timeFormat = computed(() => new Intl.DateTimeFormat(this.locale(), { timeStyle: 'medium', timeZone: 'UTC' }));
  private readonly numberFormat = computed(() => new Intl.NumberFormat(this.locale()));
  period: AdminAnalyticsPeriod = { days: 'all' };
  private eventsRequest?: Subscription;

  @Input({ required: true }) accountId!: string;
  readonly report = signal<MobileAccountActivity | null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly events = signal<MobileActivityEvent[]>([]);
  readonly eventsBusy = signal(false);
  readonly eventsFailed = signal(false);
  readonly excluded = signal<boolean | null>(null);
  readonly exclusionBusy = signal(false);
  readonly exclusionFailed = signal(false);
  readonly day = signal<string | null>(null);
  readonly cursor = signal<string | null>(null);
  readonly chartPoints = computed(() => (this.report()?.days ?? []).map(row => ({
    day: row.day, values: [row.opens, row.live, row.uploaded],
  })));
  readonly chartSeries = computed(() => [
    { label: this.text('appOpens') }, { label: this.text('recordingLive') }, { label: this.text('recordingUpload') },
  ]);
  readonly totals = computed(() => (this.report()?.days ?? []).reduce((sum, row) => ({
    opens: sum.opens + row.opens, recordings: sum.recordings + row.live + row.uploaded,
  }), { opens: 0, recordings: 0 }));

  ngOnInit(): void { this.reload(); }

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }
  number(value: number): string { return this.numberFormat().format(value); }
  date(value: string): string { return this.dayFormat().format(new Date(value)); }
  time(value: string): string { return this.timeFormat().format(new Date(value)); }

  load(period: AdminAnalyticsPeriod): void {
    if (this.busy()) return;
    this.period = period;
    this.eventsRequest?.unsubscribe();
    this.report.set(null);
    this.day.set(null);
    this.failed.set(false);
    this.busy.set(true);
    this.api.activity(this.accountId, period).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)),
    ).subscribe({
      next: report => {
        this.report.set(report);
        const day = report.days.at(-1)?.day ?? (report.from ? report.to : null);
        if (day) this.selectDay(day);
      },
      error: () => this.failed.set(true),
    });
  }

  reload(): void {
    this.load(this.period);
    if (this.exclusionBusy()) return;
    this.exclusionBusy.set(true);
    this.exclusionFailed.set(false);
    this.api.report({ days: '7' }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.exclusionBusy.set(false)),
    ).subscribe({
      next: report => this.excluded.set(report.excludedAccounts.some(account => account.id === this.accountId)),
      error: () => this.exclusionFailed.set(true),
    });
  }

  toggleExcluded(): void {
    const excluded = this.excluded();
    if (excluded === null || this.exclusionBusy()) return;
    this.exclusionBusy.set(true);
    this.exclusionFailed.set(false);
    this.api.setExcluded(this.accountId, !excluded).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.exclusionBusy.set(false)),
    ).subscribe({
      next: () => this.excluded.set(!excluded),
      error: () => this.exclusionFailed.set(true),
    });
  }

  selectDay(day: string): void {
    if (day === this.day()) return;
    this.day.set(day);
    this.loadEvents(day);
  }

  moreEvents(): void {
    const day = this.day();
    const cursor = this.cursor();
    if (day && cursor && !this.eventsBusy()) this.loadEvents(day, cursor);
  }

  retryEvents(): void {
    const day = this.day();
    if (day) this.loadEvents(day, this.cursor() ?? undefined);
  }

  private loadEvents(day: string, before?: string): void {
    this.eventsRequest?.unsubscribe();
    if (!before) {
      this.cursor.set(null);
      this.events.set([]);
    }
    this.eventsBusy.set(true);
    this.eventsFailed.set(false);
    this.eventsRequest = this.api.events(this.accountId, day, before).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.eventsBusy.set(false)),
    ).subscribe({
      next: page => {
        this.events.update(items => before ? [...items, ...page.items] : page.items);
        this.cursor.set(page.nextCursor);
      },
      error: () => this.eventsFailed.set(true),
    });
  }
}
