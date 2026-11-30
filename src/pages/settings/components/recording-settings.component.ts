import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { LangTextI, RecordingSettingsUpdate } from '@shared/interfaces';
import { AuthService, LangService } from '@shared/services';
import { AppStoreFacade } from '@store';
import { firstValueFrom } from 'rxjs';
import { PROFILE_TEXT } from '../../profile/profile.text';
import { RECORDING_SETTINGS_TEXT, SETTINGS_SECTIONS, SETTINGS_TEXT } from '../settings.text';
import { SettingsHeadingComponent } from './settings-heading.component';

type DurationKey = 'delay' | 'retention';
type Setting = DurationKey | 'protection';
type UnitName = 'minute' | 'hour' | 'day' | 'month';

interface Unit {
  name: UnitName;
  factor: number;
}

interface DurationField {
  key: DurationKey;
  saved: number;
  min: number;
  max: number | null;
  units: readonly Unit[];
}

interface DurationDraft {
  unit: Unit;
  amount: number | null;
}

const DELAY_UNITS = [
  { name: 'minute', factor: 1 },
  { name: 'hour', factor: 60 },
  { name: 'day', factor: 24 * 60 }
] as const;

const RETENTION_UNITS = [
  { name: 'hour', factor: 1 },
  { name: 'day', factor: 24 },
  { name: 'month', factor: 30 * 24 }
] as const;

