import { ChangeDetectionStrategy, Component, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { LangService } from '@shared/services';
import { adminText } from '../admin.text';
import { mobileAnalyticsText } from '../admin-mobile-analytics.text';
import { siteAnalyticsText } from '../admin-site-analytics.text';
import { adminActivityText } from './admin-activity.text';

const labels = { ...adminText, ...siteAnalyticsText, ...mobileAnalyticsText, ...adminActivityText };
export type AdminAnalyticsPeriod = { days: 'all' | '7' | '30' } | { from: string; to: string };

@Component({
  selector: 'org-admin-analytics-period',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="applyDates($event)">
      <label>{{ text('reportPeriod') }}
        <select name="period" [value]="preset()" [disabled]="busy" (change)="selectPreset($event)">
          <option value="all">{{ text('allTime') }}</option>
          <option value="7">{{ text('lastWeek') }}</option>
          <option value="30">{{ text('lastMonth') }}</option>
          <option value="custom">{{ text('customDates') }}</option>
        </select>
      </label>
      @if (preset() === 'custom') {
        <label>{{ text('dateFrom') }} <input type="date" name="from" required [value]="from()" [max]="to()" [disabled]="busy" (input)="from.set(dateValue($event))" /></label>
        <label>{{ text('dateTo') }} <input type="date" name="to" required [value]="to()" [min]="from()" [max]="today" [disabled]="busy" (input)="to.set(dateValue($event))" /></label>
        <button type="submit" [disabled]="busy">{{ text('apply') }}</button>
      }
      <small>UTC</small>
    </form>
  `,
  styles: [`
    form { align-items: end; display: flex; flex-wrap: wrap; gap: 10px 14px; }
    label { color: #435677; display: grid; flex: 0 1 auto; font-size: .875rem; font-weight: 600; gap: 5px; min-width: 0; }
    select, input, button { background: white; border: 1px solid #abbbd0; border-radius: 7px; color: #24477e; font: inherit; max-width: 100%; min-height: 40px; padding: 6px 10px; }
    button { cursor: pointer; }
    :disabled { cursor: default; opacity: .6; }
    small { align-self: end; color: #526783; padding: 11px 0; }
    :focus-visible { outline: 2px solid #3262b0; outline-offset: 2px; }
  `],
})
export class AdminAnalyticsPeriodComponent {
  private readonly language = inject(LangService);
  @Input() busy = false;
  @Output() readonly periodChange = new EventEmitter<AdminAnalyticsPeriod>();
  readonly preset = signal<'all' | '7' | '30' | 'custom'>('all');
  readonly today = new Date().toISOString().slice(0, 10);
  readonly from = signal(new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10));
  readonly to = signal(this.today);

  @Input({ required: true }) set period(value: AdminAnalyticsPeriod) {
    if ('days' in value) {
      this.preset.set(value.days);
      return;
    }
    this.preset.set('custom');
    this.from.set(value.from);
    this.to.set(value.to);
  }

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }
  dateValue(event: Event): string { return (event.target as HTMLInputElement).value; }

  selectPreset(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== 'all' && value !== '7' && value !== '30' && value !== 'custom') return;
    this.preset.set(value);
    if (value !== 'custom') this.periodChange.emit({ days: value });
  }

  applyDates(event: Event): void {
    event.preventDefault();
    if (this.busy || !this.from() || !this.to() || this.from() > this.to() || this.to() > this.today) return;
    this.periodChange.emit({ from: this.from(), to: this.to() });
  }
}
