import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { APP_API_URL } from '../../constants';

export type BrowserCaptureRegistration = { ownerId: string; recordingChainId: string; startedAt: string; title: string };
export type BrowserCaptureSegment = {
  recordingChainId: string; segmentId: string; sequence: number; capturedAt: string;
  durationMs: number; sha256: string; previousHash: string | null; blob: Blob;
};
export type BrowserCaptureSegmentReceipt = { ok: boolean; segment: {
  recordingChainId: string; streamSessionId: string; segmentId: string; sequence: number; sha256: string; sizeBytes: number;
} };

@Injectable({
  providedIn: 'root'
})
export class RecordingUploadService {
  private readonly http = inject(HttpClient);
  private readonly base = `${APP_API_URL}/api/stream`;

  register(capture: BrowserCaptureRegistration) {
    return this.http.post<{ ok: boolean; recordingChainId: string; streamSessionId: string }>(
      `${this.base}/browser-captures`, capture,
    );
  }

  uploadSegment(sessionId: string, segment: BrowserCaptureSegment) {
    const formData = new FormData();
    const { blob, previousHash, ...metadata } = segment;
    formData.append('file', new Blob([blob], { type: 'video/mp4' }), `${segment.segmentId}.mp4`);
    const fields = { ...metadata, sizeBytes: blob.size, mimeType: 'video/mp4', videoCodec: 'h264', audioCodec: 'aac' };
    for (const [name, value] of Object.entries(fields)) formData.append(name, String(value));
    if (previousHash) formData.append('previousHash', previousHash);

    return this.http.post<BrowserCaptureSegmentReceipt>(`${this.base}/sessions/${encodeURIComponent(sessionId)}/segments`, formData);
  }

  complete(chainId: string, lastSequence: number, finalHash: string, endedAt: string) {
    return this.http.post<{ ok: boolean; recordingChainId: string }>(
      `${this.base}/recording-chains/${encodeURIComponent(chainId)}/complete`,
      { lastSequence, finalHash, endedAt, uploadsFinished: true },
    );
  }
}
