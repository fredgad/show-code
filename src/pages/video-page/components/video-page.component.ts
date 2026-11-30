import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  PLATFORM_ID,
  Signal,
  ViewChild,
  WritableSignal,
  computed,
  inject,
  signal
} from '@angular/core';
import { HeaderComponent } from '@widgets/header';
import { TextDirective } from '@shared/directives';
import { LangTextI } from '@shared/interfaces';
import { LangService, RecordingUploadService } from '@shared/services';
import { BrowserCaptureOutbox, browserCaptureOwner, type BrowserUploadProblem, type BrowserUploadProgress } from '../browser-capture-outbox';
import { BrowserSegmentRecorder, findBrowserCaptureMimeType, type BrowserCaptureSegment } from '../browser-segment-recorder';

type RecorderState =
  | 'preparing'
  | 'ready'
  | 'recording'
  | 'stopping'
  | 'uploading'
  | 'saved'
  | 'partial'
  | 'local-ready'
  | 'camera-error'
  | 'upload-error'
  | 'unsupported';

type RecorderError = 'permission' | 'missing' | 'busy' | 'secure-context' | 'unsupported' | 'unknown' | null;
type UploadError = BrowserUploadProblem | 'local-file' | 'storage' | null;

const STATE_TEXT: Record<RecorderState, LangTextI> = {
  preparing: { ENG: 'Preparing the camera', ESP: 'Preparando la cámara', RUS: 'Подготавливаем камеру' },
  ready: { ENG: 'Ready to record', ESP: 'Lista para grabar', RUS: 'Готово к записи' },
  recording: { ENG: 'Recording in progress', ESP: 'Grabación en curso', RUS: 'Идёт запись' },
  stopping: { ENG: 'Finalizing the recording', ESP: 'Finalizando la grabación', RUS: 'Завершаем запись' },
  uploading: { ENG: 'Sending to the server', ESP: 'Enviando al servidor', RUS: 'Отправляем на сервер' },
  saved: {
    ENG: 'Received by the server · Processing', RUS: 'Принято сервером · Обработка', ESP: 'Recibido por el servidor · En proceso',
    EST: 'Server võttis vastu · Töötlemine', ARM: 'Սերվերն ընդունել է · Մշակվում է'
  },
  partial: {
    ENG: 'Available parts received', RUS: 'Доступные фрагменты приняты', ESP: 'Fragmentos disponibles recibidos',
    EST: 'Saadaolevad osad vastu võetud', ARM: 'Հասանելի հատվածներն ընդունվել են'
  },
  'local-ready': {
    ENG: 'Ready to download', RUS: 'Готово к скачиванию', ESP: 'Lista para descargar',
    EST: 'Allalaadimiseks valmis', ARM: 'Պատրաստ է ներբեռնման'
  },
  'camera-error': { ENG: 'Camera unavailable', ESP: 'Cámara no disponible', RUS: 'Камера недоступна' },
  'upload-error': {
    ENG: 'Recording created, upload failed',
    ESP: 'Grabación creada, carga fallida',
    RUS: 'Запись создана, отправка не удалась'
  },
  unsupported: { ENG: 'Recording is not supported', ESP: 'La grabación no es compatible', RUS: 'Запись не поддерживается' }
};

const ERROR_TEXT: Record<Exclude<RecorderError, null>, LangTextI> = {
  permission: {
    ENG: 'Allow access to the camera and microphone in the browser settings.',
    ESP: 'Permite el acceso a la cámara y al micrófono en los ajustes del navegador.',
    RUS: 'Разрешите доступ к камере и микрофону в настройках браузера.'
  },
  missing: {
    ENG: 'No available camera was found on this device.',
    ESP: 'No se encontró una cámara disponible en este dispositivo.',
    RUS: 'На этом устройстве не найдена доступная камера.'
  },
  busy: {
    ENG: 'The camera is being used by another application.',
    ESP: 'Otra aplicación está utilizando la cámara.',
    RUS: 'Камера занята другим приложением.'
  },
  'secure-context': {
    ENG: 'Camera access requires HTTPS or localhost.',
    ESP: 'El acceso a la cámara requiere HTTPS o localhost.',
    RUS: 'Для доступа к камере нужен HTTPS или localhost.'
  },
  unsupported: {
    ENG: 'This browser cannot create video recordings. Try a current version of Safari, Chrome or Firefox.',
    ESP: 'Este navegador no puede crear grabaciones. Prueba una versión actual de Safari, Chrome o Firefox.',
    RUS: 'Этот браузер не умеет создавать видеозаписи. Откройте страницу в актуальном Safari, Chrome или Firefox.'
  },
  unknown: {
    ENG: 'The camera could not be started. Check its permissions and try again.',
    ESP: 'No se pudo iniciar la cámara. Comprueba los permisos e inténtalo de nuevo.',
    RUS: 'Не удалось запустить камеру. Проверьте разрешения и повторите попытку.'
  }
};

