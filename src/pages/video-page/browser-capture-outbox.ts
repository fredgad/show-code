import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { BrowserCaptureSegmentReceipt, RecordingUploadService } from '../../shared/services/recording-upload/recording-upload.service';
import { BrowserCaptureJournal, type BrowserCaptureDraft, type BrowserCapturePart } from './browser-capture-journal';

export type BrowserUploadProblem = 'endpoint-missing' | 'network' | 'account' | 'limit' | 'rejected';
export type BrowserUploadProgress = {
  total: number;
  acknowledged: number;
  pending: boolean;
  recovered: boolean;
  sending: boolean;
  problem: BrowserUploadProblem | null;
};

const identifier = /^[a-f\d]{24}$/i;
const iso = (time: number) => new Date(time).toISOString();

export const browserCaptureOwner = (): string | null => {
  try {
    const payload = localStorage.getItem('token')?.split('.')[1];
    if (!payload) return null;
    const ownerId = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))?.userId;
    return typeof ownerId === 'string' && identifier.test(ownerId) ? ownerId : null;
  } catch {
    return null;
  }
};

export class BrowserCaptureOutbox {
  private draft?: BrowserCaptureDraft;
  private streamSessionId?: string;
  private acknowledged = 0;
  private total = 0;
  private recovered = false;
  private unavailableUntil = 0;
  private retryDelayMs = 1000;
  private problem: BrowserUploadProblem | null = null;
  private inFlight?: Promise<void>;
  private closed = false;

  private constructor(
    private readonly upload: RecordingUploadService,
    private readonly journal: BrowserCaptureJournal,
    readonly ownerId: string,
    private readonly unlock: () => void,
    private readonly onProgress: (progress: BrowserUploadProgress) => void,
  ) {}

  static async open(
    upload: RecordingUploadService, ownerId: string, onProgress: (progress: BrowserUploadProgress) => void,
  ): Promise<BrowserCaptureOutbox | null> {
    if (!navigator.locks || !window.indexedDB || !crypto.subtle) return null;
    const unlock = await new Promise<(() => void) | null>((resolve, reject) => {
      void navigator.locks.request(`e-stream-web-capture-${ownerId}`, { ifAvailable: true }, lock => {
        if (!lock) {
          resolve(null);
          return;
        }
        return new Promise<void>(release => resolve(release));
      }).catch(reject);
    });
    if (!unlock) return null;
    let journal: BrowserCaptureJournal | undefined;
    try {
      journal = await BrowserCaptureJournal.open();
      const outbox = new BrowserCaptureOutbox(upload, journal, ownerId, unlock, onProgress);
      const draft = await journal.load(ownerId);
      if (draft?.lastHash) {
        outbox.draft = draft;
        outbox.total = draft.lastSequence + 1;
        outbox.acknowledged = outbox.total - await journal.countParts(draft.recordingChainId);
        outbox.recovered = draft.endedAt === null;
      } else if (draft) {
        await journal.discard(draft);
      }
      outbox.publish();
      return outbox;
    } catch (error) {
      journal?.close();
      unlock();
      throw error;
    }
  }

  get pending(): boolean { return Boolean(this.draft); }
  get hasParts(): boolean { return this.total > 0; }

  async begin(startedAt: number, title: string): Promise<void> {
    if (this.draft || browserCaptureOwner() !== this.ownerId) throw new Error('browser_capture_not_ready');
    const draft: BrowserCaptureDraft = {
      ownerId: this.ownerId, recordingChainId: crypto.randomUUID(), startedAt, title,
      endedAt: null, lastSequence: -1, lastHash: null, lastSegmentEndedAt: null,
    };
    await this.journal.save(draft);
    this.draft = draft;
    this.streamSessionId = undefined;
    this.total = 0;
    this.acknowledged = 0;
    this.recovered = false;
    this.problem = null;
    this.unavailableUntil = 0;
    this.retryDelayMs = 1000;
    this.publish();
  }

