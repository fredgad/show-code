import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { LangTextI } from '@shared/interfaces';
import { LangService } from '@shared/services';
import { PERMISSIONS_SETTINGS_TEXT, SETTINGS_SECTIONS } from '../settings.text';
import { SettingsHeadingComponent } from './settings-heading.component';

type BrowserPermission = 'camera' | 'microphone' | 'geolocation';
type Access = PermissionState | 'unsupported' | 'unknown' | 'checking';

@Component({
  selector: 'org-permissions-settings',
  standalone: true,
  imports: [SettingsHeadingComponent],
  templateUrl: './permissions-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PermissionsSettingsComponent implements OnInit {
  private readonly language = inject(LangService);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly title = SETTINGS_SECTIONS.permissions.title;
  readonly copy = PERMISSIONS_SETTINGS_TEXT;
  readonly permissions = ['camera', 'microphone', 'geolocation'] as const;
  readonly status = signal<Record<BrowserPermission, Access>>({ camera: 'checking', microphone: 'checking', geolocation: 'checking' });
  readonly busy = signal<BrowserPermission | 'refresh' | null>(null);
  readonly failed = signal<BrowserPermission | null>(null);

  ngOnInit(): void {
    void this.refresh();
  }

  text(label: LangTextI): string {
    return this.language.resolveText(label);
  }

  @HostListener('window:focus')
  async refresh(): Promise<void> {
    if (!this.browser || this.busy()) return;

    this.busy.set('refresh');
    this.failed.set(null);
    const [camera, microphone, geolocation] = await Promise.all(this.permissions.map(name => this.read(name)));
    this.status.set({ camera, microphone, geolocation });
    this.busy.set(null);
  }

  async request(name: BrowserPermission): Promise<void> {
    const navigator = this.document.defaultView?.navigator;
    if (!navigator || this.busy() || !this.canRequest(this.status()[name])) return;

    this.busy.set(name);
    this.failed.set(null);
    try {
      if (name === 'geolocation') {
        await new Promise<void>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(() => resolve(), reject, { timeout: 8000 })
        );
      } else {
        const constraints = name === 'camera' ? { video: true } : { audio: true };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        for (const track of stream.getTracks()) track.stop();
      }
      this.status.update(status => ({ ...status, [name]: 'granted' }));
    } catch {
      const access = await this.read(name);
      this.status.update(status => ({ ...status, [name]: access }));
      if (access !== 'denied') this.failed.set(name);
    } finally {
      this.busy.set(null);
    }
  }

  canRequest(access: Access): boolean {
    return access === 'prompt' || access === 'granted' || access === 'unknown';
  }

  private async read(name: BrowserPermission): Promise<Access> {
    const window = this.document.defaultView;
    if (!window?.isSecureContext) return 'unsupported';

    const navigator = window.navigator;
    const supported = name === 'geolocation' ? navigator.geolocation : navigator.mediaDevices?.getUserMedia;
    if (!supported) return 'unsupported';
    if (!navigator.permissions?.query) return 'unknown';

    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state;
    } catch {
      return 'unknown';
    }
  }
}