@Component({
  selector: 'org-recording-settings',
  standalone: true,
  imports: [SettingsHeadingComponent],
  templateUrl: './recording-settings.component.html',
  styleUrls: ['./settings-section.scss', './recording-settings.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecordingSettingsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AppStoreFacade);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly user = toSignal(this.store.userData$);
  private readonly drafts = signal<Partial<Record<DurationKey, DurationDraft>>>({});

  readonly title = SETTINGS_SECTIONS.recording.title;
  readonly copy = RECORDING_SETTINGS_TEXT;
  readonly shared = SETTINGS_TEXT;
  readonly profile = PROFILE_TEXT;
  readonly loadStatus = toSignal(this.store.userLoadStatus$);
  readonly saving = signal<Setting | null>(null);
  readonly feedback = signal<{ setting: Setting; message: LangTextI | string; error: boolean } | null>(null);
  readonly dialogError = signal<LangTextI | string | null>(null);
  readonly protection = computed(() => this.user()?.deletionPasswordRequired ?? null);
  readonly durations = computed(() => {
    const user = this.user();
    const fields: DurationField[] = [];
    const delay = user?.videoDeletionDelayMinutes;
    const retention = user?.videoAutoDeleteHours;
    if (typeof delay === 'number' && Number.isFinite(delay)) {
      fields.push({ key: 'delay', saved: delay, units: DELAY_UNITS, min: 0, max: 30 * 24 * 60 });
    }
    if (typeof retention === 'number' && Number.isFinite(retention)) {
      fields.push({
        key: 'retention',
        saved: retention,
        units: RETENTION_UNITS,
        min: user?.limits?.minRetentionHours ?? 1,
        max: user?.limits?.maxRetentionHours ?? null
      });
    }
    return fields;
  });

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.store.getUserData(true);
  }

  text(label: LangTextI | string): string {
    return typeof label === 'string' ? label : this.language.resolveText(label);
  }

  draft(field: DurationField): DurationDraft {
    const edited = this.drafts()[field.key];
    if (edited) return edited;

    const unit = [...field.units].reverse().find(unit =>
      unit.name !== 'month' && this.unitAllowed(field, unit) && field.saved > 0 && Number.isInteger(field.saved / unit.factor)
    ) ?? field.units[0];
    return { unit, amount: field.saved / unit.factor };
  }

  minFor(field: DurationField, unit: Unit): number {
    return Math.ceil(field.min / unit.factor);
  }

  maxFor(field: DurationField, unit: Unit): number | null {
    return field.max === null ? null : Math.floor(field.max / unit.factor);
  }

  unitAllowed(field: DurationField, unit: Unit): boolean {
    const max = this.maxFor(field, unit);
    return max === null || max >= this.minFor(field, unit);
  }

  formatRange(field: DurationField, unit: Unit): string {
    const min = this.minFor(field, unit);
    const max = this.maxFor(field, unit);
    const number = new Intl.NumberFormat(this.text(this.shared.locale));
    if (max === null) return `${number.format(min)}+`;
    return min === max ? number.format(min) : `${number.format(min)}–${number.format(max)}`;
  }

  setAmount(field: DurationField, amount: number): void {
    this.edit(field.key, { unit: this.draft(field).unit, amount: Number.isFinite(amount) ? amount : null });
  }

  setUnit(field: DurationField, name: string): void {
    const current = this.draft(field);
    const unit = field.units.find(option => option.name === name);
    if (!unit || !this.unitAllowed(field, unit)) return;

    let amount = current.amount;
    if (amount !== null) {
      const converted = Math.round(amount * current.unit.factor / unit.factor);
      amount = Math.max(this.minFor(field, unit), Math.min(this.maxFor(field, unit) ?? Infinity, converted));
    }
    this.edit(field.key, { unit, amount });
  }

  canSave(field: DurationField): boolean {
    return this.saving() === null && this.changedValue(field) !== null;
  }

  formatDuration(value: number, units: readonly Unit[]): string {
    if (value === 0 && units === DELAY_UNITS) return this.text(this.copy.immediate);
    const unit = [...units].reverse().find(option => option.name !== 'month' && value > 0 && Number.isInteger(value / option.factor)) ?? units[0];
    return new Intl.NumberFormat(this.text(this.shared.locale), {
      style: 'unit', unit: unit.name, unitDisplay: 'long'
    }).format(value / unit.factor);
  }

  toggleProtection(dialog: HTMLDialogElement): void {
    if (this.saving()) return;
    if (this.protection()) {
      this.dialogError.set(null);
      dialog.showModal();
    } else {
      void this.save('protection', { deletionPasswordRequired: true });
    }
  }

  disableProtection(password: HTMLInputElement, dialog: HTMLDialogElement): void {
    if (!dialog.open || !password.value) return;
    void this.save('protection', { deletionPasswordRequired: false, password: password.value }, dialog);
  }

  submitDuration(field: DurationField, immediate: HTMLDialogElement): void {
    const value = this.changedValue(field);
    if (value === null || this.saving()) return;

    if (field.key === 'delay' && value === 0) {
      this.dialogError.set(null);
      immediate.showModal();
      return;
    }

    const update = field.key === 'delay' ? { videoDeletionDelayMinutes: value } : { videoAutoDeleteHours: value };
    void this.save(field.key, update);
  }

  confirmImmediate(dialog: HTMLDialogElement): void {
    if (dialog.open) void this.save('delay', { videoDeletionDelayMinutes: 0 }, dialog);
  }

  closeDialog(dialog: HTMLDialogElement): void {
    if (!this.saving()) dialog.close();
  }

  closeFromBackdrop(event: MouseEvent, dialog: HTMLDialogElement): void {
    if (event.target === dialog) this.closeDialog(dialog);
  }

  private edit(key: DurationKey, draft: DurationDraft): void {
    this.drafts.update(drafts => ({ ...drafts, [key]: draft }));
    if (this.feedback()?.setting === key) this.feedback.set(null);
  }

  private changedValue(field: DurationField): number | null {
    const { amount, unit } = this.draft(field);
    if (amount === null || !Number.isSafeInteger(amount)) return null;
    const value = amount * unit.factor;
    if (!Number.isSafeInteger(value) || value === field.saved || value < field.min || (field.max !== null && value > field.max)) return null;
    return value;
  }

  private async save(setting: Setting, update: RecordingSettingsUpdate, dialog?: HTMLDialogElement): Promise<void> {
    if (this.saving() || this.loadStatus() !== 'ready') return;
    this.saving.set(setting);
    this.feedback.set(null);
    this.dialogError.set(null);
    try {
      const settings = await firstValueFrom(this.auth.updateRecordingSettings(update).pipe(takeUntilDestroyed(this.destroyRef)));
      this.store.applyUserSettings(settings);
      if (setting !== 'protection') this.drafts.update(drafts => ({ ...drafts, [setting]: undefined }));
      this.feedback.set({ setting, message: this.shared.saved, error: false });
      dialog?.close();
    } catch (error) {
      const message = error instanceof HttpErrorResponse && error.status < 500 && typeof error.error?.error === 'string'
        ? error.error.error : this.shared.saveError;
      if (dialog) this.dialogError.set(message);
      else this.feedback.set({ setting, message, error: true });
    } finally {
      this.saving.set(null);
    }
  }
}
