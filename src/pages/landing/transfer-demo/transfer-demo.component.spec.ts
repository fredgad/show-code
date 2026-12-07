import { TestBed } from '@angular/core/testing';
import { LangEnum } from '@shared/interfaces';
import { LANDING_COPY } from '../landing.copy';
import { TransferDemoComponent } from './transfer-demo.component';

describe('Transfer demo server receipts', () => {
  it('keeps receiving until Stop and archives the recording on the first arrival after Start', () => {
    const originalMedia = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} });
    const fixture = TestBed.createComponent(TransferDemoComponent);
    try {
      fixture.componentRef.setInput('copy', LANDING_COPY[LangEnum.RUS].how);
      fixture.detectChanges();
      const demo = fixture.componentInstance;
      demo.reducedMotion.set(true);
      const step = () => { demo.togglePlayback(); fixture.detectChanges(); };
      const card = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.record-card');

      const serverList = fixture.nativeElement.querySelector('.receiver [role="list"]') as HTMLElement;
      expect(card()).toBeNull();
      const idleKey = fixture.nativeElement.querySelector('.record-key.idle');
      expect(idleKey).not.toBeNull();
      step();
      expect(fixture.nativeElement.querySelector('.phone-record[data-action="press-start"] .idle')).toBe(idleKey);
      expect(fixture.nativeElement.querySelector('.source-state').textContent.trim()).toBe(demo.copy.readyToRecord);
      expect(demo.frames()).toEqual([]);
      step();
      expect(fixture.nativeElement.querySelector('.phone-record[data-action="start"] .active')).not.toBeNull();
      expect(demo.frames()).toEqual([1, 0]);
      expect(card()).toBeNull();
      step();
      const firstCard = card()!;
      const chunks = () => Array.from(firstCard.querySelectorAll<HTMLElement>('.record-chunk'), chunk => Number(chunk.style.getPropertyValue('--frame')));
      expect(serverList.contains(firstCard)).toBe(true);
      expect(chunks()).toEqual([0]);
      expect(firstCard.querySelector('.record-chunk + .chunk-wait')).not.toBeNull();
      for (let i = 1; i < 3; i++) step();
      expect(chunks()).toEqual([0, 1, 2]);
      step();
      expect(demo.connection()).toBe('offline');
      expect(firstCard.querySelector('.record-state')?.textContent?.trim()).toBe('Ожидание');
      expect(firstCard.querySelector('.record-chunk + .chunk-wait')).not.toBeNull();
      for (let i = 0; i < 3; i++) step();
      expect(chunks()).toEqual([0, 1, 2]);
      step();
      expect(demo.connection()).toBe('restored');
      expect(demo.frames()).toEqual([7, 6, 5, 4, 3]);
      expect(firstCard.querySelector('.record-coverage')).toBeNull();

      step();
      expect(demo.records()[0].frames).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect(chunks()).toEqual([0, 1, 2, 3, 4, 5, 0]);
      expect(demo.connection()).toBe('online');
      expect(demo.frames()).toEqual([8, 7]);
      expect(fixture.nativeElement.querySelector('.archive-state').textContent.trim()).toBe(demo.copy.received);
      step();
      expect(demo.records()[0].frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(demo.frames()).toEqual([9, 8]);
      expect(fixture.nativeElement.querySelector('.archive-state').textContent.trim()).toBe(demo.copy.backlogReceived + '.');
      expect(firstCard.querySelector('.chunk-wait')).not.toBeNull();
      expect(firstCard.querySelector('.record-coverage')).toBeNull();
      step();
      expect(demo.records()[0]).toEqual({ id: 1, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8], phase: 'receiving' });
      expect(demo.frames()).toEqual([10, 9]);
      expect(fixture.nativeElement.querySelector('.record-key.active')).not.toBeNull();
      step();
      const pressedKey = fixture.nativeElement.querySelector('.phone-record[data-action="press-stop"] .active');
      expect(pressedKey).not.toBeNull();
      expect(demo.frames()).toEqual([10, 9]);
      expect(fixture.nativeElement.querySelector('.source-state').textContent.trim()).toBe(demo.copy.online);
      step();
      expect(demo.frames()).toEqual([11, 10, 9]);
      expect(demo.records()[0].frames).toHaveLength(9);
      expect(fixture.nativeElement.querySelector('.phone-record[data-action="press-stop"] .active')).toBe(pressedKey);
      expect(fixture.nativeElement.querySelectorAll('.queue .thumbnail')).toHaveLength(3);
      expect(fixture.nativeElement.querySelector('.source-state').textContent.trim()).toBe(demo.copy.online);
      expect(demo.records()[0].phase).toBe('receiving');
      expect(firstCard.querySelector('.chunk-wait')).not.toBeNull();
      step();
      expect(fixture.nativeElement.querySelectorAll('.queue .thumbnail')).toHaveLength(0);
      expect(fixture.nativeElement.querySelector('.source-state').textContent.trim()).toBe('Запись остановлена');
      expect(fixture.nativeElement.querySelector('.record-key.idle svg')).not.toBeNull();
      expect(firstCard.querySelector('.chunk-wait')).toBeNull();
      const coverage = firstCard.querySelector('.record-coverage');
      expect(coverage?.textContent?.trim()).toBe(demo.copy.allParts);
      expect(firstCard.querySelector('.record-verified')).toBeNull();
      step();
      const verified = firstCard.querySelector('.record-verified');
      expect(verified?.textContent?.trim()).toBe(demo.copy.verifiable);
      expect(firstCard.querySelector('.record-coverage')).toBe(coverage);
      expect(coverage!.compareDocumentPosition(verified!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(firstCard.querySelector('.record-cover')).not.toBeNull();
      step();
      expect(fixture.nativeElement.querySelector('.phone-record[data-action="press-start"] .idle svg')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.source-state').textContent.trim()).toBe(demo.copy.stopped);
      expect(demo.frames()).toEqual([]);
      expect(demo.records()[0].phase).toBe('ready');
      step();
      expect(fixture.nativeElement.querySelector('.phone-record[data-action="start"] .active')).not.toBeNull();
      expect(demo.frames()).toEqual([13, 12]);
      expect(demo.records().length).toBe(1);
      step();
      const cards = fixture.nativeElement.querySelectorAll('.record-card');
      expect(cards[1]).toBe(firstCard);
      expect(cards[1].querySelector('.record-coverage')).toBe(coverage);
      expect(cards[1].querySelector('.record-verified')).toBe(verified);
      expect(demo.records().map(({ id, frames, phase }) => [id, frames.length, phase])).toEqual([
        [2, 1, 'receiving'], [1, demo.partsPerRecording, 'ready']
      ]);
      for (let id = 3; id <= 5; id++) {
        for (let phase = 0; demo.records()[0].id < id && phase < 20; phase++) step();
        const visible = Array.from(serverList.querySelectorAll<HTMLElement>('[role="listitem"]:not([hidden]):not([aria-hidden="true"])'));
        expect(visible.map(row => row.getAttribute('aria-label'))).toEqual(
          [id, id - 1, id - 2].map(number => demo.copy.recording + ' ' + number)
        );
        expect(visible.map(row => row.getAttribute('data-phase'))).toEqual(['receiving', 'ready', 'ready']);
        expect(serverList.children.length).toBe(Math.min(id, 4));
      }
    } finally {
      fixture.destroy();
      window.matchMedia = originalMedia;
    }
  });
});