const UPLOAD_ERROR_TEXT: Record<Exclude<UploadError, null>, LangTextI> = {
  'endpoint-missing': {
    ENG: 'The recording service is unavailable. Pending parts are stored in this browser.',
    RUS: 'Сервис записи недоступен. Фрагменты, ожидающие отправки, сохранены в браузере.',
    ESP: 'El servicio de grabación no está disponible. Los fragmentos pendientes se guardaron en este navegador.',
    EST: 'Salvestusteenus pole saadaval. Ootel osad on brauserisse salvestatud.',
    ARM: 'Ձայնագրման ծառայությունն անհասանելի է։ Սպասող հատվածները պահված են դիտարկիչում։'
  },
  network: {
    ENG: 'The connection was interrupted. Pending parts will be sent when you return to the recorder with a connection.',
    RUS: 'Связь прервалась. Ожидающие фрагменты будут отправлены, когда вы откроете регистратор при доступной сети.',
    ESP: 'Se interrumpió la conexión. Los fragmentos pendientes se enviarán al volver a la grabadora con conexión.',
    EST: 'Ühendus katkes. Ootel osad saadetakse, kui avad salvesti uuesti võrguühendusega.',
    ARM: 'Կապն ընդհատվել է։ Սպասող հատվածները կուղարկվեն, երբ նորից բացեք ձայնագրիչը կապի առկայությամբ։'
  },
  rejected: {
    ENG: 'The server rejected the upload. You can download the pending parts.',
    RUS: 'Сервер отклонил отправку. Ожидающие фрагменты можно скачать.',
    ESP: 'El servidor rechazó la carga. Puedes descargar los fragmentos pendientes.',
    EST: 'Server lükkas üleslaadimise tagasi. Ootel osad saab alla laadida.',
    ARM: 'Սերվերը մերժել է վերբեռնումը։ Կարող եք ներբեռնել սպասող հատվածները։'
  },
  account: {
    ENG: 'Sign in to the account that started this recording to resume uploading.',
    RUS: 'Войдите в аккаунт, из которого начали запись, чтобы продолжить отправку.',
    ESP: 'Inicia sesión en la cuenta que comenzó la grabación para reanudar la carga.',
    EST: 'Üleslaadimise jätkamiseks logi sisse salvestust alustanud kontoga.',
    ARM: 'Ուղարկումը շարունակելու համար մուտք գործեք ձայնագրությունը սկսած հաշվով։'
  },
  limit: {
    ENG: 'The account has reached its recording limit. You can download the pending parts.',
    RUS: 'Достигнут лимит записи аккаунта. Ожидающие фрагменты можно скачать.',
    ESP: 'La cuenta alcanzó el límite de grabación. Puedes descargar los fragmentos pendientes.',
    EST: 'Konto salvestuslimiit on täis. Ootel osad saab alla laadida.',
    ARM: 'Հաշվի ձայնագրման սահմանաչափը սպառվել է։ Կարող եք ներբեռնել սպասող հատվածները։'
  },
  'local-file': {
    ENG: 'This local recording is ready to download.', RUS: 'Локальная запись готова к скачиванию.',
    ESP: 'La grabación local está lista para descargar.', EST: 'Kohalik salvestis on allalaadimiseks valmis.',
    ARM: 'Տեղային ձայնագրությունը պատրաստ է ներբեռնման։'
  },
  storage: {
    ENG: 'Browser storage is unavailable. Download the parts held in this tab before closing it.',
    RUS: 'Хранилище браузера недоступно. Скачайте фрагменты из этой вкладки перед закрытием.',
    ESP: 'El almacenamiento del navegador no está disponible. Descarga los fragmentos antes de cerrar esta pestaña.',
    EST: 'Brauseri salvestusruum pole saadaval. Laadi osad enne vahekaardi sulgemist alla.',
    ARM: 'Դիտարկիչի պահոցն անհասանելի է։ Ներբեռնեք հատվածները նախքան ներդիրը փակելը։'
  },
};

