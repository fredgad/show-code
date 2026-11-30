import {
  afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef,
  EventEmitter, inject, Input, NgZone, Output, signal, ViewChild,
} from '@angular/core';
import { LangService } from '@shared/services';
import { billingLocales } from '../../profile/billing/billing.text';
import { adminActivityText } from './admin-activity.text';

type DailyChartData = {
  from: string | null;
  to: string;
  points: readonly { day: string; values: readonly number[] }[];
  series: readonly { label: string; before?: number }[];
  cumulative?: boolean;
};

const dayMs = 86_400_000;
const colors = ['#2c61b6', '#087760', '#a86016'];
const minHoverBarWidth = 2;
type RangeEdge = 'from' | 'to';
type BarRegion = { left: number; top: number; width: number; bottom: number; value: number };

@Component({
  selector: 'org-admin-daily-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-daily-chart.component.html',
  styleUrl: './admin-daily-chart.component.scss',
})
export class AdminDailyChartComponent {
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  @ViewChild('canvas', { static: true }) private canvas!: ElementRef<HTMLCanvasElement>;
  private readonly size = signal({ width: 0, height: 0 });
  private readonly offset = signal<number | null>(null);
  readonly rangeStart = signal(0);
  private readonly rangeEndDraft = signal<number | null>(null);
  private drag: { pointerId: number; edge: RangeEdge | null } | null = null;
  private barRegions: BarRegion[] = [];
  readonly hoveredBar = signal<BarRegion | null>(null);
  private readonly chart = signal<DailyChartData>({ from: null, to: '', points: [], series: [] });
  private readonly locale = computed(() => billingLocales[this.language.getLang$i()]);
  private readonly dateFormat = computed(() => new Intl.DateTimeFormat(this.locale(), {
    dateStyle: 'medium', timeZone: 'UTC',
  }));
  private readonly axisDateFormat = computed(() => new Intl.DateTimeFormat(this.locale(), {
    day: 'numeric', month: 'short', ...(this.span() > 330 && { year: '2-digit' }), timeZone: 'UTC',
  }));
  private readonly numberFormat = computed(() => new Intl.NumberFormat(this.locale()));

  @Input({ required: true }) set data(value: DailyChartData) {
    this.resetBarHover();
    this.chart.set(value);
  }
  @Output() readonly daySelected = new EventEmitter<string>();
  @Output() readonly rangeSelected = new EventEmitter<{ from: string; to: string }>();
  readonly series = computed(() => this.chart().series);
  private readonly cumulative = computed(() => this.chart().cumulative === true);
  readonly colors = colors;

  private readonly start = computed(() => Date.parse(this.chart().from ?? this.chart().points[0]?.day ?? ''));
  private readonly before = computed(() => this.series().map(item => this.cumulative() ? item.before ?? 0 : 0));
  readonly span = computed(() => Math.round((Date.parse(this.chart().to) - this.start()) / dayMs));
  readonly hasDates = computed(() => Number.isFinite(this.span()) && this.span() >= 0);
  readonly rangeEnd = computed(() => this.rangeEndDraft() ?? this.span());
  readonly hasRangeSelection = computed(() => this.rangeStart() > 0 || this.rangeEnd() < this.span());

  private readonly plot = computed(() => {
    let running = this.before();
    return this.chart().points.map(point => {
      const index = Math.round((Date.parse(point.day) - this.start()) / dayMs);
      if (this.cumulative()) running = running.map((amount, column) => amount + point.values[column]);
      return { index, values: this.cumulative() ? running : point.values };
    });
  });
  readonly selected = computed(() => Math.max(0, Math.min(
    this.span(), this.offset() ?? this.plot().at(-1)?.index ?? 0,
  )));
  readonly dateLabel = computed(() => this.hasDates() ? this.dateFormat().format(this.dateAt(this.selected())) : '');
  readonly values = computed(() => {
    const selected = this.selected();
    let values: readonly number[] = this.before();
    for (const point of this.plot()) {
      if (point.index > selected) break;
      if (this.cumulative() || point.index === selected) values = point.values;
    }
    return values;
  });

