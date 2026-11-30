import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LangService } from '@shared/services';
import { adminText } from './admin.text';
import { adminActivityText } from './analytics/admin-activity.text';

const labels = { ...adminText, ...adminActivityText };

@Component({
  selector: 'org-admin-users',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="report" aria-labelledby="admin-users-title">
      <h1 id="admin-users-title">{{ text('users') }}</h1>
      <nav aria-labelledby="admin-users-title">
        <a routerLink="/admin/users" routerLinkActive="selected" [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page">{{ text('table') }}</a>
        <a routerLink="/admin/users/analytics" routerLinkActive="selected" ariaCurrentWhenActive="page">{{ text('analytics') }}</a>
      </nav>
      <router-outlet />
    </section>
  `,
  styleUrl: './admin-site-analytics.component.scss',
  styles: [`
    router-outlet { display: none; }
    nav { border-bottom: 1px solid #cdd9ea; display: flex; flex-wrap: wrap; gap: 4px 18px; }
    nav a { border-bottom: 3px solid transparent; color: #3e5270; font-weight: 580; padding: 9px 12px; text-decoration: none; }
    nav a.selected { border-bottom-color: #2c61b6; color: #224b8f; font-weight: 690; }
    nav a:hover { background: #eaf1fc; }
  `],
})
export class AdminUsersComponent {
  private readonly language = inject(LangService);

  text(key: keyof typeof labels): string { return this.language.resolveText(labels[key]); }
}
