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
  inject,
  signal
} from '@angular/core';
import type { LandingTransferCopy } from '../landing.copy';

type Connection = 'online' | 'offline' | 'restored';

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
const timing = {
  startHold: 1050,
  frameInterval: 1450,
  approach: 300,
  focus: 155,
  refillGap: 240,
  refillGlide: 650,
  refillDeparture: 950,
  disconnectLead: 120,
  reconnectNotice: 345,
  singleFlight: 1320,
  backlogFlight: 1130,
  backlogGap: 64,
  receipt: 350
};
const offlineAdditions = queueDepths.length - initialFrames.length;
const backlogTailDelay = (queueDepths.length - 1) * timing.backlogGap;
// Refill from the left once the tail of the batch has moved toward the right edge.
const batchRefillDelay = backlogTailDelay + timing.backlogFlight * .35;
const refillGlide = Math.max(timing.refillGlide, timing.approach + timing.refillGap);
const refillDeparture = Math.max(
  timing.refillDeparture,
  refillGlide,
  backlogTailDelay + timing.backlogFlight - batchRefillDelay + 100
);
const frameInterval = Math.max(
  timing.frameInterval,
  timing.singleFlight + timing.disconnectLead,
  timing.approach * 2,
  timing.approach + timing.reconnectNotice + batchRefillDelay
);
// Fit the connection notice and batch launch between two frame arrivals.
const lastOfflineHold = frameInterval - timing.reconnectNotice - batchRefillDelay;
const visibleThreshold = 0.3;