  constructor() {
    afterNextRender(() => {
      const canvas = this.canvas.nativeElement;
      const observer = new ResizeObserver(([entry]) => {
        this.zone.run(() => {
          this.resetBarHover();
          this.size.set({ width: entry.contentRect.width, height: entry.contentRect.height });
        });
      });
      observer.observe(canvas);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      const { width, height } = this.size();
      if (width && height && this.hasDates()) this.draw(width, height);
    });
  }

  text(key: keyof typeof adminActivityText): string { return this.language.resolveText(adminActivityText[key]); }
  number(value: number): string { return this.numberFormat().format(value); }

  dateKey(index: number): string { return new Date(this.dateAt(index)).toISOString().slice(0, 10); }
  formatDay(index: number): string { return this.dateFormat().format(this.dateAt(index)); }

  setRangeFromInput(event: Event, edge: RangeEdge): void {
    const input = event.target as HTMLInputElement;
    input.valueAsNumber = this.moveRangeEdge(edge, input.valueAsNumber);
  }

  startRangeDrag(event: PointerEvent, rail: HTMLElement, fromInput: HTMLInputElement, toInput: HTMLInputElement): void {
    if (!event.isPrimary || event.button !== 0) return;
    const index = this.rangeIndex(event, rail);
    const from = this.rangeStart();
    const to = this.rangeEnd();
    const edge = from === to && index === from ? null : index <= (from + to) / 2 ? 'from' : 'to';
    this.drag = { pointerId: event.pointerId, edge };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
    if (edge) {
      this.moveRangeEdge(edge, index);
      (edge === 'from' ? fromInput : toInput).focus({ preventScroll: true });
    }
  }

  dragRange(event: PointerEvent, rail: HTMLElement, fromInput: HTMLInputElement, toInput: HTMLInputElement): void {
    if (this.drag?.pointerId !== event.pointerId) return;
    const index = this.rangeIndex(event, rail);
    if (!this.drag.edge && index !== this.rangeStart()) {
      this.drag.edge = index < this.rangeStart() ? 'from' : 'to';
      (this.drag.edge === 'from' ? fromInput : toInput).focus({ preventScroll: true });
    }
    if (this.drag.edge) this.moveRangeEdge(this.drag.edge, index);
  }

  stopRangeDrag(event: PointerEvent): void {
    if (this.drag?.pointerId === event.pointerId) this.drag = null;
  }

  applyRange(): void {
    if (!this.hasRangeSelection()) return;
    this.rangeSelected.emit({ from: this.dateKey(this.rangeStart()), to: this.dateKey(this.rangeEnd()) });
  }

  showBarValue(event: PointerEvent): void {
    if (event.pointerType === 'touch' || !this.barRegions.length) {
      this.hoveredBar.set(null);
      return;
    }
    const bounds = this.canvas.nativeElement.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const bar = this.barRegions.find(bar =>
      x >= bar.left && x < bar.left + bar.width && y >= bar.top && y < bar.bottom,
    );
    this.hoveredBar.set(bar ?? null);
  }

  private resetBarHover(): void {
    this.barRegions = [];
    this.hoveredBar.set(null);
  }

  selectByPointer(event: MouseEvent): void {
    const bounds = this.canvas.nativeElement.getBoundingClientRect();
    const { left, right } = this.horizontalBounds(bounds.width);
    const ratio = (event.clientX - bounds.left - left) / (right - left);
    this.selectDay(Math.floor(ratio * (this.span() + 1)));
  }

