import { bindRecorderDemo } from './recorder-demo.timeline';

describe('Recorder demo timeline', () => {
  let frames: Map<number, FrameRequestCallback>;
  let lastId: number;

  const drawAt = (timestamp: number) => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(callback => callback(timestamp));
  };

  beforeEach(() => {
    frames = new Map();
    lastId = 0;
    const browser: Window = window;
    jest.spyOn(browser, 'requestAnimationFrame').mockImplementation(callback => {
      frames.set(++lastId, callback);
      return lastId;
    });
    jest.spyOn(browser, 'cancelAnimationFrame').mockImplementation(id => { frames.delete(id); });
  });

  afterEach(() => jest.restoreAllMocks());

  it('runs the lock, SOS, and verifiable scenes on one clock without video playback', () => {
    const showcase = document.createElement('div');
    const update = jest.fn();
    const setPlaying = bindRecorderDemo(showcase, update);
    setPlaying(true);

    drawAt(0);
    expect(showcase.style.getPropertyValue('--demo-lock-opacity')).toBe('1');
    drawAt(110);
    expect(showcase.style.getPropertyValue('--demo-volume-press')).toBe('0');
    drawAt(1_095);
    drawAt(2_095);
    drawAt(7_300);
    drawAt(14_150);
    drawAt(15_150);
    drawAt(16_150);
    drawAt(21_100);

    expect(update.mock.calls).toEqual([
      ['emergency', 0], ['emergency', 1], ['verifiable-home', 0],
      ['verifiable-loading', 0], ['verifiable-recording', 0], ['verifiable-recording', 1], ['locked', 0]
    ]);
  });

  it('continues from the same point after a pause without advancing through the lock screen', () => {
    const update = jest.fn();
    const setPlaying = bindRecorderDemo(document.createElement('div'), update);
    setPlaying(true);
    drawAt(0);
    drawAt(400);
    setPlaying(false);
    expect(frames.size).toBe(0);

    setPlaying(true);
    drawAt(10_000);
    expect(update).not.toHaveBeenCalled();
    drawAt(10_695);
    expect(update).toHaveBeenCalledWith('emergency', 0);
  });
});