@Component({
  selector: 'section[orgTransferDemo]',
  standalone: true,
  templateUrl: './transfer-demo.component.html',
  styleUrl: './transfer-demo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransferDemoComponent {
  @Input({ required: true }) public copy!: LandingTransferCopy;

  @ViewChild('stage', { static: true }) private stage!: ElementRef<HTMLElement>;
  @ViewChild('queue', { static: true }) private queue!: ElementRef<HTMLElement>;
  @ViewChild('receiver', { static: true }) private receiver!: ElementRef<HTMLElement>;
  @ViewChild('receiverSlot', { static: true }) private receiverSlot!: ElementRef<HTMLElement>;
  @ViewChild('receiverLights', { static: true }) private receiverLights!: ElementRef<HTMLElement>;
  @ViewChildren('delivery') private deliveries!: QueryList<ElementRef<HTMLElement>>;

  public readonly spriteFrames = 6;
  public readonly queueDepths = queueDepths;
  public readonly frames = signal(initialFrames);
  public readonly flights = signal<Flight[]>([]);
  public readonly connection = signal<Connection>('online');
  public readonly receipt = signal<'part' | 'backlog' | null>(null);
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
  private nextFrame = initialFrames.length;
  private phaseIndex = 0;
  private clock?: Animation;

  private readonly phases = [
    { duration: frameInterval, change: (startTime?: number) => this.send(false, startTime) },
    { duration: frameInterval, change: (startTime?: number) => this.send(false, startTime) },
    { duration: frameInterval - timing.disconnectLead, change: (startTime?: number) => this.send(false, startTime) },
    { duration: timing.disconnectLead, change: () => this.connection.set('offline') },
    ...Array.from({ length: offlineAdditions }, (_, index) => ({
      duration: index === offlineAdditions - 1 ? lastOfflineHold : frameInterval,
      change: () => this.captureFrame()
    })),
    { duration: timing.reconnectNotice, change: () => this.connection.set('restored') },
    { duration: batchRefillDelay + refillDeparture, change: (startTime?: number) => this.send(true, startTime) }
  ];

  constructor() {
    afterNextRender(() => this.bindPlayback());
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
    const applyMotionPreference = () => {
      this.reducedMotion.set(motionPreference.matches || typeof stage.animate !== 'function');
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
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      if (stage.clientWidth === width && stage.clientHeight === height) return;
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (this.started()) this.zone.run(() => this.reset());
    });
    resize?.observe(stage);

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
        this.waitForNextPhase(timing.startHold);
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

  private captureFrame(): void {
    this.renderFrames([this.nextFrame++, ...this.frames()], this.flights());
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
      // New frames are prepended, so the first one to move fills the front slot.
      const delay = (arrivalCount - 1 - index) * timing.refillGap;
      if (arrivalCount > 1 && delay === 0) {
        this.animate(tile, [
          { ...start, easing: 'cubic-bezier(.15,.4,.35,.95)' },
          {
            transform: transformAt(target.depth * .9),
            opacity: 1,
            offset: timing.approach / refillGlide,
            easing: 'cubic-bezier(.2,.08,.34,1)'
          },
          finish
        ], { duration: refillGlide, fill: 'backwards' }, startTime);
        continue;
      }

      const mergeOffset = timing.approach / duration;
      if (mergeOffset === 1) {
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

  private send(backlog: boolean, startTime?: number): void {
    const frames = this.frames();
    const queue = this.queue.nativeElement;
    const tiles = Array.from(queue.children).reverse();
    const next = backlog
      ? initialFrames.map(() => this.nextFrame++).reverse()
      : [this.nextFrame++, ...frames.slice(0, -1)];
    if (this.reducedMotion()) {
      this.frames.set(next);
      if (backlog) this.connection.set('online');
      this.receipt.set(backlog ? 'backlog' : 'part');
      return;
    }

    const stage = this.stage.nativeElement;
    const stageRect = stage.getBoundingClientRect();
    const queueRect = queue.getBoundingClientRect();
    const receiver = this.receiver.nativeElement.getBoundingClientRect();
    const slot = this.receiverSlot.nativeElement.getBoundingClientRect();
    const stageLeft = stageRect.left + stage.clientLeft;
    const stageTop = stageRect.top + stage.clientTop;
    const flights = tiles.slice(0, backlog ? tiles.length : 1).map((tile, index) => {
      const pose = this.readPose(tile);
      const size = getComputedStyle(tile);
      return {
        ...pose,
        frame: frames[frames.length - 1 - index],
        left: pose.left + queueRect.left - stageLeft,
        top: pose.top + queueRect.top - stageTop,
        width: Number.parseFloat(size.width),
        height: Number.parseFloat(size.height)
      };
    });

    this.renderFrames(backlog ? [] : next, flights, frameInterval, startTime);
    const lead = flights[0];
    const launch: Pose = {
      left: Math.min(queueRect.right - stageLeft + lead.width * .12, stage.clientWidth - lead.width / 2 - 5),
      top: lead.top,
      transform: 'scale(1)'
    };
    const flightMotions = this.deliveries.map(({ nativeElement }, index) => {
      const flight = flights[index];
      const slotTop = slot.top - stageTop;
      const faceHeight = receiver.bottom - slot.bottom;
      const entryScale = Math.min(.58, slot.width * .55 / flight.width);
      const entry: Pose = {
        left: slot.left + slot.width / 2 - stageLeft + (index - (flights.length - 1) / 2) * 4,
        top: slotTop - flight.height * entryScale / 2,
        transform: `scale(${entryScale})`
      };
      const opening: Pose = {
        ...entry,
        top: slotTop + slot.height / 2,
        transform: `scale(${entryScale * .8})`
      };
      const inside = {
        ...opening,
        top: slot.bottom - stageTop + faceHeight / 2,
        transform: `scale(${Math.min(entryScale * .65, faceHeight * .72 / flight.height)})`
      };
      const flattenAt = backlog ? .51 : .28;
      const route: Keyframe[] = [
        { transform: this.poseTransform(flight, flight), offset: 0 },
        { transform: this.poseTransform(launch, flight), offset: flattenAt },
        { transform: this.poseTransform(entry, flight), offset: .73 },
        { transform: this.poseTransform(opening, flight), offset: .86 },
        { transform: this.poseTransform(inside, flight), offset: 1 }
      ];
      if (index > 0) {
        route.splice(1, 0, { transform: this.poseTransform(lead, flight), offset: .36 });
      }
      return this.animate(nativeElement, route, {
        duration: backlog ? timing.backlogFlight : timing.singleFlight,
        delay: index * timing.backlogGap,
        fill: 'both',
        easing: 'cubic-bezier(.34,.04,.4,1)'
      }, startTime);
    });

    if (backlog) {
      const refill = this.animate(queue, [], { duration: batchRefillDelay }, startTime);
      refill.finished.then(() => {
        if (this.disposed || this.frames().length) return;
        this.connection.set('online');
        const arrivalTime = typeof refill.startTime === 'number' ? refill.startTime + batchRefillDelay : undefined;
        this.renderFrames(next, this.flights(), timing.approach, arrivalTime);
      }, () => {});
    }

    Promise.all(flightMotions.map(motion => motion.finished)).then(() => {
      if (this.disposed || this.flights() !== flights) return;
      this.flights.set([]);
      this.receipt.set(backlog ? 'backlog' : 'part');
      this.animate(this.receiverLights.nativeElement, [
        { opacity: 1, filter: 'brightness(2) drop-shadow(0 0 3px #9ef5d8)' },
        { opacity: .58, filter: 'none' }
      ], { duration: timing.receipt, easing: 'ease-out' });
    }, () => {});
  }

  private clearMotions(): void {
    this.clock = undefined;
    for (const motion of this.motions) motion.cancel();
    this.motions.clear();
  }

  private reset(): void {
    this.clearMotions();
    this.phaseIndex = 0;
    this.nextFrame = initialFrames.length;
    this.frames.set(initialFrames);
    this.flights.set([]);
    this.focusing.set(false);
    this.connection.set('online');
    this.receipt.set(null);
    this.started.set(this.running());
    if (this.running()) this.waitForNextPhase(timing.startHold);
  }
}