  selectByKey(event: KeyboardEvent): void {
    let index = this.selected();
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown': index--; break;
      case 'ArrowRight':
      case 'ArrowUp': index++; break;
      case 'Home': index = 0; break;
      case 'End': index = this.span(); break;
      default: return;
    }
    event.preventDefault();
    this.selectDay(index);
  }

  private selectDay(index: number): void {
    const day = this.clampIndex(index);
    if (this.selected() === day) return;
    this.offset.set(day);
    this.daySelected.emit(this.dateKey(day));
  }

  private moveRangeEdge(edge: RangeEdge, index: number): number {
    const day = this.clampIndex(index);
    if (edge === 'from') {
      const from = Math.min(day, this.rangeEnd());
      this.rangeStart.set(from);
      return from;
    }
    const to = Math.max(day, this.rangeStart());
    this.rangeEndDraft.set(to);
    return to;
  }

  private rangeIndex(event: PointerEvent, rail: HTMLElement): number {
    const { left, width } = rail.getBoundingClientRect();
    return this.clampIndex(Math.round((event.clientX - left) / width * this.span()));
  }

  private clampIndex(index: number): number { return Math.max(0, Math.min(this.span(), index)); }
  private dateAt(index: number): number { return this.start() + dayMs * index; }
  private horizontalBounds(width: number) { return { left: Math.min(45, width / 5), right: width - 14 }; }

  private draw(width: number, height: number): void {
    this.barRegions = [];
    const canvas = this.canvas.nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.scale(ratio, ratio);

    const { left, right } = this.horizontalBounds(width);
    const top = 14;
    const bottom = height - 28;
    const span = this.span();
    const points = this.plot();
    const cumulative = this.cumulative();
    const baseline = this.before();
    const peak = points.reduce((max, point) => Math.max(max, ...point.values), Math.max(1, ...baseline));
    const magnitude = 10 ** Math.floor(Math.log10(peak / 4));
    const step = Math.max(1, Math.ceil(peak / 4 / magnitude) * magnitude);
    const maximum = step * Math.ceil(peak / step);
    const dayWidth = (right - left) / (span + 1);
    const x = (index: number) => left + (index + .5) * dayWidth;
    const y = (value: number) => bottom - (value / maximum) * (bottom - top);

    if (this.hasRangeSelection()) {
      const first = left + this.rangeStart() * dayWidth;
      const last = left + (this.rangeEnd() + 1) * dayWidth;
      context.fillStyle = '#eaf1fc';
      context.fillRect(first, top, last - first, bottom - top);
    }

    context.font = '12px system-ui, sans-serif';
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    for (let tick = 0; tick <= maximum; tick += step) {
      context.strokeStyle = '#e2e9f3';
      context.beginPath();
      context.moveTo(left, y(tick));
      context.lineTo(right, y(tick));
      context.stroke();
      context.fillStyle = '#526783';
      context.fillText(this.number(tick), left - 7, y(tick), left - 8);
    }
    const intervals = Math.min(span, width > 600 ? 4 : width > 300 ? 2 : 1);
    for (let tick = 0; tick <= intervals; tick++) {
      const index = intervals ? Math.round(tick / intervals * span) : 0;
      context.textAlign = !intervals ? 'center' : tick === 0 ? 'left' : tick === intervals ? 'right' : 'center';
      context.fillText(this.axisDateFormat().format(this.dateAt(index)), x(index), height - 10);
    }

    const selectedX = x(this.selected());
    context.strokeStyle = '#a5b6cf';
    context.setLineDash([4, 3]);
    context.beginPath();
    context.moveTo(selectedX, top);
    context.lineTo(selectedX, bottom);
    context.stroke();
    context.setLineDash([]);

    const columnCount = this.series().length;
    const barWidth = Math.min(22, dayWidth * .85 / columnCount);
    const paintedBarWidth = barWidth * .87;
    this.series().forEach((_, column) => {
      const color = colors[column % colors.length];
      context.fillStyle = color;
      if (!cumulative) {
        const shift = (column - columnCount / 2) * barWidth;
        for (const point of points) {
          const value = point.values[column];
          if (value === 0) continue;
          const barLeft = x(point.index) + shift;
          const barTop = y(value);
          context.fillRect(barLeft, barTop, paintedBarWidth, bottom - barTop);
          if (paintedBarWidth >= minHoverBarWidth && value > 0) {
            this.barRegions.push({ left: barLeft, top: barTop, width: paintedBarWidth, bottom, value });
          }
        }
        return;
      }

      context.strokeStyle = color;
      context.lineWidth = 2;
      context.lineJoin = 'round';
      context.beginPath();
      let previousValue = baseline[column];
      context.moveTo(x(0), y(previousValue));
      for (const point of points) {
        context.lineTo(x(point.index), y(previousValue));
        previousValue = point.values[column];
        context.lineTo(x(point.index), y(previousValue));
      }
      context.lineTo(x(span), y(previousValue));
      context.stroke();
      context.beginPath();
      context.arc(selectedX, y(this.values()[column]), 3.5, 0, 2 * Math.PI);
      context.fill();
    });
  }
}
