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
import { AuthService, LangService, SiteThemeService } from '@shared/services';
import { SiteAnalyticsService } from '../../shared/services/site-analytics.service';
import { HeaderComponent } from '@widgets/header';
import { asapScheduler, observeOn } from 'rxjs';
import { LANDING_COPY } from './landing.copy';
import { PresentationDialogComponent } from './presentation-dialog.component';
import { TransferDemoComponent } from './transfer-demo/transfer-demo.component';
import { RecorderDemoHomeComponent } from './recorder-demo/recorder-demo-home.component';
import { RECORDER_DEMO_COPY } from './recorder-demo/recorder-demo.copy';
import { RecorderDemoScene, bindRecorderDemo } from './recorder-demo/recorder-demo.timeline';

@Component({
  selector: 'org-landing',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    HeaderComponent,
    PresentationDialogComponent,
    RecorderDemoHomeComponent,
    TransferDemoComponent
  ],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss', './landing-sections.scss', './landing-hero.scss', './landing-recorder.scss'],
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

  @ViewChild('heroFilm') private heroFilm!: ElementRef<HTMLVideoElement>;
  @ViewChild('recorderFrame') private recorderFrame!: ElementRef<HTMLCanvasElement>;
  @ViewChild('recorderShowcase') private recorderShowcase!: ElementRef<HTMLElement>;
  @ViewChild(PresentationDialogComponent) private presentation!: PresentationDialogComponent;
  @ViewChild('presentationTrigger') private presentationTrigger!: ElementRef<HTMLButtonElement>;

  public readonly auth = inject(AuthService);
  public readonly siteTheme = inject(SiteThemeService);
  public readonly lang = this.langService.getLang$i;
  public readonly copy = computed(() => LANDING_COPY[this.lang()]);
  public readonly expandedFaq = signal<number | null>(null);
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
  public readonly recorderDemoScene = signal<RecorderDemoScene>('locked');
  public readonly recorderEmergency = computed(() => {
    const scene = this.recorderDemoScene();
    return scene === 'locked' || scene === 'emergency';
  });
  public readonly recorderPreparing = computed(() => {
    const scene = this.recorderDemoScene();
    return scene === 'verifiable-home' || scene === 'verifiable-loading';
  });
  public readonly recorderTimer = computed(() => {
    const elapsed = this.recordingSeconds();
    const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const seconds = (elapsed % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  });
  public readonly androidDownloadUrl = '/assets/downloads/e-stream.apk';

  public readonly languageTag = computed(() => SITE_LANGUAGES.find(language => language.id === this.lang())?.tag ?? 'en');
  public readonly articleUrl = computed(() => `https://soyuz.app/read/e-stream?lang=${this.languageTag()}`);

  constructor() {
    const previousTitle = this.title.getTitle();
    const previousDescription = this.meta.getTag('name="description"')?.content;
    effect(() => {
      this.title.setTitle(this.copy().title);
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
      const film = this.heroFilm.nativeElement;
      const canvas = this.recorderFrame.nativeElement;
      this.bindRecorderPreview(film, canvas);
      this.bindDemoPlayback(film, canvas, this.recorderShowcase.nativeElement);
      const stopTracking = this.zone.runOutsideAngular(() => this.analytics.trackLanding(this.host.nativeElement));
      this.destroyRef.onDestroy(stopTracking);
      this.route.fragment.pipe(observeOn(asapScheduler), takeUntilDestroyed(this.destroyRef)).subscribe(fragment => {
        if (fragment === 'presentation') {
          const trigger = this.presentationTrigger.nativeElement;
          trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
          this.presentation.open(trigger);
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

  private bindRecorderPreview(film: HTMLVideoElement, canvas: HTMLCanvasElement): void {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      return;
    }

    const requestFrame = film.requestVideoFrameCallback?.bind(film) ?? window.requestAnimationFrame.bind(window);
    const cancelFrame = film.cancelVideoFrameCallback?.bind(film) ?? window.cancelAnimationFrame.bind(window);
    const ratio = canvas.width / canvas.height;
    let frameId: number | undefined;

    const draw = () => {
      if (film.readyState >= film.HAVE_CURRENT_DATA) {
        const width = Math.min(film.videoWidth, film.videoHeight * ratio);
        const height = Math.min(film.videoHeight, film.videoWidth / ratio);
        context.drawImage(film, 0, (film.videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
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
      canvas.hidden = true;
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

  private bindDemoPlayback(film: HTMLVideoElement, canvas: HTMLCanvasElement, showcase: HTMLElement): void {
    const doc = film.ownerDocument;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const supportsObserver = 'IntersectionObserver' in window;
    let inView = !supportsObserver;
    let pageActive = true;
    let playbackRejected = false;
    let motionOptIn = false;
    const setDemoPlaying = bindRecorderDemo(showcase, (scene, seconds) => {
      this.zone.run(() => {
        this.recorderDemoScene.set(scene);
        this.recordingSeconds.set(seconds);
      });
    });
    film.defaultMuted = true;
    film.muted = true;
    film.playsInline = true;

    const refresh = (retryFilm = false) => {
      if (retryFilm && reducedMotion.matches && !this.demoMotionAllowed()) {
        motionOptIn = true;
      }
      const motionAllowed = !reducedMotion.matches || motionOptIn;
      const playing = motionAllowed && pageActive && inView && !doc.hidden && !this.demoPaused();
      const posterOnly = !motionAllowed || connection?.saveData === true;
      this.zone.run(() => {
        this.demoMotionAllowed.set(motionAllowed);
        this.demoPlaying.set(playing);
        if (posterOnly) this.filmVisible.set(false);
      });
      this.zone.runOutsideAngular(() => setDemoPlaying(playing));

      if (posterOnly) canvas.hidden = true;
      if (posterOnly || !playing) {
        film.pause();
        return;
      }

      if (film.error) {
        if (!retryFilm) return;
        film.load();
      }

      if (!film.hasAttribute('src')) {
        film.preload = 'auto';
        film.src = 'assets/landing/moment.mp4';
      }

      if (retryFilm) playbackRejected = false;
      if (film.paused && !playbackRejected) {
        void film.play().catch((error: DOMException) => {
          playbackRejected = error.name !== 'AbortError';
        });
      }
    };
    const refreshVisibility = () => refresh();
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
            inView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
            refresh();
          },
          { threshold: 0.2 }
        )
      : undefined;

    observer?.observe(showcase);
    doc.addEventListener('visibilitychange', refreshVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    reducedMotion.addEventListener('change', onMotionPreferenceChange);
    connection?.addEventListener('change', refreshVisibility);
    film.addEventListener('canplay', refreshVisibility);
    this.refreshDemo = refresh;
    refresh();
    this.zone.run(() => this.demoReady.set(true));

    this.destroyRef.onDestroy(() => {
      setDemoPlaying(false);
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', refreshVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      reducedMotion.removeEventListener('change', onMotionPreferenceChange);
      connection?.removeEventListener('change', refreshVisibility);
      film.removeEventListener('canplay', refreshVisibility);
      film.pause();
    });
  }
}
