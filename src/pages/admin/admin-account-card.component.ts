import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LangService } from '@shared/services';
import { Subject, catchError, combineLatest, distinctUntilChanged, finalize, map, of, startWith, switchMap } from 'rxjs';
import { BillingApiService, type BillingAccount } from '../profile/billing/billing-api.service';
import { BillingComponent } from '../profile/billing/billing.component';
import { AdminShellComponent } from './admin-shell.component';
import { adminText } from './admin.text';
import { AdminAccountActivityComponent } from './analytics/admin-account-activity.component';
import { adminActivityText } from './analytics/admin-activity.text';

const labels = { ...adminText, ...adminActivityText };

@Component({
  selector: 'org-admin-account-card',
  standalone: true,
  imports: [RouterLink, BillingComponent, AdminAccountActivityComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-account-card.component.html',
  styleUrls: ['./admin-site-analytics.component.scss', './admin-account-card.component.scss'],
})
export class AdminAccountCardComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly shell = inject(AdminShellComponent);
  private readonly billing = inject(BillingApiService);
  private readonly language = inject(LangService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadRequest = new Subject<void>();
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly query = toSignal(this.route.queryParams, { initialValue: this.route.snapshot.queryParams });

  readonly ownerId = computed(() => this.params().get('ownerId')!.toLowerCase());
  readonly tab = computed(() => this.params().get('tab') === 'activity' ? 'activity' : 'access');
  readonly canViewActivity = computed(() => this.shell.session()?.permissions.users === true);
  readonly account = signal<BillingAccount | null>(null);
  readonly busy = signal(false);
  readonly error = signal<'error' | 'loginRequired' | 'adminForbidden' | 'missing' | null>(null);
  readonly back = computed(() => {
    const { from, ...filters } = this.query();
    if (!this.canViewActivity() || from === 'payments') {
      return { route: '/admin/payments', label: 'backToPurchases', params: {} } as const;
    }
    if (from === 'app') {
      return {
        route: '/admin/analytics/app', label: 'backToAppAnalytics',
        params: {
          tab: 'exclusions', days: filters['days'], from: filters['activityFrom'],
          to: filters['activityTo'], q: filters['q'],
        },
      } as const;
    }
    return { route: '/admin/users', label: 'backToUsers', params: filters } as const;
  });

  constructor() {
    const view = this.route.paramMap.pipe(
      map(params => ({ id: params.get('ownerId')!.toLowerCase(), activity: params.get('tab') === 'activity' })),
      distinctUntilChanged((a, b) => a.id === b.id && a.activity === b.activity),
    );
    combineLatest([view, this.reloadRequest.pipe(startWith(undefined))]).pipe(
      switchMap(([{ id, activity }]) => {
        const current = this.account();
        const sameAccount = current?.account?.id === id;
        if (!sameAccount) this.account.set(null);
        this.error.set(null);
        if (activity && !this.canViewActivity()) return of(null);
        if (activity && sameAccount) return of(current);
        this.busy.set(true);
        return this.billing.adminAccount(id).pipe(
          catchError((error: HttpErrorResponse) => {
            this.error.set(error.status === 404 ? 'missing' : error.status === 403 ? 'adminForbidden' :
              error.status === 401 ? 'loginRequired' : 'error');
            return of(null);
          }),
          finalize(() => this.busy.set(false)),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(account => this.account.set(account));
  }

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }
  reload(): void { this.reloadRequest.next(); }
}