  async append(segment: { blob: Blob; startedAt: number; endedAt: number }): Promise<void> {
    const draft = this.draft;
    if (!draft || draft.endedAt !== null) throw new Error('browser_capture_already_closed');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await segment.blob.arrayBuffer()));
    const sha256 = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    const part = {
      ...segment, recordingChainId: draft.recordingChainId, segmentId: crypto.randomUUID(),
      sequence: draft.lastSequence + 1, sha256, previousHash: draft.lastHash,
    };
    const next = { ...draft, lastSequence: part.sequence, lastHash: sha256, lastSegmentEndedAt: part.endedAt };
    await this.journal.append(next, part);
    this.draft = next;
    this.total = part.sequence + 1;
    this.publish();
    void this.flush();
  }

  async finish(endedAt: number, interrupted: boolean): Promise<void> {
    if (!this.draft) return;
    if (!this.draft.lastHash) {
      await this.discard();
      return;
    }
    if (interrupted) {
      this.recovered = true;
    } else {
      const ended = { ...this.draft, endedAt: this.draft.lastSegmentEndedAt ?? endedAt };
      await this.journal.save(ended);
      this.draft = ended;
    }
    await this.inFlight;
    await this.flush();
  }

  async nextPart(after?: number): Promise<BrowserCapturePart | undefined> {
    this.assertOwner();
    if (this.draft) return this.journal.nextPart(this.draft.recordingChainId, after);
    return undefined;
  }

  flush(force = false): Promise<void> {
    if (this.inFlight) return this.inFlight;
    if (this.closed || !this.draft?.lastHash || (!force && Date.now() < this.unavailableUntil)) return Promise.resolve();
    this.inFlight = this.send().catch((error: unknown) => {
      const status = error instanceof HttpErrorResponse ? error.status : null;
      const serverCode = error instanceof HttpErrorResponse ? error.error?.error : null;
      const transient = status === 0 || status === 408 || status === 429 || (status !== null && status >= 500) ||
        (error instanceof Error && error.name === 'TimeoutError');
      this.problem = transient ? 'network' : status === 401 || status === 403 ||
        (error instanceof Error && error.message === 'browser_capture_account_changed') ? 'account' :
        status === 404 ? 'endpoint-missing' : serverCode === 'monthly_limit_exceeded' ? 'limit' : 'rejected';
      this.unavailableUntil = transient ? Date.now() + this.retryDelayMs : Infinity;
      this.retryDelayMs = Math.min(this.retryDelayMs * 2, 30_000);
    }).finally(() => {
      this.inFlight = undefined;
      this.publish();
    });
    this.publish();
    return this.inFlight;
  }

  private async send(): Promise<void> {
    const draft = this.draft;
    if (!draft) return;
    this.assertOwner();
    if (!this.streamSessionId) {
      const receipt = await firstValueFrom(this.upload.register({
        ownerId: this.ownerId, recordingChainId: draft.recordingChainId, startedAt: iso(draft.startedAt), title: draft.title,
      }));
      if (!receipt.ok || receipt.recordingChainId !== draft.recordingChainId || !identifier.test(receipt.streamSessionId)) {
        throw new Error('browser_capture_registration_receipt_mismatch');
      }
      this.streamSessionId = receipt.streamSessionId;
    }

    let part: BrowserCapturePart | undefined;
    while (!this.closed && (part = await this.journal.nextPart(draft.recordingChainId))) {
      this.assertOwner();
      if (!/^video\/mp4(?:;|$)/i.test(part.blob.type)) throw new Error('browser_capture_invalid_format');
      const { startedAt, endedAt, ...rest } = part;
      const receipt: BrowserCaptureSegmentReceipt = await firstValueFrom(this.upload.uploadSegment(this.streamSessionId, {
        ...rest, capturedAt: iso(startedAt), durationMs: Math.max(1, endedAt - startedAt),
      }));
      const stored = receipt.segment;
      if (!receipt.ok || stored?.recordingChainId !== draft.recordingChainId || stored.streamSessionId !== this.streamSessionId ||
          stored.segmentId !== part.segmentId || stored.sequence !== part.sequence ||
          stored.sha256 !== part.sha256 || stored.sizeBytes !== part.blob.size) {
        throw new Error('browser_capture_segment_receipt_mismatch');
      }
      await this.journal.acknowledge(part);
      this.acknowledged++;
      this.problem = null;
      this.publish();
    }
    const latest = this.draft;
    if (!this.closed && latest?.lastHash && this.acknowledged === this.total) {
      if (latest.endedAt !== null) {
        this.assertOwner();
        const receipt = await firstValueFrom(this.upload.complete(latest.recordingChainId, latest.lastSequence, latest.lastHash, iso(latest.endedAt)));
        if (!receipt.ok || receipt.recordingChainId !== latest.recordingChainId) throw new Error('browser_capture_end_receipt_mismatch');
      }
      if (latest.endedAt !== null || this.recovered) {
        await this.journal.discard(latest);
        this.draft = undefined;
      }
    }
    this.problem = null;
    this.unavailableUntil = 0;
    this.retryDelayMs = 1000;
  }

  async discard(): Promise<void> {
    this.assertOwner();
    await this.inFlight;
    this.assertOwner();
    if (this.draft) await this.journal.discard(this.draft);
    this.draft = undefined;
    this.problem = null;
    this.total = 0;
    this.acknowledged = 0;
    this.publish();
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.inFlight;
    this.journal.close();
    this.unlock();
  }

  private assertOwner(): void {
    if (browserCaptureOwner() !== this.ownerId) throw new Error('browser_capture_account_changed');
  }

  private publish(): void {
    this.onProgress({
      total: this.total, acknowledged: this.acknowledged, sending: Boolean(this.inFlight),
      pending: this.pending, recovered: this.recovered, problem: this.problem,
    });
  }
}
