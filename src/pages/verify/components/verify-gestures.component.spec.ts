import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createHash, webcrypto } from 'node:crypto';
import { CaptureGestureEventI, EvidenceRecordI, LangEnum, LangTextI } from '@shared/interfaces';
import { EvidenceService, LangService } from '@shared/services';
import { HeaderComponent } from '@widgets/header';
import { VerifyComponent } from './verify.component';
import { VerifyGesturesComponent } from './verify-gestures.component';

const gesture: CaptureGestureEventI = {
  id: 'event-1',
  gesture: { id: 'right-arc-v1', imageSha256: 'a'.repeat(64), mirror: true, instruction: { ru: 'Проведите рукой по дуге' } },
  issuedAt: '2026-12-02T10:00:00Z', displayAcknowledgedAt: '2026-12-02T10:00:01Z',
  requestVideoOffsetMs: 0, receivedVideoOffsetMs: 350, displayVideoOffsetMs: 450, reviewStartMs: 450, reviewEndMs: 4000,
};

describe('gesture review on the verification page', () => {
  const originalCreate = URL.createObjectURL, originalRevoke = URL.revokeObjectURL;
  const originalSubtle = Object.getOwnPropertyDescriptor(crypto, 'subtle');
  const create = jest.fn((_blob: Blob) => 'blob:gesture-fixture');
  const revoke = jest.fn();
  const file = new File(['video'], 'original.mp4', { type: 'video/mp4' });

  beforeEach(() => {
    create.mockClear();
    revoke.mockClear();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    Object.defineProperty(crypto, 'subtle', { configurable: true, value: {
      digest: (algorithm: string, bytes: ArrayBuffer) => webcrypto.subtle.digest(algorithm, Buffer.from(new Uint8Array(bytes))),
    } });
    TestBed.configureTestingModule({
      imports: [VerifyComponent, VerifyGesturesComponent],
      providers: [
        { provide: LangService, useValue: { resolveText: (text: LangTextI) => text[LangEnum.RUS], getLang$i: () => LangEnum.RUS } },
        { provide: EvidenceService, useValue: {} },
      ]
    }).overrideComponent(VerifyComponent, { remove: { imports: [HeaderComponent] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    if (originalSubtle) Object.defineProperty(crypto, 'subtle', originalSubtle);
    else Reflect.deleteProperty(crypto, 'subtle');
  });

  it('opens with the standard disclosure, seeks to display time only, and releases the player on close', () => {
    const fixture = TestBed.createComponent(VerifyComponent);
    fixture.componentInstance.gestureVideoFile = file;
    fixture.componentInstance.verifyResult = {
      ok: true, status: 'valid', matchedBy: 'hash', reason: null,
      evidence: { gestureChallenges: [gesture], signing: { signatureValid: true } } as EvidenceRecordI,
    };
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const details = Array.from(host.querySelectorAll('details')).find(d => d.querySelector('summary')?.textContent?.includes('Усиленная проверка'))!;
    expect(details.classList.contains('verify-disclosure')).toBe(true);
    expect(details.querySelector('summary svg')).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.querySelector('video')).toBeNull();
    expect(create).not.toHaveBeenCalled();
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    const video = details.querySelector('video')!;
    video.play = jest.fn().mockResolvedValue(undefined);
    expect(create).toHaveBeenCalledWith(file);
    expect(details.querySelectorAll('button')).toHaveLength(1);
    const button = details.querySelector('button')!;
    expect(button.textContent).toContain('Время показа задания · 0:00.4');
    button.click();
    fixture.detectChanges();
    expect(video.currentTime).toBe(.45);
    expect(video.play).toHaveBeenCalled();
    const image = details.querySelector<HTMLImageElement>('.sample img')!;
    expect(image.src).toContain(gesture.gesture.imageSha256 + '.webp?loop=1');
    expect(image.classList.contains('mirror')).toBe(true);
    video.currentTime = 4;
    video.dispatchEvent(new Event('seeked'));
    fixture.detectChanges();
    expect(details.querySelector('.sample')).toBeNull();
    details.open = false;
    details.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    expect(details.querySelector('video')).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:gesture-fixture');
  });

  it('distinguishes the actual display at zero, a clipped gesture, and missing timing', () => {
    const fixture = TestBed.createComponent(VerifyGesturesComponent);
    fixture.componentRef.setInput('file', file);
    fixture.componentRef.setInput('events', [
      { ...gesture, displayVideoOffsetMs: 0 }, { ...gesture, id: 'clip', displayVideoOffsetMs: null, reviewStartMs: 0 },
      { ...gesture, id: 'missing', displayVideoOffsetMs: null, reviewStartMs: null },
      { ...gesture, id: 'omitted', displayVideoOffsetMs: undefined, reviewStartMs: undefined },
    ]);
    fixture.componentRef.setInput('language', 'ru');
    fixture.detectChanges();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('article');
    expect(rows[0].querySelector('button')!.textContent).toContain('Время показа задания · 0:00.0');
    expect(rows[1].querySelector('button')!.textContent).toContain('Фрагмент жеста · 0:00.0');
    expect(rows[2].querySelector('button')).toBeNull();
    expect(rows[2].textContent).toContain('нет метки показа');
    expect(rows[3].querySelector('button')).toBeNull();
    fixture.destroy();
  });

  it('opens the signed two-frame WebP from a package and falls back on a mismatched image', async () => {
    const original = Buffer.from('UklGRogAAABXRUJQVlA4WAoAAAACAAAAAQAAAQAAQU5JTQYAAAD/////AgBBTk1GKgAAAAAAAAAAAAEAAAEAACgAAAJWUDhMEQAAAC8BQAAAB1CF6leh/4GI6H8AAEFOTUYqAAAAAAAAAAAAAQAAAQAAKAAAAFZQOEwRAAAALwFAAAAHUP0qVKH/gYjofwAA', 'base64');
    const hash = createHash('sha256').update(original).digest('hex');
    const originalBytes = Uint8Array.from(original).buffer;
    const packed = new Blob([originalBytes], { type: 'image/webp' });
    packed.arrayBuffer = async () => originalBytes.slice(0);
    const fixture = TestBed.createComponent(VerifyGesturesComponent);
    fixture.componentRef.setInput('file', file);
    fixture.componentRef.setInput('events', [{ ...gesture, gesture: { ...gesture.gesture, imageSha256: hash } }, { ...gesture, id: 'mismatch' }]);
    fixture.componentRef.setInput('packageSample', () => packed);
    const ready = new Promise<Blob>(resolve => create.mockImplementationOnce(() => 'blob:video')
      .mockImplementationOnce(bytes => { resolve(bytes); return 'blob:sample'; }));
    fixture.detectChanges();
    const preview = await ready;
    // Reading the preview also allows the digest check for the second event to complete.
    const bytes: ArrayBuffer = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(preview);
    });
    const offset = original.indexOf('ANIM') + 12;
    expect(original.readUInt16LE(offset)).toBe(2);
    const looped = Buffer.from(bytes);
    expect(looped.readUInt16LE(offset)).toBe(0);
    looped.writeUInt16LE(2, offset);
    expect(looped.equals(original)).toBe(true);
    fixture.detectChanges();
    const images = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('.reference');
    expect(images[0].src).toBe('blob:sample');
    expect(images[1].src).toContain(gesture.gesture.imageSha256 + '.webp?loop=1');
    fixture.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:sample');
  });
});
