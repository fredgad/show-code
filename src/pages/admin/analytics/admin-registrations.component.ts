import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LangService } from '@shared/services';
import { finalize } from 'rxjs';
import { billingLocales } from '../../profile/billing/billing.text';
import { AdminApiService, type AdminRegistrations } from '../admin-api.service';
import { adminText } from '../admin.text';
import { adminActivityText } from './admin-activity.text';
import { AdminAnalyticsPeriodComponent, type AdminAnalyticsPeriod } from './admin-analytics-period.component';
import { AdminDailyChartComponent } from './admin-daily-chart.component';

const labels = { ...adminText, ...adminActivityText };

@Component({
  selector: 'org-admin-registrations',
  standalone: true,
  imports: [AdminAnalyticsPeriodComponent, AdminDailyChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-registrations.component.html',
  styleUrl: '../admin-site-analytics.component.scss',
  styles: [`
    .registrations-metrics { grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); }
    .chart-header { align-items: center; display: flex; flex-wrap: wrap; gap: 6px 14px; justify-content: space-between; margin-bottom: 14px; }
    .chart-header h2 { margin: 0; }
    .modes { display: flex; flex-wrap: wrap; gap: 5px; }
    .modes button { min-height: 34px; }
    .modes button[aria-pressed="true"] { background: #eaf1fc; border-color: #7291be; color: #203f75; font-weight: 650; }
  `],
})
export class AdminRegistrationsComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly numberFormat = computed(() => new Intl.NumberFormat(billingLocales[this.language.getLang$i()]));
  period: AdminAnalyticsPeriod = { days: 'all' };

  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly report = signal<AdminRegistrations | null>(null);
  readonly cumulative = signal(false);
  readonly chartPoints = computed(() => (this.report()?.days ?? []).map(row => ({ day: row.day, values: [row.count] })));
  readonly chartSeries = computed(() => [{ label: this.text('registrationAnalytics'), before: this.report()?.before ?? 0 }]);

  ngOnInit(): void { this.load(this.period); }

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }
  number(value: number): string { return this.numberFormat().format(value); }

  load(period: AdminAnalyticsPeriod): void {
    if (this.busy()) return;
    this.period = period;
    this.busy.set(true);
    this.failed.set(false);
    this.report.set(null);
    this.api.registrations(period).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)),
    ).subscribe({ next: report => this.report.set(report), error: () => this.failed.set(true) });
  }

  reload(): void { this.load(this.period); }
}
