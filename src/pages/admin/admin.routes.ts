import type { Routes, UrlMatcher } from '@angular/router';
import { AdminAnalyticsComponent } from './admin-analytics.component';
import { AdminRecordsComponent } from './admin-records.component';
import { AdminShellComponent } from './admin-shell.component';
import { AdminUsersComponent } from './admin-users.component';

const loadAccountBilling = () => import('../profile/billing/billing.component').then(module => module.BillingComponent);
const matchAccountCard: UrlMatcher = segments => {
  const [section, ownerId, tab] = segments;
  if (section?.path !== 'users' || !ownerId || !/^[a-f\d]{24}$/i.test(ownerId.path) ||
      segments.length > 3 || (tab && tab.path !== 'access' && tab.path !== 'activity')) return null;
  return { consumed: segments, posParams: { ownerId, ...(tab ? { tab } : {}) } };
};

export const adminRoutes: Routes = [{
  path: '',
  component: AdminShellComponent,
  children: [
    { path: '', pathMatch: 'full', redirectTo: 'payments' },
    {
      path: 'users', component: AdminUsersComponent, children: [
        { path: '', pathMatch: 'full', component: AdminRecordsComponent, data: { section: 'users' } },
        {
          path: 'analytics',
          loadComponent: () => import('./analytics/admin-registrations.component').then(module => module.AdminRegistrationsComponent),
        },
      ],
    },
    {
      matcher: matchAccountCard,
      loadComponent: () => import('./admin-account-card.component').then(module => module.AdminAccountCardComponent),
    },
    { path: 'payments', pathMatch: 'full', component: AdminRecordsComponent, data: { section: 'payments' } },
    { path: 'payments/access', pathMatch: 'full', loadComponent: loadAccountBilling, data: { billingAdmin: true } },
    { path: 'payments/access/:ownerId', pathMatch: 'full', redirectTo: '/admin/users/:ownerId/access?from=payments' },
    { path: 'audit', component: AdminRecordsComponent, data: { section: 'audit' } },
    {
      path: 'themes',
      loadComponent: () => import('./admin-themes.component').then(module => module.AdminThemesComponent),
    },
    { path: 'analytics', pathMatch: 'full', redirectTo: 'analytics/site' },
    {
      path: 'analytics/site',
      loadComponent: () => import('./admin-site-analytics.component').then(module => module.AdminSiteAnalyticsComponent),
    },
    { path: 'analytics/app', component: AdminAnalyticsComponent },
  ],
}];
