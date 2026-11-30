const segmentLengthMs = 5_000;
const stopTimeoutMs = 10_000;

const mp4Types = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
];

export function findBrowserCaptureMimeType(): string | undefined {
  return typeof MediaRecorder === 'undefined' ? undefined : mp4Types.find(type => MediaRecorder.isTypeSupported(type));
}

export interface BrowserCaptureSegment {
  blob: Blob;
  startedAt: number;
  endedAt: number;
}

interface RecorderPart {
  recorder: MediaRecorder;
  chunks: Blob[];
  startedAt: number;
  endedAt?: number;
  error?: unknown;
  timeout?: ReturnType<typeof setTimeout>;
  resolve: (segment: BrowserCaptureSegment | null) => void;
}

export class BrowserSegmentRecorder {
  private readonly pending = new Set<RecorderPart>();
  private active?: RecorderPart;
  private rotation?: ReturnType<typeof setTimeout>;
  private settlements = Promise.resolve();
  private stopTask?: Promise<void>;
  private started = false;
  private disposed = false;
  private unexpectedStop = false;
  private clockOffset = 0;

  constructor(
    private readonly stream: MediaStream,
    private readonly mimeType: string,
    private readonly onSegment: (segment: BrowserCaptureSegment) => void,
    private readonly onUnexpectedStop: (error?: unknown) => void,
  ) {}

  start(): void {
    if (this.started || this.stopTask || this.disposed) throw new Error('browser_capture_already_started');
    this.started = true;
    this.clockOffset = Date.now() - performance.now();
    this.beginPart();
  }

  stop(): Promise<void> {
    if (this.stopTask) return this.stopTask;
    this.clearRotation();
    const part = this.active;
    this.active = undefined;
    this.stopTask = this.settlements;
    if (part) this.stopPart(part);
    return this.stopTask;
  }

  dispose(): void {
    this.disposed = true;
    void this.stop();
    for (const part of this.pending) this.releasePart(part, null);
  }

  private beginPart(): void {
    const recorder = new MediaRecorder(this.stream, {
      mimeType: this.mimeType,
      videoBitsPerSecond: 2_000_000,
      audioBitsPerSecond: 96_000,
    });
    let resolvePart!: RecorderPart['resolve'];
    const completed = new Promise<BrowserCaptureSegment | null>(resolve => { resolvePart = resolve; });
    const part: RecorderPart = { recorder, chunks: [], startedAt: this.timestamp(), resolve: resolvePart };

    recorder.ondataavailable = event => {
      if (event.data.size) part.chunks.push(event.data);
    };
    recorder.onstop = () => this.finishPart(part);
    recorder.onerror = (event: Event & { error?: DOMException }) => {
      part.error = event.error ?? new Error('browser_capture_recorder_error');
      if (this.active === part) this.clearRotation();
      this.armStopTimeout(part);
    };

    try {
      // A separate start/stop cycle gives every segment its own MP4 headers.
      recorder.start();
    } catch (error) {
      this.detachListeners(recorder);
      throw error;
    }
    this.active = part;
    this.pending.add(part);
    this.settlements = this.settlements.then(() => completed).then(segment => {
      if (segment && !this.disposed) this.onSegment(segment);
    }).catch(error => this.notifyUnexpectedStop(error));
    this.rotation = setTimeout(() => this.rotatePart(), segmentLengthMs);
  }

  private rotatePart(): void {
    const part = this.active;
    if (!part) return;
    if (part.recorder.state === 'inactive') {
      this.armStopTimeout(part);
      return;
    }
    this.active = undefined;
    this.stopPart(part);
    if (this.stopTask) return;
    try {
      this.beginPart();
    } catch (error) {
      this.notifyUnexpectedStop(error);
    }
  }

  private stopPart(part: RecorderPart): void {
    part.endedAt = this.timestamp();
    this.armStopTimeout(part);
    if (part.recorder.state !== 'inactive') {
      try {
        part.recorder.stop();
      } catch (error) {
        part.error = error;
        this.finishPart(part);
      }
    }
  }

  private armStopTimeout(part: RecorderPart): void {
    part.timeout ??= setTimeout(() => {
      part.error ??= new Error('browser_capture_stop_timeout');
      this.finishPart(part);
    }, stopTimeoutMs);
  }

  private finishPart(part: RecorderPart): void {
    if (!this.pending.has(part)) return;
    if (this.active === part) this.active = undefined;
    const endedAt = Math.max(part.startedAt, part.endedAt ?? this.timestamp());
    const actualType = part.chunks.find(chunk => chunk.type)?.type || part.recorder.mimeType || this.mimeType;
    const mp4 = actualType.split(';')[0].trim().toLowerCase() === 'video/mp4';
    const blob = mp4 && part.chunks.length ? new Blob(part.chunks, { type: 'video/mp4' }) : null;
    if (!mp4) part.error ??= new Error('browser_capture_unexpected_format');
    this.releasePart(part, blob?.size ? { blob, startedAt: part.startedAt, endedAt } : null);
    if (part.endedAt === undefined || part.error !== undefined) this.notifyUnexpectedStop(part.error);
  }

  private releasePart(part: RecorderPart, segment: BrowserCaptureSegment | null): void {
    this.pending.delete(part);
    clearTimeout(part.timeout);
    this.detachListeners(part.recorder);
    if (part.recorder.state !== 'inactive') {
      try { part.recorder.stop(); } catch { /* The recorder cannot deliver more data. */ }
    }
    part.chunks = [];
    part.resolve(segment);
  }

  private notifyUnexpectedStop(error?: unknown): void {
    if (this.unexpectedStop || this.disposed) return;
    this.unexpectedStop = true;
    void this.stop().then(() => {
      if (!this.disposed) this.onUnexpectedStop(error);
    });
  }

  private detachListeners(recorder: MediaRecorder): void {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.onerror = null;
  }

  private clearRotation(): void {
    clearTimeout(this.rotation);
    this.rotation = undefined;
  }

  private timestamp(): number {
    return Math.round(this.clockOffset + performance.now());
  }
}