@Component({
  selector: 'org-video-page',
  standalone: true,
  imports: [CommonModule, HeaderComponent, TextDirective],
  templateUrl: './video-page.component.html',
  styleUrl: './video-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VideoPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('videoElement') private videoElement?: ElementRef<HTMLVideoElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly langService = inject(LangService);
  private readonly recordingUploadService = inject(RecordingUploadService);

  private mediaRecorder?: MediaRecorder;
  private mediaStream?: MediaStream;
  private videoDevices: MediaDeviceInfo[] = [];
  private currentDeviceIndex = 0;
  private recordedChunks: Blob[] = [];
  private outbox?: BrowserCaptureOutbox;
  private segmentedRecorder?: BrowserSegmentRecorder;
  private segmentWrites = Promise.resolve();
  private uploadTick?: number;
  private storageFailed = false;
  private captureInterrupted = false;
  private pendingEnd?: { at: number; interrupted: boolean };
  private downloadedThrough = -1;
  private currentMimeType = 'video/webm';
  private timerId?: number;
  private recordingStartedAt = 0;
  private recorderStopped?: () => void;
  private destroyed = false;

  public readonly state$i: WritableSignal<RecorderState> = signal('preparing');
  public readonly elapsedSeconds$i = signal(0);
  public readonly cameraCount$i = signal(0);
  public readonly currentDeviceLabel$i = signal('');
  public readonly isFrontFacing$i = signal(false);
  public readonly error$i: WritableSignal<RecorderError> = signal(null);
  public readonly uploadError$i: WritableSignal<UploadError> = signal(null);
  public readonly uploadProgress$i = signal<BrowserUploadProgress | null>(null);
  public readonly localCopies$i = signal<readonly Blob[]>([]);
  public readonly streamingUploadAvailable$i = signal(false);
  public readonly emergencyLabel$i = this.langService.textByLanguage({
    ENG: 'Emergency recording', RUS: 'Экстренная запись', ESP: 'Grabación de emergencia',
    EST: 'Hädaolukorra salvestus', ARM: 'Արտակարգ ձայնագրություն'
  });
  public readonly localLabel$i = this.langService.textByLanguage({
    ENG: 'Local recording', RUS: 'Локальная запись', ESP: 'Grabación local', EST: 'Kohalik salvestus', ARM: 'Տեղային ձայնագրություն'
  });
  public readonly recordingModeLabel$i = computed(() => this.streamingUploadAvailable$i() ? this.emergencyLabel$i() : this.localLabel$i());
  public readonly serverCaptureNote$i = this.langService.textByLanguage({
    ENG: 'Parts are sent during recording. Trusted contacts receive the finished recording.',
    RUS: 'Фрагменты отправляются во время съёмки. Доверенные контакты получат готовую запись.',
    ESP: 'Los fragmentos se envían durante la grabación. Tus contactos de confianza reciben la grabación final.',
    EST: 'Osad saadetakse salvestamise ajal. Usalduskontaktid saavad valmis salvestise.',
    ARM: 'Հատվածներն ուղարկվում են նկարահանման ընթացքում։ Վստահելի կոնտակտները ստանում են պատրաստ ձայնագրությունը։'
  });
  public readonly acceptedPartsLabel$i = this.langService.textByLanguage({
    ENG: 'Parts received by server', RUS: 'Фрагментов принято сервером', ESP: 'Fragmentos recibidos por el servidor',
    EST: 'Serveris vastu võetud osad', ARM: 'Սերվերի ընդունած հատվածները'
  });
  public readonly pendingUploadHint$i = computed(() => {
    const problem = this.uploadProgress$i()?.problem;
    return problem ? this.langService.resolveText(UPLOAD_ERROR_TEXT[problem]) : '';
  });

  public readonly statusText$i: Signal<string> = computed(() => this.langService.resolveText(STATE_TEXT[this.state$i()]));
  public readonly errorText$i: Signal<string> = computed(() => {
    const error = this.error$i();
    return error ? this.langService.resolveText(ERROR_TEXT[error]) : '';
  });
  public readonly timerText$i: Signal<string> = computed(() => this.formatDuration(this.elapsedSeconds$i()));
  public readonly uploadErrorText$i: Signal<string> = computed(() => {
    const error = this.uploadError$i();
    return error ? this.langService.resolveText(UPLOAD_ERROR_TEXT[error]) : '';
  });
  public readonly isRecording$i: Signal<boolean> = computed(() => this.state$i() === 'recording');
  public readonly isBusy$i: Signal<boolean> = computed(() => ['preparing', 'stopping', 'uploading'].includes(this.state$i()));
  public readonly canStart$i: Signal<boolean> = computed(() => ['ready', 'saved', 'partial'].includes(this.state$i()));
  public readonly canSwitchCamera$i: Signal<boolean> = computed(
    () => this.cameraCount$i() > 1 && this.canStart$i()
  );
  public readonly hasPendingRecording$i: Signal<boolean> = computed(() =>
    this.state$i() === 'upload-error' || this.state$i() === 'local-ready'
  );

  public readonly cameraFallback$i = this.langService.textByLanguage({
    ENG: 'Device camera',
    ESP: 'Cámara del dispositivo',
    RUS: 'Камера устройства'
  });

  public ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.prepareRecorder();
  }

  public async startRecording(): Promise<void> {
    if (!this.mediaStream || !this.canStart$i()) {
      return;
    }
    if (this.outbox && !this.canAccessOutbox()) {
      this.state$i.set('upload-error');
      return;
    }

    this.recordedChunks = [];
    this.localCopies$i.set([]);
    this.downloadedThrough = -1;
    this.error$i.set(null);
    this.uploadError$i.set(null);

    const mimeType = findBrowserCaptureMimeType();
    if (this.outbox && mimeType) {
      await this.startSegmentedRecording(this.outbox, this.mediaStream, mimeType);
      return;
    }

    try {
      const supportedMimeType = this.getSupportedMimeType();
      this.mediaRecorder = supportedMimeType
        ? new MediaRecorder(this.mediaStream, { mimeType: supportedMimeType })
        : new MediaRecorder(this.mediaStream);
      this.currentMimeType = this.mediaRecorder.mimeType || supportedMimeType || 'video/webm';

      this.mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };
      this.mediaRecorder.onerror = event => {
        console.error('MediaRecorder error:', event);
        if (this.state$i() === 'recording') {
          void this.stopRecording();
        }
      };
      this.mediaRecorder.onstop = () => {
        this.recorderStopped?.();
        this.recorderStopped = undefined;
      };

      this.mediaRecorder.start(1000);
      this.state$i.set('recording');
      this.startTimer();
    } catch (error) {
      console.error('Unable to start MediaRecorder:', error);
      this.state$i.set('unsupported');
      this.error$i.set('unsupported');
    }
  }

  public async stopRecording(interrupted = false): Promise<void> {
    if (this.segmentedRecorder && this.isRecording$i()) {
      await this.stopSegmentedRecording(this.segmentedRecorder, interrupted);
      return;
    }
    const recorder = this.mediaRecorder;
    if (!recorder || recorder.state === 'inactive' || !this.isRecording$i()) {
      return;
    }

    this.state$i.set('stopping');
    this.stopTimer();

    await new Promise<void>(resolve => {
      this.recorderStopped = resolve;
      try {
        recorder.requestData();
      } catch {
        // Some Safari versions flush the final data only from stop().
      }
      recorder.stop();
    });

    this.mediaRecorder = undefined;
    if (this.destroyed) return;
    const mimeType = this.recordedChunks.find(chunk => chunk.type)?.type || this.currentMimeType;
    const recording = new Blob(this.recordedChunks, { type: mimeType });
    this.recordedChunks = [];

    if (!recording.size) {
      this.state$i.set('camera-error');
      this.error$i.set('unknown');
      return;
    }

    this.localCopies$i.set([recording]);
    this.uploadError$i.set('local-file');
    this.state$i.set('local-ready');
  }

  public async retryUpload(): Promise<void> {
    if (!this.outbox?.pending || this.state$i() !== 'upload-error') return;
    this.state$i.set('uploading');
    if (this.pendingEnd && !await this.finishOutbox()) return;
    await this.flushPending(true);
  }

  public async discardPendingRecording(): Promise<void> {
    if (this.outbox && !this.canAccessOutbox()) return;
    try {
      if (this.outbox?.pending) await this.outbox.discard();
      this.localCopies$i.set([]);
      this.storageFailed = false;
      this.pendingEnd = undefined;
      this.uploadError$i.set(null);
      this.state$i.set('ready');
    } catch {
      this.uploadError$i.set('storage');
      this.state$i.set('upload-error');
    }
  }

  public async downloadPendingPart(): Promise<void> {
    if (!this.canAccessOutbox()) return;
    try {
      const part = await this.outbox?.nextPart(this.downloadedThrough) ?? await this.outbox?.nextPart();
      if (part) {
        this.downloadedThrough = part.sequence;
        this.downloadRecording(part.blob, part.sequence + 1);
      }
    } catch {
      this.uploadError$i.set('storage');
    }
  }

  public downloadRecording(recording: Blob, part?: number): void {
    if (this.outbox && !this.canAccessOutbox()) return;
    const objectUrl = URL.createObjectURL(recording);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = this.createFileName(recording.type, part);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }

  public async switchCamera(): Promise<void> {
    if (!this.canSwitchCamera$i()) {
      return;
    }

    this.currentDeviceIndex = (this.currentDeviceIndex + 1) % this.videoDevices.length;
    await this.initializeCamera(this.videoDevices[this.currentDeviceIndex].deviceId);
  }

  public async retryCamera(): Promise<void> {
    await this.initializeCamera();
  }

  public canDeactivate(): boolean {
    if (!this.hasUnsavedWork || !isPlatformBrowser(this.platformId)) {
      return true;
    }

    const message = this.outbox?.pending && !this.localCopies$i().length
      ? {
        ENG: 'Leave the recorder? Pending parts stored in this browser will be sent when you return.',
        RUS: 'Покинуть регистратор? Сохранённые в браузере фрагменты будут отправлены после возвращения.',
        ESP: '¿Salir de la grabadora? Los fragmentos guardados en el navegador se enviarán al volver.',
        EST: 'Kas lahkuda salvestist? Brauserisse salvestatud osad saadetakse naastes.',
        ARM: 'Դո՞ւրս գալ ձայնագրիչից։ Դիտարկիչում պահված հատվածները կուղարկվեն վերադառնալուց հետո։'
      }
      : {
        ENG: 'The recording has not been sent yet. Leave this page and lose it?',
        ESP: 'La grabación aún no se ha enviado. ¿Salir de esta página y perderla?',
        RUS: 'Запись ещё не отправлена. Покинуть страницу и потерять её?'
      };
    return window.confirm(this.langService.resolveText(message));
  }

  @HostListener('window:online')
  public onReconnect(): void { void this.flushPending(true); }

  @HostListener('window:storage', ['$event'])
  public onAccountChanged(event: StorageEvent): void {
    if (!this.outbox || (event.key !== 'token' && event.key !== null) || browserCaptureOwner() === this.outbox.ownerId) return;
    this.streamingUploadAvailable$i.set(false);
    if (this.segmentedRecorder && this.isRecording$i()) void this.stopRecording(true);
  }

  @HostListener('window:beforeunload', ['$event'])
  public preventUnsafeExit(event: BeforeUnloadEvent): void {
    if (!this.hasUnsavedWork) {
      return;
    }

    event.preventDefault();
    event.returnValue = '';
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.stopTimer();
    if (this.uploadTick !== undefined) window.clearInterval(this.uploadTick);
    this.recorderStopped?.();
    this.recorderStopped = undefined;

    if (this.mediaRecorder?.state !== 'inactive') {
      this.mediaRecorder?.stop();
    }

    const segmented = this.segmentedRecorder;
    if (segmented) {
      void segmented.stop().then(() => this.segmentWrites).finally(() => {
        segmented.dispose();
        this.stopMediaStream();
        void this.outbox?.close();
      });
    } else {
      this.stopMediaStream();
      void this.outbox?.close();
    }
  }

  private async prepareRecorder(): Promise<void> {
    const owner = browserCaptureOwner();
    if (owner) {
      try {
        const outbox = await BrowserCaptureOutbox.open(this.recordingUploadService, owner, progress => this.uploadProgress$i.set(progress));
        if (this.destroyed) {
          await outbox?.close();
          return;
        }
        this.outbox = outbox ?? undefined;
        this.streamingUploadAvailable$i.set(Boolean(outbox && findBrowserCaptureMimeType()));
        if (outbox) this.uploadTick = window.setInterval(() => void this.flushPending(), 4000);
        if (outbox?.pending) void outbox.flush();
      } catch (error) {
        console.warn('Unable to open recording storage:', error);
      }
    }
    await this.initializeCamera();
    if (this.destroyed) return;
    if (this.outbox?.pending) {
      this.state$i.set('uploading');
      await this.flushPending();
    } else if (this.outbox?.hasParts && this.state$i() === 'ready') {
      this.showStoppedProgress();
    }
  }

  private async startSegmentedRecording(outbox: BrowserCaptureOutbox, stream: MediaStream, mimeType: string): Promise<void> {
    this.state$i.set('preparing');
    this.storageFailed = false;
    this.captureInterrupted = false;
    this.pendingEnd = undefined;
    this.segmentWrites = Promise.resolve();
    let startedDraft = false;
    try {
      await outbox.begin(Date.now(), this.emergencyLabel$i());
      startedDraft = true;
      if (this.destroyed) return;
      if (!this.canAccessOutbox()) {
        this.state$i.set('upload-error');
        return;
      }
      this.segmentedRecorder = new BrowserSegmentRecorder(
        stream, mimeType, segment => this.queueSegment(segment), () => {
          this.captureInterrupted = true;
          void this.stopRecording();
        },
      );
      this.segmentedRecorder.start();
      this.state$i.set('recording');
      this.startTimer();
    } catch (error) {
      console.error('Unable to start browser capture:', error);
      this.segmentedRecorder?.dispose();
      this.segmentedRecorder = undefined;
      if (startedDraft) await outbox.discard().catch(() => undefined);
      this.state$i.set('camera-error');
      this.error$i.set('unknown');
    }
  }

  private queueSegment(segment: BrowserCaptureSegment): void {
    this.segmentWrites = this.segmentWrites.then(async () => {
      if (!this.outbox) return;
      try {
        if (this.storageFailed) throw new Error('browser_capture_storage_unavailable');
        await this.outbox.append(segment);
      } catch (error) {
        console.warn('Unable to persist browser fragment:', error);
        this.localCopies$i.update(parts => [...parts, segment.blob]);
        this.storageFailed = true;
        if (!this.destroyed && this.isRecording$i()) void this.stopRecording(true);
      }
    });
  }

  private async stopSegmentedRecording(recorder: BrowserSegmentRecorder, interrupted: boolean): Promise<void> {
    this.state$i.set('stopping');
    this.stopTimer();
    try {
      await recorder.stop();
      await this.segmentWrites;
      if (this.destroyed || !this.outbox) return;
      const hasMedia = this.outbox.hasParts || this.localCopies$i().length > 0;
      this.state$i.set('uploading');
      this.pendingEnd = { at: Date.now(), interrupted: interrupted || this.captureInterrupted || this.storageFailed };
      if (!await this.finishOutbox()) return;
      if (this.destroyed) return;
      if (!hasMedia) {
        this.state$i.set('camera-error');
        this.error$i.set('unknown');
        return;
      }
      this.showStoppedProgress();
    } catch (error) {
      console.warn('Could not retain browser recording completion:', error);
      this.uploadError$i.set('storage');
      this.state$i.set('upload-error');
    } finally {
      recorder.dispose();
      this.segmentedRecorder = undefined;
    }
  }

  private async finishOutbox(): Promise<boolean> {
    const end = this.pendingEnd;
    if (!end || !this.outbox) return false;
    try {
      await this.outbox.finish(end.at, end.interrupted);
      this.pendingEnd = undefined;
      return true;
    } catch (error) {
      console.warn('Could not retain browser recording completion:', error);
      this.uploadError$i.set('storage');
      this.state$i.set('upload-error');
      return false;
    }
  }

  private async flushPending(force = false): Promise<void> {
    if (!this.outbox || this.destroyed) return;
    await this.outbox.flush(force);
    if (!this.destroyed && ['uploading', 'upload-error'].includes(this.state$i()) && !this.segmentedRecorder) {
      this.showStoppedProgress();
    }
  }

  private showStoppedProgress(): void {
    const progress = this.uploadProgress$i();
    if (this.storageFailed || this.localCopies$i().length || progress?.problem) {
      this.uploadError$i.set(this.storageFailed ? 'storage' : progress?.problem ?? 'local-file');
      this.state$i.set('upload-error');
    } else if (progress && !progress.pending && progress.total > 0) {
      this.uploadError$i.set(null);
      this.state$i.set(progress.recovered ? 'partial' : 'saved');
    }
  }

  private canAccessOutbox(): boolean {
    if (this.outbox && browserCaptureOwner() === this.outbox.ownerId) return true;
    this.uploadError$i.set('account');
    return false;
  }

  private async initializeCamera(deviceId?: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || this.destroyed) {
      return;
    }

    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      this.state$i.set('camera-error');
      this.error$i.set('secure-context');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.state$i.set('unsupported');
      this.error$i.set('unsupported');
      return;
    }

    this.state$i.set('preparing');
    this.error$i.set(null);
    this.stopMediaStream();

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });

      if (this.destroyed) {
        this.stopMediaStream();
        return;
      }

      const video = this.videoElement?.nativeElement;
      if (video) {
        // The preview must never receive the microphone track, otherwise some
        // browsers can route captured audio back to the device speakers.
        video.srcObject = new MediaStream(this.mediaStream.getVideoTracks());
        video.defaultMuted = true;
        video.muted = true;
        video.volume = 0;
        await video.play().catch(() => undefined);
      }

      await this.refreshVideoDevices();
      const track = this.mediaStream.getVideoTracks()[0];
      const settings = track?.getSettings();
      const activeDeviceIndex = this.videoDevices.findIndex(camera => camera.deviceId === settings?.deviceId);
      if (activeDeviceIndex >= 0) {
        this.currentDeviceIndex = activeDeviceIndex;
      }

      this.currentDeviceLabel$i.set(track?.label || this.cameraFallback$i());
      this.isFrontFacing$i.set(settings?.facingMode === 'user');
      this.state$i.set('ready');
    } catch (error) {
      console.error('Unable to initialize camera:', error);
      this.stopMediaStream();
      this.state$i.set('camera-error');
      this.error$i.set(this.resolveCameraError(error));
    }
  }

  private async refreshVideoDevices(): Promise<void> {
    const devices = await navigator.mediaDevices.enumerateDevices();
    this.videoDevices = devices.filter(device => device.kind === 'videoinput');
    this.cameraCount$i.set(this.videoDevices.length);
  }

  private startTimer(): void {
    this.stopTimer();
    this.elapsedSeconds$i.set(0);
    this.recordingStartedAt = Date.now();
    this.timerId = window.setInterval(() => {
      this.elapsedSeconds$i.set(Math.floor((Date.now() - this.recordingStartedAt) / 1000));
    }, 250);
  }

  private stopTimer(): void {
    if (this.timerId !== undefined && isPlatformBrowser(this.platformId)) {
      window.clearInterval(this.timerId);
    }
    this.timerId = undefined;
  }

  private stopMediaStream(): void {
    this.mediaStream?.getTracks().forEach(track => track.stop());
    this.mediaStream = undefined;
    const video = this.videoElement?.nativeElement;
    if (video) {
      video.srcObject = null;
    }
  }

  private getSupportedMimeType(): string | undefined {
    const mimeTypes = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];

    return mimeTypes.find(type => MediaRecorder.isTypeSupported(type));
  }

  private createFileName(mimeType: string, part?: number): string {
    const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const suffix = part === undefined ? '' : `-${part}`;
    return `e-stream-${new Date().toISOString().replace(/[:.]/g, '-')}${suffix}.${extension}`;
  }

  private resolveCameraError(error: unknown): Exclude<RecorderError, null> {
    if (!(error instanceof DOMException)) {
      return 'unknown';
    }

    switch (error.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'permission';
      case 'NotFoundError':
      case 'OverconstrainedError':
        return 'missing';
      case 'NotReadableError':
      case 'AbortError':
        return 'busy';
      default:
        return 'unknown';
    }
  }

  private formatDuration(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const parts = [minutes, seconds].map(value => value.toString().padStart(2, '0'));

    return hours > 0 ? `${hours.toString().padStart(2, '0')}:${parts.join(':')}` : parts.join(':');
  }

  private get hasUnsavedWork(): boolean {
    return Boolean(this.outbox?.pending || this.localCopies$i().length) ||
      ['recording', 'stopping', 'uploading', 'upload-error'].includes(this.state$i());
  }
}
