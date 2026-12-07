import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild, inject } from '@angular/core';
import { APP_API_URL } from '@shared/constants';
import { CaptureGestureEventI } from '@shared/interfaces';
import { LangService } from '@shared/services';
import { TEXT_VERIFY } from '../common/verify.text';

// Only display bytes from an archive if they match the digest in the verified
// event. Change the RIFF ANIM loop count in a private copy to replay the sample.
async function packagePreview(blob: Blob, hash: string): Promise<Blob | null> {
  const buffer = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hex !== hash) return null;
  const view = new DataView(buffer);
  for (let offset = 12; offset + 8 <= view.byteLength;) {
    const size = view.getUint32(offset + 4, true);
    if (offset + 8 + size > view.byteLength) break;
    if (view.getUint32(offset) === 0x414e494d && size === 6) { // ANIM
      view.setUint16(offset + 12, 0, true);
      return new Blob([buffer], { type: 'image/webp' });
    }
    offset += 8 + size + (size % 2);
  }
  return blob;
}

@Component({
  selector: 'org-verify-gestures',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verify-gestures.component.html',
  styleUrls: ['./verify-gestures.component.scss'],
})
export class VerifyGesturesComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) events: CaptureGestureEventI[] = [];
  @Input({ required: true }) file!: File;
  @Input({ required: true }) language = 'en';
  @Input() packageSample?: (hash: string) => Blob | undefined;
  @ViewChild('video') player?: ElementRef<HTMLVideoElement>;

  private readonly langs = inject(LangService);
  private readonly cdr = inject(ChangeDetectorRef);
  private generation = 0;
  private readonly localUrls = new Set<string>();
  readonly samples = new Map<string, string>();
  url = '';
  active?: CaptureGestureEventI;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['file']) {
      this.active = undefined;
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(this.file);
    }
    if (changes['file'] || changes['events'] || changes['packageSample']) {
      this.releaseSamples();
      for (const hash of new Set(this.events.map(e => e.gesture.imageSha256))) {
        if (!/^[a-f0-9]{64}$/.test(hash)) continue;
        const remote = APP_API_URL + '/api/stream/gesture-art/' + hash + '.webp?loop=1';
        const entry = this.packageSample?.(hash);
        if (entry) void this.loadPackedSample(entry, hash, remote, this.generation);
        else this.samples.set(hash, remote);
      }
    }
  }

  private async loadPackedSample(entry: Blob, hash: string, remote: string, generation: number) {
    const preview = await packagePreview(entry, hash).catch(() => null);
    if (generation !== this.generation) return;
    const url = preview ? URL.createObjectURL(preview) : remote;
    if (preview) this.localUrls.add(url);
    this.samples.set(hash, url);
    this.cdr.markForCheck();
  }

  private releaseSamples() {
    ++this.generation;
    this.localUrls.forEach(url => URL.revokeObjectURL(url));
    this.localUrls.clear();
    this.samples.clear();
  }

  ngOnDestroy(): void {
    const video = this.player?.nativeElement;
    if (video && !video.paused) video.pause();
    if (this.url) URL.revokeObjectURL(this.url);
    this.releaseSamples();
  }

  t(key: string) { return this.langs.resolveText(TEXT_VERIFY['gesture_' + key]); }

  position(ms: number) {
    return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + Math.floor((ms % 1000) / 100);
  }

  updateSample(video: HTMLVideoElement) {
    const ms = video.currentTime * 1000;
    this.active = this.events.find(e => e.reviewStartMs !== null && e.reviewEndMs !== null && e.reviewStartMs <= ms && ms < e.reviewEndMs);
  }

  seek(video: HTMLVideoElement, ms: number) {
    video.currentTime = ms / 1000;
    this.updateSample(video);
    void video.play().catch(() => undefined);
  }
}
