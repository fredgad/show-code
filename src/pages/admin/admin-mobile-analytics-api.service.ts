import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_API_URL } from '@shared/constants';
import type { AdminUser } from './admin-api.service';
import type { AdminAnalyticsPeriod } from './analytics/admin-analytics-period.component';

export type MobileAnalyticsAccount = Pick<AdminUser, 'id' | 'username' | 'email' | 'keyId'>;
export type MobileAnalyticsSearchResult = MobileAnalyticsAccount & { opens: number };
export type MobileRecordingPurpose = 'emergency' | 'evidence' | 'other';
export type MobilePlatform = 'android' | 'ios';

export interface MobileAnalyticsReport extends MobileAccountActivity {
  opens: number;
  recordings: number;
  byPlatform: { platform: MobilePlatform; count: number }[];
  byPurpose: { purpose: MobileRecordingPurpose; live: number; uploaded: number }[];
  excludedAccounts: MobileAnalyticsAccount[];
}

export interface MobileAccountActivity {
  from: string | null;
  to: string;
  days: { day: string; opens: number; live: number; uploaded: number }[];
}

export type MobileActivityEvent = { key: string; at: string } & (
  { kind: 'open'; platform: MobilePlatform }
  | { kind: 'recording'; purpose: MobileRecordingPurpose; live: boolean }
);

@Injectable({ providedIn: 'root' })
export class AdminMobileAnalyticsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${APP_API_URL}/api/mobile-analytics`;

  report(params: AdminAnalyticsPeriod) {
    return this.http.get<MobileAnalyticsReport>(`${this.base}/report`, { params });
  }

  searchAccounts(q: string) {
    return this.http.get<{ items: MobileAnalyticsSearchResult[] }>(`${this.base}/accounts`, { params: { q } });
  }

  setExcluded(id: string, excluded: boolean) {
    return this.http.put<void>(`${this.base}/exclusions/${encodeURIComponent(id)}`, { excluded });
  }

  activity(accountId: string, params: AdminAnalyticsPeriod) {
    return this.http.get<MobileAccountActivity>(`${this.account(accountId)}/activity`, { params });
  }

  events(accountId: string, day: string, before?: string) {
    return this.http.get<{ items: MobileActivityEvent[]; nextCursor: string | null }>(
      `${this.account(accountId)}/events`, { params: { day, ...(before && { before }) } },
    );
  }

  private account(id: string): string { return `${this.base}/accounts/${encodeURIComponent(id)}`; }
}
