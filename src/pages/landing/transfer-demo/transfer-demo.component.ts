import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  NgZone,
  QueryList,
  ViewChild,
  ViewChildren,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import type { LandingTransferCopy } from '../landing.copy';

type Connection = 'online' | 'offline' | 'restored';
type Delivery = 'single' | 'backlog';

interface ServerRecording {
  id: number;
  frames: readonly number[];
  phase: 'receiving' | 'signing' | 'ready';
}

const singleDeliveries = 3;
const postBatchDeliveries = 2;

interface Position {
  left: number;
  top: number;
}

interface Pose extends Position {
  transform: string;
}

interface QueuePose extends Pose {
  depth: number;
}

interface Flight extends Pose {
  frame: number;
  width: number;
  height: number;
}

const initialFrames = [1, 0];
const queueDepths = [1, .78, .60, .45, .33];
const recoveryBatchSize = queueDepths.length - 1;
const timing = {
  introHold: 400,
  frameInterval: 1450,
  approach: 300,
  focus: 155,
  refillGap: 240,
  refillGlide: 650,
  disconnectLead: 120,
  reconnectNotice: 345,
  singleFlight: 1320,
  backlogFlight: 1130,
  backlogGap: 64,
  stopDuringCapture: 240,
  pressPulse: 600,
  pressSettle: 100,
  signing: 1000,
  readyHold: 2000,
  receipt: 350
};
const offlineAdditions = queueDepths.length - initialFrames.length;
const refillGlide = Math.max(timing.refillGlide, timing.approach + timing.refillGap);
const frameInterval = Math.max(
  timing.frameInterval,
  timing.singleFlight + timing.disconnectLead,
  timing.backlogFlight + (recoveryBatchSize - 1) * timing.backlogGap + timing.disconnectLead,
  timing.approach + timing.reconnectNotice
);
// Fit the connection notice and batch launch between two frame arrivals.
const lastOfflineHold = frameInterval - timing.reconnectNotice;
// The press straddles the next lens frame, so capture keeps its normal cadence.
const pressDuration = timing.pressPulse + timing.pressSettle;
const stopPressLead = pressDuration - timing.stopDuringCapture;
const visibleThreshold = 0.3;

