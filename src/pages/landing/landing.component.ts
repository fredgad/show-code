import { Location, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  ViewChild,
  afterNextRender,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SITE_LANGUAGES } from '@features/lang';
import { OverflowMarqueeComponent } from '../../features/overflow-marquee';
import { AuthService, LangService, SiteThemeService } from '@shared/services';
import { SiteAnalyticsService } from '../../shared/services/site-analytics.service';
import { HeaderComponent } from '@widgets/header';
import { asapScheduler, from, observeOn } from 'rxjs';
import { HERO_CAPTIONS, LANDING_COPY } from './landing.copy';
import { compactFilmMedia, prepareLandingFilm, showcaseVisibility } from './landing-films';
import { PresentationDialogComponent } from './presentation-dialog.component';
import { TransferDemoComponent } from './transfer-demo/transfer-demo.component';
import { RecorderDemoHomeComponent } from './recorder-demo/recorder-demo-home.component';
import { RECORDER_DEMO_COPY } from './recorder-demo/recorder-demo.copy';
import {
  RecorderDemoFilm,
  RecorderDemoScene,
  bindRecorderDemo,
  recorderDemoFilm,
  recorderDemoPlaysFilm,
  tunnelPlaybackRate
} from './recorder-demo/recorder-demo.timeline';

const openingVideoTimeoutMs = 8_000;

@Component({
  selector: 'org-landing',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    HeaderComponent,
    OverflowMarqueeComponent,
    PresentationDialogComponent,
    RecorderDemoHomeComponent,
    TransferDemoComponent
  ],
  templateUrl: './landing.component.html',
  styleUrls: [
    './landing.component.scss', './landing-sections.scss', './landing-hero.scss', './landing-recorder.scss',
    './recorder-demo/recorder-demo-scenes.scss'
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent {
  private readonly langService = inject(LangService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly zone = inject(NgZone);
  private readonly analytics = inject(SiteAnalyticsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly recordingSeconds = signal(0);
  private refreshDemo?: (retryFilm?: boolean) => void;

  @ViewChild('hero') private hero!: ElementRef<HTMLElement>;
  @ViewChild('tunnelFilm') private tunnelFilm!: ElementRef<HTMLVideoElement>;
  @ViewChild('documentFilm') private documentFilm!: ElementRef<HTMLVideoElement>;
  @ViewChild('waterfrontFilm') private waterfrontFilm!: ElementRef<HTMLVideoElement>;
  @ViewChild('recorderFrame') private recorderFrame!: ElementRef<HTMLCanvasElement>;
  @ViewChild('recorderShowcase') private recorderShowcase!: ElementRef<HTMLElement>;
  @ViewChild('volumeDownKey') private volumeDownKey!: ElementRef<HTMLElement>;
  @ViewChild('shortcutStroke') private shortcutStroke!: ElementRef<SVGPathElement>;
  @ViewChild('presentationTrigger') private presentationTrigger!: ElementRef<HTMLButtonElement>;

  public readonly auth = inject(AuthService);
  public readonly siteTheme = inject(SiteThemeService);
  public readonly lang = this.langService.getLang$i;
  public readonly copy = computed(() => LANDING_COPY[this.lang()]);
  public readonly compactFilmMedia = compactFilmMedia;
  public readonly presentationOpener = signal<HTMLElement | null>(null);
  public readonly expandedFaq = signal<number | null>(null);
  public readonly loadDocumentPoster = signal(false);
  public readonly loadWaterfrontPoster = signal(false);
  public readonly filmVisible = signal(false);
  public readonly demoReady = signal(false);
  public readonly demoPlaying = signal(false);
  public readonly demoMotionAllowed = signal(false);
  public readonly demoPaused = signal(false);
  public readonly demoAction = computed(() => {
    const { play, pause, resume } = this.copy().hero;
    if (!this.demoMotionAllowed()) return play;
    return this.demoPaused() ? resume : pause;
  });
  public readonly recorderDemoCopy = computed(() => RECORDER_DEMO_COPY[this.lang()]);
  public readonly heroCaptions = HERO_CAPTIONS;
  public readonly recorderDemoScene = signal<RecorderDemoScene>('locked');
  public readonly recorderLabelsPaused = computed(() =>
    !this.demoPlaying() || this.recorderDemoScene() === 'locked' || this.recorderDemoScene() === 'verifiable-home'
  );
  public readonly recorderFilm = computed(() => recorderDemoFilm(this.recorderDemoScene()));
  public readonly recorderEmergency = computed(() => this.recorderFilm() === 'tunnel');
  public readonly recorderDocument = computed(() => this.recorderFilm() === 'document');
  public readonly recorderSignedDocument = computed(() => {
    const scene = this.recorderDemoScene();
    return scene === 'gesture-request' || scene === 'gesture-sample' || scene === 'gesture-response';
  });
  public readonly activeHeroCaption = computed(() => this.recorderSignedDocument() ? 'gesture' : this.recorderFilm());
  public readonly recorderPreparing = computed(() => !recorderDemoPlaysFilm(this.recorderDemoScene()));
  public readonly recorderTimer = computed(() => {
    const elapsed = this.recordingSeconds();
    const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const seconds = (elapsed % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  });
  public readonly androidDownloadUrl = '/assets/downloads/e-stream.apk';

  public readonly languageTag = computed(() => SITE_LANGUAGES.find(language => language.id === this.lang())?.tag ?? 'en');
  public readonly presentationCopy = computed(() => {
    const copy = this.copy().deck;
    return { ...copy, title: copy.title.replace('E-stream', () => this.siteTheme.brandName()) };
  });
  public readonly articleUrl = computed(() => `https://soyuz.app/read/e-stream?lang=${this.languageTag()}`);

  constructor() {
    const previousTitle = this.title.getTitle();
    const previousDescription = this.meta.getTag('name="description"')?.content;
    effect(() => {
      this.title.setTitle(this.copy().title.replace('E-stream', () => this.siteTheme.brandName()));
      this.meta.updateTag({ name: 'description', content: this.copy().description });
    });
    this.destroyRef.onDestroy(() => {
      this.title.setTitle(previousTitle);
      if (previousDescription === undefined) {
        this.meta.removeTag('name="description"');
      } else {
        this.meta.updateTag({ name: 'description', content: previousDescription });
      }
    });

    afterNextRender(() => {
      // Restore a deep link before the hero observer can start an offscreen movie.
      const fragment = this.route.snapshot.fragment;
      if (fragment && this.hero.nativeElement.getBoundingClientRect().bottom > 0) {
        this.host.nativeElement.ownerDocument.getElementById(fragment)?.scrollIntoView({ behavior: 'instant' });
      }
      const films: Record<RecorderDemoFilm, HTMLVideoElement> = {
        tunnel: this.tunnelFilm.nativeElement,
        document: this.documentFilm.nativeElement,
        waterfront: this.waterfrontFilm.nativeElement
      };
      const canvas = this.recorderFrame.nativeElement;
      for (const key of Object.keys(films) as RecorderDemoFilm[]) {
        this.bindRecorderPreview(films[key], canvas, key);
      }
      this.zone.runOutsideAngular(() => this.bindShortcutLine());
      this.bindDemoPlayback(films, canvas, this.recorderShowcase.nativeElement);
      from(this.siteTheme.initialize()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        const stopTracking = this.zone.runOutsideAngular(() => this.analytics.trackLanding(this.host.nativeElement));
        this.destroyRef.onDestroy(stopTracking);
      });
      this.route.fragment.pipe(observeOn(asapScheduler), takeUntilDestroyed(this.destroyRef)).subscribe(fragment => {
        if (fragment === 'presentation') {
          const trigger = this.presentationTrigger.nativeElement;
          trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
          this.presentationOpener.set(trigger);
        }
      });
    });
  }

  public sectionHref(fragment: string): string {
    const url = this.router.createUrlTree([], { relativeTo: this.route, queryParamsHandling: 'preserve', fragment });
    return this.location.prepareExternalUrl(this.router.serializeUrl(url));
  }

  public toggleDemo(): void {
    this.demoPaused.update(paused => this.demoMotionAllowed() && !paused);
    this.refreshDemo?.(true);
  }

  public toggleFaq(index: number): void {
    this.expandedFaq.update(expanded => (expanded === index ? null : index));
  }

  private bindRecorderPreview(
    film: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    clip: RecorderDemoFilm
  ): void {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      return;
    }

    const requestFrame = film.requestVideoFrameCallback?.bind(film) ?? window.requestAnimationFrame.bind(window);
    const cancelFrame = film.cancelVideoFrameCallback?.bind(film) ?? window.cancelAnimationFrame.bind(window);
    const camera = canvas.parentElement;
    const isDocument = clip === 'document';
    const useCameraAspect = clip !== 'waterfront';
    const cropPosition = clip === 'waterfront' ? 0 : .9;
    const isActive = () => this.recorderFilm() === clip && !this.recorderPreparing();
    let frameId: number | undefined;

    const draw = () => {
      frameId = undefined;
      if (!isActive()) return;
      if (film.readyState >= film.HAVE_CURRENT_DATA) {
        const height = useCameraAspect && camera?.clientWidth && camera.clientHeight
          ? Math.round(canvas.width * camera.clientHeight / camera.clientWidth)
          : 920;
        if (canvas.height !== height) canvas.height = height;
        const ratio = canvas.width / canvas.height;
        const cropWidth = Math.min(film.videoWidth, film.videoHeight * ratio);
        const cropHeight = Math.min(film.videoHeight, film.videoWidth / ratio);
        const left = (film.videoWidth - cropWidth) * cropPosition;
        const top = isDocument ? (film.videoHeight - cropHeight) * .7 : (film.videoHeight - cropHeight) / 2;
        context.drawImage(film, left, top, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
        if (canvas.hidden) {
          canvas.hidden = false;
        }
      }

      frameId = film.paused || film.ended ? undefined : requestFrame(draw);
    };
    const start = () => {
      if (frameId === undefined) {
        draw();
      }
    };
    const stop = () => {
      if (frameId !== undefined) {
        cancelFrame(frameId);
        frameId = undefined;
      }
    };
    const showPlaceholder = () => {
      stop();
      if (isActive()) canvas.hidden = true;
    };

    this.zone.runOutsideAngular(() => {
      film.addEventListener('playing', start);
      film.addEventListener('pause', stop);
      film.addEventListener('error', showPlaceholder);
    });
    this.destroyRef.onDestroy(() => {
      stop();
      film.removeEventListener('playing', start);
      film.removeEventListener('pause', stop);
      film.removeEventListener('error', showPlaceholder);
    });
  }

  private bindShortcutLine(): void {
    const path = this.shortcutStroke.nativeElement;
    const svg = path.ownerSVGElement!;
    const key = this.volumeDownKey.nativeElement;
    const draw = () => {
      const box = svg.getBoundingClientRect();
      const button = key.getBoundingClientRect();
      const x = button.left + button.width / 2 - box.left;
      const y = button.top + button.height / 2 - box.top;
      path.setAttribute('d', `M ${x} ${y} L ${box.width} 1 H 0`);
    };
    draw();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(draw);
    resize?.observe(svg.parentElement!);
    resize?.observe(this.recorderShowcase.nativeElement);
    window.addEventListener('resize', draw);
    this.destroyRef.onDestroy(() => {
      resize?.disconnect();
      window.removeEventListener('resize', draw);
    });
  }

  private bindDemoPlayback(
    films: Record<RecorderDemoFilm, HTMLVideoElement>,
    canvas: HTMLCanvasElement,
    showcase: HTMLElement
  ): void {
    const doc = films.tunnel.ownerDocument;
    const clips = Object.values(films);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
    const supportsObserver = 'IntersectionObserver' in window;
    let inView = !supportsObserver;
    let pageActive = true;
    let playbackRejected = false;
    let motionOptIn = false;
    let openingPending = true;
    let openingTimeout: number | undefined;
    let activeFilm: RecorderDemoFilm = 'tunnel';
    let film = films[activeFilm];
    film.defaultPlaybackRate = tunnelPlaybackRate;
    film.playbackRate = tunnelPlaybackRate;
    const timeline = bindRecorderDemo(this.hero.nativeElement, showcase, (scene, seconds) => {
      const nextFilm = recorderDemoFilm(scene);
      const switched = activeFilm !== nextFilm;
      const sceneChanged = this.recorderDemoScene() !== scene;
      const wasPreparing = this.recorderPreparing();
      if (switched) {
        film.pause();
        activeFilm = nextFilm;
        film = films[activeFilm];
        playbackRejected = false;
        canvas.hidden = true;
        if (film.readyState >= film.HAVE_METADATA) film.currentTime = 0;
      }
      this.zone.run(() => {
        if (nextFilm === 'document') this.loadDocumentPoster.set(true);
        if (nextFilm === 'waterfront') this.loadWaterfrontPoster.set(true);
        this.recorderDemoScene.set(scene);
        this.recordingSeconds.set(seconds);
        if (switched) this.filmVisible.set(false);
      });
      // The tap, guide and hand share the same decoded shot. Only the overlays change.
      const preloadCue = sceneChanged && (scene === 'emergency' || scene === 'gesture-response');
      if (switched || preloadCue || wasPreparing !== this.recorderPreparing()) refresh();
    });

    const clearOpeningTimeout = () => {
      window.clearTimeout(openingTimeout);
      openingTimeout = undefined;
    };
    const startOpening = () => {
      if (openingPending) {
        openingPending = false;
        refresh();
      }
    };

    const warmNextScene = () => {
      const scene = this.recorderDemoScene();
      if ((scene !== 'emergency' && scene !== 'gesture-response') || !this.demoPlaying() ||
          doc.hidden || connection?.saveData || film.paused) return;

      // Only spend bandwidth on the next scene once the playing range has enough headroom.
      const time = film.currentTime;
      const target = Math.min(film.duration, time + 3);
      const ranges = film.buffered;
      for (let i = 0; i < ranges.length; i++) {
        if (ranges.start(i) > time || ranges.end(i) < target) continue;
        const next = scene === 'emergency' ? 'document' : 'waterfront';
        const poster = next === 'document' ? this.loadDocumentPoster : this.loadWaterfrontPoster;
        if (!poster()) this.zone.run(() => poster.set(true));
        const constrained = ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
        // A completed download leaves even a slow link free for the upcoming chapter.
        if (!constrained || ranges.end(i) >= film.duration - 0.05) {
          prepareLandingFilm(films[next], next);
        }
        break;
      }
    };

    const refresh = (retryFilm = false) => {
      if (retryFilm && reducedMotion.matches && !this.demoMotionAllowed()) {
        motionOptIn = true;
      }
      const motionAllowed = !reducedMotion.matches || motionOptIn;
      const playing = motionAllowed && pageActive && inView && !doc.hidden && !this.demoPaused();
      const posterOnly = !motionAllowed || connection?.saveData === true;
      if (playing && posterOnly) openingPending = false;
      this.zone.run(() => {
        this.demoMotionAllowed.set(motionAllowed);
        this.demoPlaying.set(playing);
        if (posterOnly) this.filmVisible.set(false);
      });
      this.zone.runOutsideAngular(() => {
        if (playing && openingPending) {
          openingTimeout ??= window.setTimeout(startOpening, openingVideoTimeoutMs);
        } else {
          clearOpeningTimeout();
        }
        timeline.setPlaying(playing && !openingPending);
      });

      if (posterOnly) canvas.hidden = true;
      if (posterOnly || !playing) {
        film.pause();
        return;
      }

      prepareLandingFilm(film, activeFilm);
      warmNextScene();
      if (film.error) {
        if (!retryFilm) return;
        film.load();
      }
      if (this.recorderPreparing()) return;

      if (film.readyState >= film.HAVE_CURRENT_DATA && !film.seeking) {
        const sceneTime = Math.min(timeline.filmElapsed / 1000, film.duration);
        if (Math.abs(film.currentTime - sceneTime) > .12) film.currentTime = sceneTime;
      }

      if (retryFilm) playbackRejected = false;
      if (film.paused && !film.ended && !playbackRejected) {
        const playingFilm = film;
        void playingFilm.play().catch((error: DOMException) => {
          if (playingFilm === film && error.name !== 'AbortError') {
            playbackRejected = true;
            startOpening();
          }
        });
      }
    };
    const refreshVisibility = () => refresh();
    const onProgress = (event: Event) => {
      if (event.currentTarget === film) warmNextScene();
    };
    const onCanPlay = (event: Event) => {
      if (event.currentTarget === film) refresh();
    };
    const onPlaying = (event: Event) => {
      if (event.currentTarget !== film || film.paused) return;
      this.zone.run(() => this.filmVisible.set(true));
      startOpening();
    };
    const onFilmError = (event: Event) => {
      if (event.currentTarget !== film) return;
      this.zone.run(() => this.filmVisible.set(false));
      startOpening();
    };
    const onMotionPreferenceChange = () => {
      motionOptIn = false;
      refresh();
    };
    const onPageHide = () => {
      pageActive = false;
      refresh();
    };
    const onPageShow = () => {
      pageActive = true;
      refresh();
    };

    const observer = supportsObserver
      ? new IntersectionObserver(
          ([entry]) => {
            inView = entry.isIntersecting && entry.intersectionRatio >= showcaseVisibility;
            refresh();
          },
          { threshold: showcaseVisibility }
        )
      : undefined;

    observer?.observe(showcase);
    doc.addEventListener('visibilitychange', refreshVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    reducedMotion.addEventListener('change', onMotionPreferenceChange);
    connection?.addEventListener('change', refreshVisibility);
    for (const clip of clips) {
      clip.defaultMuted = true;
      clip.muted = true;
      clip.playsInline = true;
      clip.addEventListener('progress', onProgress);
      clip.addEventListener('canplay', onCanPlay);
      clip.addEventListener('playing', onPlaying);
      clip.addEventListener('error', onFilmError);
    }
    this.refreshDemo = refresh;
    refresh();
    this.zone.run(() => this.demoReady.set(true));

    this.destroyRef.onDestroy(() => {
      clearOpeningTimeout();
      timeline.setPlaying(false);
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', refreshVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      reducedMotion.removeEventListener('change', onMotionPreferenceChange);
      connection?.removeEventListener('change', refreshVisibility);
      for (const clip of clips) {
        clip.removeEventListener('progress', onProgress);
        clip.removeEventListener('canplay', onCanPlay);
        clip.removeEventListener('playing', onPlaying);
        clip.removeEventListener('error', onFilmError);
        clip.pause();
      }
    });
  }
}