@Component({
  selector: 'org-transfer-demo',
  standalone: true,
  templateUrl: './transfer-demo.component.html',
  styleUrls: ['./transfer-demo.component.scss', './phone-controls.scss', './server-records.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransferDemoComponent {
  @Input({ required: true }) public copy!: LandingTransferCopy;

  @ViewChild('stage', { static: true }) private stage!: ElementRef<HTMLElement>;
  @ViewChild('queue', { static: true }) private queue!: ElementRef<HTMLElement>;
  @ViewChild('wire', { static: true }) private wire!: ElementRef<HTMLElement>;
  @ViewChild('receiver', { static: true }) private receiver!: ElementRef<HTMLElement>;
  @ViewChild('receiverSlot', { static: true }) private receiverSlot!: ElementRef<HTMLElement>;
  @ViewChild('receiverLights', { static: true }) private receiverLights!: ElementRef<HTMLElement>;
  @ViewChildren('delivery') private deliveries!: QueryList<ElementRef<HTMLElement>>;

  public readonly spriteFrames = 6;
  public readonly queueDepths = queueDepths;
  public readonly frames = signal<number[]>([]);
  public readonly flights = signal<Flight[]>([]);
  public readonly connection = signal<Connection>('online');
  public readonly recorderAction = signal<'press-start' | 'start' | 'press-stop' | 'stop' | null>(null);
  public readonly capturing = computed(() => this.recorderAction() === 'start' || this.recorderAction() === 'press-stop');
  public readonly pressPulseMs = timing.pressPulse;
  public readonly partsThroughBacklog = singleDeliveries + queueDepths.length;
  public readonly partsPerRecording = singleDeliveries + recoveryBatchSize + postBatchDeliveries;
  public readonly visibleRecordingLimit = 3;
  public readonly records = signal<ServerRecording[]>([]);
  public readonly currentRecord = computed<ServerRecording | undefined>(() => this.records()[0]);
  public readonly reducedMotion = signal(false);
  public readonly started = signal(false);
  public readonly playRequested = signal(false);
  public readonly running = signal(false);
  public readonly focusing = signal(false);

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  private readonly motions = new Set<Animation>();
  private inView = false;
  private autoStartPending = true;
  private pageActive = true;
  private disposed = false;
  private nextFrame = 0;
  private phaseIndex = 0;
  private sendingRecordId = 0;
  private clock?: Animation;

  private readonly phases = [
    { duration: pressDuration, change: () => this.recorderAction.set('press-start') },
    {
      duration: refillGlide,
      change: (startTime?: number) => {
        this.recorderAction.set('start');
        this.sendingRecordId++;
        this.renderFrames(this.capturePair(), [], refillGlide, startTime);
      }
    },
    ...Array.from({ length: singleDeliveries }, (_, index) => ({
      duration: index === singleDeliveries - 1 ? frameInterval - timing.disconnectLead : frameInterval,
      change: (startTime?: number) => this.send('single', startTime)
    })),
    { duration: timing.disconnectLead, change: () => this.connection.set('offline') },
    ...Array.from({ length: offlineAdditions }, (_, index) => ({
      duration: index === offlineAdditions - 1 ? lastOfflineHold : frameInterval,
      change: () => this.captureFrame()
    })),
    { duration: timing.reconnectNotice, change: () => this.connection.set('restored') },
    { duration: frameInterval, change: (startTime?: number) => this.send('backlog', startTime) },
    ...Array.from({ length: postBatchDeliveries }, (_, index) => ({
      duration: index === postBatchDeliveries - 1 ? frameInterval - stopPressLead : frameInterval,
      change: (startTime?: number) => this.send('single', startTime)
    })),
    { duration: stopPressLead, change: () => this.recorderAction.set('press-stop') },
    { duration: timing.stopDuringCapture, change: (startTime?: number) => this.captureFrame(startTime) },
    { duration: timing.signing, change: () => {
      this.recorderAction.set('stop');
      this.frames.set([]);
      this.focusing.set(false);
      this.setRecordingPhase('signing');
    } },
    { duration: timing.readyHold, change: () => this.setRecordingPhase('ready') }
  ];

  constructor() {
    afterNextRender(() => this.bindPlayback());
  }

  public get idleLabel(): string {
    return this.currentRecord() ? this.copy.stopped : this.copy.readyToRecord;
  }

  public get playbackLabel(): string {
    if (this.reducedMotion()) return this.copy.nextPhase;
    if (this.playRequested()) return this.copy.pause;
    return this.started() ? this.copy.resume : this.copy.play;
  }

  public togglePlayback(): void {
    this.autoStartPending = false;
    if (this.reducedMotion()) {
      this.advance();
      return;
    }
    this.playRequested.update(requested => !requested);
    this.refreshPlayback();
  }

  private bindPlayback(): void {
    const stage = this.stage.nativeElement;
    const document = stage.ownerDocument;
    const browser = document.defaultView;
    if (!browser) return;

    const motionPreference = browser.matchMedia('(prefers-reduced-motion: reduce)');
    const canAnimate = typeof stage.animate === 'function' && browser.CSS?.supports('offset-path', 'path("M 0 0 L 1 1")');
    const applyMotionPreference = () => {
      this.reducedMotion.set(motionPreference.matches || !canAnimate);
      this.playRequested.set(false);
      this.refreshPlayback();
      this.reset();
    };
    applyMotionPreference();

    const refresh = () => this.zone.run(() => this.refreshPlayback());
    const hide = () => {
      this.pageActive = false;
      refresh();
    };
    const show = () => {
      this.pageActive = true;
      refresh();
    };
    const onMotionChange = () => this.zone.run(applyMotionPreference);

    let intersection: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== 'undefined') {
      intersection = new IntersectionObserver(([entry]) => {
        this.inView = entry.isIntersecting && entry.intersectionRatio >= visibleThreshold;
        refresh();
      }, { threshold: visibleThreshold });
      intersection.observe(stage);
    } else {
      this.inView = true;
      this.autoStartPending = false;
    }

    // Flight paths use the current scene geometry. Start from the initial frame after a reflow.
    let width = stage.clientWidth;
    let height = stage.clientHeight;
    const wire = this.wire.nativeElement;
    let gap = wire.getBoundingClientRect().width;
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      const nextGap = wire.getBoundingClientRect().width;
      if (stage.clientWidth === width && stage.clientHeight === height && nextGap === gap) return;
      gap = nextGap;
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (this.started()) this.zone.run(() => this.reset());
    });
    resize?.observe(stage);
    resize?.observe(wire);

    motionPreference.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', refresh);
    browser.addEventListener('pagehide', hide);
    browser.addEventListener('pageshow', show);
    this.destroyRef.onDestroy(() => {
      this.disposed = true;
      intersection?.disconnect();
      resize?.disconnect();
      motionPreference.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', refresh);
      browser.removeEventListener('pagehide', hide);
      browser.removeEventListener('pageshow', show);
      this.clearMotions();
    });
  }

  private refreshPlayback(): void {
    if (this.disposed) return;
    const document = this.stage.nativeElement.ownerDocument;
    const canPlay = this.inView && this.pageActive && !document.hidden && !this.reducedMotion();
    if (canPlay && this.autoStartPending) {
      this.autoStartPending = false;
      this.playRequested.set(true);
    }
    const playing = this.playRequested() && canPlay;
    if (this.running() === playing) return;

    this.running.set(playing);
    for (const motion of this.motions) {
      if (playing) motion.play();
      else motion.pause();
    }
    if (playing && !this.clock) {
      if (this.started()) {
        this.advance();
      } else {
        this.started.set(true);
        this.waitForNextPhase(timing.introHold);
      }
    }
  }

  private animate(
    element: HTMLElement,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
    startTime?: number
  ): Animation {
    const motion = element.animate(keyframes, options);
    if (!this.running()) motion.pause();
    else if (startTime !== undefined) motion.startTime = startTime;
    this.motions.add(motion);
    const release = () => this.motions.delete(motion);
    motion.finished.then(release, release);
    return motion;
  }

  private waitForNextPhase(duration: number, startTime?: number): void {
    const clock = this.animate(this.stage.nativeElement, [], { duration }, startTime);
    this.clock = clock;
    clock.finished.then(() => {
      if (this.clock !== clock) return;
      this.clock = undefined;
      // Carry the deadline across phases so state transitions do not add a frame of latency.
      const endTime = typeof clock.startTime === 'number' ? clock.startTime + duration : undefined;
      if (this.running()) this.advance(endTime);
    }, () => {});
  }

  private advance(startTime?: number): void {
    const phase = this.phases[this.phaseIndex];
    this.phaseIndex = (this.phaseIndex + 1) % this.phases.length;
    phase.change(startTime);
    if (!this.reducedMotion()) this.waitForNextPhase(phase.duration, startTime);
  }

  private readPose(tile: Element): QueuePose {
    const style = getComputedStyle(tile);
    return {
      left: Number.parseFloat(style.left),
      top: Number.parseFloat(style.top),
      transform: style.transform,
      depth: Number.parseFloat(style.getPropertyValue('--depth'))
    };
  }

  private poseTransform(pose: Pose, origin: Pose): string {
    const x = pose.left - origin.left;
    const y = pose.top - origin.top;
    return `translate(${x}px, ${y}px) ${pose.transform}`;
  }

  private projectOnTrack(target: QueuePose, apex: Position, depth: number): Pose {
    // Card corners and centers scale together around the track's vanishing point.
    const scale = depth / target.depth;
    return {
      left: apex.left + (target.left - apex.left) * scale,
      top: apex.top + (target.top - apex.top) * scale,
      transform: `scale(${scale}) ${target.transform}`
    };
  }

  private captureFrame(startTime?: number): void {
    this.renderFrames([this.nextFrame++, ...this.frames()], this.flights(), timing.approach, startTime);
  }

  private capturePair(): number[] {
    return initialFrames.map(() => this.nextFrame++).reverse();
  }

  private renderFrames(frames: number[], flights: Flight[], duration = timing.approach, startTime?: number): void {
    const queue = this.queue.nativeElement;
    const positions = new Map(Array.from(queue.children, tile => [tile, this.readPose(tile)]));
    const previousFrames = this.frames();
    const arrivalCount = frames.filter(frame => !previousFrames.includes(frame)).length;
    if (!this.reducedMotion() && arrivalCount) {
      this.focusing.set(true);
      const focusDuration = Math.min(timing.focus, timing.approach) + (arrivalCount - 1) * timing.refillGap;
      this.animate(queue, [], { duration: focusDuration }, startTime).finished.then(() => this.focusing.set(false), () => {});
    }
    this.frames.set(frames);
    this.flights.set(flights);
    this.changeDetector.detectChanges();
    if (this.reducedMotion()) return;

    const style = getComputedStyle(queue);
    const apex = {
      left: queue.clientWidth * Number.parseFloat(style.getPropertyValue('--vanish-x')) / 100,
      top: queue.clientHeight * Number.parseFloat(style.getPropertyValue('--vanish-y')) / 100
    };
    const tiles = Array.from(queue.children, tile => ({
      tile: tile as HTMLElement,
      target: this.readPose(tile),
      previous: positions.get(tile)
    }));
    for (const [index, { tile, target, previous }] of tiles.entries()) {
      const transformAt = (depth: number) => this.poseTransform(this.projectOnTrack(target, apex, depth), target);
      const finish = { transform: transformAt(target.depth), opacity: 1 };
      if (previous) {
        if (previous.depth !== target.depth) {
          this.animate(tile, [{ transform: transformAt(previous.depth) }, finish], { duration }, startTime);
        }
        continue;
      }

      const start = { transform: transformAt(.035), opacity: 0 };
      // New frames enter front first. Both reach their slots by the next departure.
      const delay = (arrivalCount - 1 - index) * timing.refillGap;
      if (arrivalCount > 1 && !previousFrames.length) {
        const glide = Math.max(timing.approach, duration - delay);
        this.animate(tile, [
          { ...start, easing: 'cubic-bezier(.15,.4,.35,.95)' },
          {
            transform: transformAt(target.depth * .9),
            opacity: 1,
            offset: timing.approach / glide,
            easing: 'cubic-bezier(.2,.08,.34,1)'
          },
          finish
        ], { duration: glide, delay, fill: 'backwards' }, startTime);
        continue;
      }

      const mergeOffset = timing.approach / duration;
      if (mergeOffset === 1 || (arrivalCount === 1 && !previousFrames.length)) {
        this.animate(tile, [start, finish], { duration, delay, fill: 'backwards', easing: 'cubic-bezier(.18,.55,.35,1)' }, startTime);
        continue;
      }

      // After catching up, keep the same distance from the frame immediately ahead.
      const neighbor = tiles[index + 1];
      const neighborTravel = neighbor?.previous ? neighbor.target.depth - neighbor.previous.depth : 0;
      const mergeDepth = target.depth - neighborTravel * (1 - mergeOffset);
      this.animate(tile, [
        { ...start, easing: 'cubic-bezier(.15,.4,.35,.95)' },
        { transform: transformAt(mergeDepth), opacity: 1, offset: mergeOffset },
        finish
      ], { duration, delay, fill: 'backwards' }, startTime);
    }
  }

  private send(delivery: Delivery, startTime?: number): void {
    const backlog = delivery === 'backlog';
    const recordId = this.sendingRecordId;
    const frames = this.frames();
    const departing = frames.slice(backlog ? -recoveryBatchSize : -1).reverse();
    const next = [this.nextFrame++, ...frames.slice(0, -departing.length)];
    if (backlog) this.connection.set('online');
    if (this.reducedMotion()) {
      this.frames.set(next);
      this.receiveParts(recordId, departing);
      return;
    }

    const stage = this.stage.nativeElement;
    const queue = this.queue.nativeElement;
    const tiles = Array.from(queue.children).reverse();
    const stageRect = stage.getBoundingClientRect();
    const queueRect = queue.getBoundingClientRect();
    const stageOrigin = { left: stageRect.left + stage.clientLeft, top: stageRect.top + stage.clientTop };
    const flights = tiles.slice(0, departing.length).map((tile, index) => {
      const pose = this.readPose(tile);
      const size = getComputedStyle(tile);
      return {
        ...pose,
        frame: departing[index],
        left: pose.left + queueRect.left - stageOrigin.left,
        top: pose.top + queueRect.top - stageOrigin.top,
        width: Number.parseFloat(size.width),
        height: Number.parseFloat(size.height)
      };
    });

    this.renderFrames(next, flights, frameInterval, startTime);
    const flightMotions = this.flyToServer(flights, stageOrigin, backlog, startTime);
    if (this.currentRecord()?.id !== recordId && typeof IntersectionObserver !== 'undefined') {
      this.openWhenEnteringSlot(recordId, flights, flightMotions[0]);
    }

    for (const [index, motion] of flightMotions.entries()) {
      motion.finished.then(() => {
        if (!this.disposed && this.flights() === flights) this.receiveParts(recordId, [flights[index].frame]);
      }, () => {});
    }
    Promise.all(flightMotions.map(motion => motion.finished)).then(() => {
      if (this.disposed || this.flights() !== flights) return;
      this.flights.set([]);
      this.animate(this.receiverLights.nativeElement, [
        { opacity: 1, filter: 'brightness(2) drop-shadow(0 0 3px #9ef5d8)' },
        { opacity: .58, filter: 'none' }
      ], { duration: timing.receipt, easing: 'ease-out' });
    }, () => {});
  }

  private openWhenEnteringSlot(id: number, flights: Flight[], motion: Animation): void {
    const tile = this.deliveries.first.nativeElement;
    const root = tile.parentElement!;
    const bounds = root.getBoundingClientRect();
    const slot = this.receiverSlot.nativeElement.getBoundingClientRect();
    const center = slot.left + slot.width / 2;
    // Observe contact at the center of the mouth, independent of arc length or playback speed.
    const rootMargin = [bounds.top - slot.top, center + 1 - bounds.right,
      slot.bottom - bounds.bottom, bounds.left - center + 1].map(px => `${px}px`).join(' ');
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && !this.disposed && this.flights() === flights) {
        this.zone.run(() => this.openRecording(id));
        observer.disconnect();
      }
    }, { root, rootMargin });
    observer.observe(tile);
    const disconnect = () => observer.disconnect();
    motion.finished.then(disconnect, disconnect);
  }

  private openRecording(id: number): void {
    if (this.currentRecord()?.id === id) return;
    // Keep one extra row while the oldest recording slides out.
    this.records.update(history => [{ id, frames: [], phase: 'receiving' }, ...history.slice(0, this.visibleRecordingLimit)]);
  }

  private receiveParts(id: number, arrivals: readonly number[]): void {
    this.openRecording(id);
    this.records.update(([active, ...older]) => [{ ...active, frames: [...active.frames, ...arrivals] }, ...older]);
  }

  private setRecordingPhase(phase: 'signing' | 'ready'): void {
    this.records.update(([current, ...history]) => [{ ...current, phase }, ...history]);
  }

  private flyToServer(flights: Flight[], origin: Position, backlog: boolean, startTime?: number): Animation[] {
    const lead = flights[0];
    const stage = this.stage.nativeElement;
    const slot = this.receiverSlot.nativeElement.getBoundingClientRect();
    const receiver = this.receiver.nativeElement.getBoundingClientRect();
    const dockX = slot.left + slot.width / 2 - origin.left;
    const slotY = slot.top - origin.top;
    const span = dockX - lead.left;
    const entryScale = Math.min(.58, slot.width * .55 / lead.width);
    const entryY = slotY - lead.height * entryScale / 2;
    const faceHeight = receiver.bottom - slot.bottom;
    const hiddenScale = Math.min(entryScale * .65, faceHeight * .72 / lead.height);
    const hiddenY = slot.bottom - origin.top + lead.height * hiddenScale / 2 + 1;

    const liftRatio = Number(getComputedStyle(stage).getPropertyValue('--flight-arc-rise'));
    const crestX = lead.left + span * .58;
    const crestY = Math.max(lead.height * .56 + 6, Math.min(lead.top, entryY) - span * Math.max(0, liftRatio));
    // Both cubics share a horizontal tangent at the crest. The last tangent leads straight into the slot.
    const arc = [
      `C ${lead.left + span * .2} ${lead.top}, ${crestX - span * .23} ${crestY}, ${crestX} ${crestY}`,
      `C ${crestX + span * .25} ${crestY}, ${dockX} ${crestY + (entryY - crestY) * .44}, ${dockX} ${entryY}`,
      `V ${hiddenY}`
    ].join(' ');
    const pathLength = (path: string) => {
      const measure = stage.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
      measure.setAttribute('d', path);
      return measure.getTotalLength();
    };
    const arcLength = backlog ? pathLength(`M ${lead.left} ${lead.top} ${arc}`) : 0;

    return this.deliveries.map(({ nativeElement }, index) => {
      const flight = flights[index];
      let path = `M ${flight.left} ${flight.top}`;
      let pickup = 0;
      if (index > 0) {
        // The rear cards catch up inside the phone and leave on the same tangent as the lead.
        const gap = lead.left - flight.left;
        path += ` Q ${lead.left - gap * .35} ${lead.top}, ${lead.left} ${lead.top}`;
        const approachLength = pathLength(path);
        pickup = approachLength / (approachLength + arcLength);
      }
      nativeElement.style.offsetPath = `path("${path} ${arc}")`;
      const alongArc = (fraction: number) => pickup + (1 - pickup) * fraction;
      const poses: Keyframe[] = [{ offset: 0, offsetDistance: '0%', transform: flight.transform }];
      if (index > 0) poses.push({ offset: pickup, transform: lead.transform });
      poses.push(
        { offset: alongArc(.30), transform: 'rotate(-5deg) scale(1)' },
        { offset: alongArc(.56), transform: 'rotate(-2deg) scale(.94)' },
        { offset: alongArc(.83), transform: `rotate(0deg) scale(${entryScale})` },
        { offset: 1, offsetDistance: '100%', transform: `rotate(0deg) scale(${hiddenScale})` }
      );
      return this.animate(nativeElement, poses, {
        duration: backlog ? timing.backlogFlight : timing.singleFlight,
        delay: index * timing.backlogGap,
        easing: 'cubic-bezier(.32,.06,.46,1)',
        fill: 'both'
      }, startTime);
    });
  }

  private clearMotions(): void {
    this.clock = undefined;
    for (const motion of this.motions) motion.cancel();
    this.motions.clear();
  }

  private reset(): void {
    this.clearMotions();
    this.phaseIndex = 0;
    this.nextFrame = 0;
    this.sendingRecordId = 0;
    this.records.set([]);
    this.frames.set([]);
    this.flights.set([]);
    this.focusing.set(false);
    this.connection.set('online');
    this.recorderAction.set(null);
    this.started.set(this.running());
    if (this.running()) this.waitForNextPhase(timing.introHold);
  }
}
