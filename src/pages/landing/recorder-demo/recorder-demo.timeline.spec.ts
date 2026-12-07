import { bindRecorderDemo, recorderDemoFilm, recorderDemoPlaysFilm } from './recorder-demo.timeline';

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

  it('draws the SOS line before revealing the text and replays both on the next loop', () => {
    const showcase = document.createElement('div');
    const timeline = bindRecorderDemo(document.createElement('section'), showcase, jest.fn());
    const cue = () => ['line', 'text'].map(part => Number(showcase.style.getPropertyValue('--demo-shortcut-' + part)));
    timeline.setPlaying(true);
    drawAt(0);
    drawAt(180);
    expect(cue()).toEqual([0, 0]);
    drawAt(500);
    expect(cue()).toEqual([0.5, 0]);
    drawAt(820);
    expect(cue()).toEqual([1, 0]);
    drawAt(1_060);
    expect(cue()).toEqual([1, 0.5]);
    timeline.setPlaying(false);
    drawAt(2_060);
    timeline.setPlaying(true);
    drawAt(3_060);
    expect(cue()).toEqual([1, 0.5]);
    drawAt(3_300);
    expect(cue()).toEqual([1, 1]);
    drawAt(4_520);
    expect(showcase.style.getPropertyValue('--demo-volume-press')).toBe('0');
    expect(cue()).toEqual([1, 1]);
    drawAt(40_612);
    expect(cue()).toEqual([0, 0]);
    drawAt(41_112);
    expect(cue()).toEqual([0.5, 0]);
  });

  it('runs the SOS, document and waterfront scenes on one clock without video playback', () => {
    const hero = document.createElement('section');
    const showcase = document.createElement('div');
    const update = jest.fn();
    const timeline = bindRecorderDemo(hero, showcase, update);
    const opacity = () => Number(hero.style.getPropertyValue('--demo-scene-fade'));
    const cameraCover = () => Number(showcase.style.getPropertyValue('--demo-camera-cover') || '1');
    timeline.setPlaying(true);

    drawAt(0);
    expect(opacity()).toBe(0);
    expect(showcase.style.getPropertyValue('--demo-lock-opacity')).toBe('1');
    drawAt(2_500);
    expect(showcase.style.getPropertyValue('--demo-volume-press')).toBe('1');
    for (const pressAt of [2_520, 2_860, 3_200]) {
      drawAt(pressAt);
      expect(showcase.style.getPropertyValue('--demo-volume-press')).toBe('0');
    }
    expect(update).not.toHaveBeenCalled();
    drawAt(3_750);
    expect(timeline.filmElapsed).toBe(3_000);
    drawAt(6_000);
    expect(opacity()).toBe(0);
    expect(update).toHaveBeenLastCalledWith('emergency', 2);
    drawAt(6_903);
    expect(opacity()).toBe(0.5);
    drawAt(7_328);
    expect(opacity()).toBe(1);
    expect(update).toHaveBeenLastCalledWith('verifiable-home', 0);
    drawAt(7_928);
    expect(opacity()).toBe(0.5);
    expect(timeline.filmElapsed).toBe(0);
    drawAt(8_428);
    expect(opacity()).toBe(0);
    expect(cameraCover()).toBe(1);
    expect(recorderDemoPlaysFilm('verifiable-home')).toBe(false);
    drawAt(12_798);
    expect(timeline.filmElapsed).toBe(0);
    expect(opacity()).toBe(0);
    expect(recorderDemoPlaysFilm('verifiable-loading')).toBe(false);
    drawAt(13_228);
    expect(timeline.filmElapsed).toBe(0);
    expect(opacity()).toBe(0);
    expect(cameraCover()).toBe(1);
    drawAt(13_728);
    expect(timeline.filmElapsed).toBe(500);
    expect(cameraCover()).toBe(0.5);
    drawAt(14_228);
    expect(timeline.filmElapsed).toBe(1_000);
    expect(cameraCover()).toBe(0);
    drawAt(20_245);
    expect(timeline.filmElapsed).toBe(7_017);
    expect(opacity()).toBe(0);
    drawAt(20_270);
    expect(timeline.filmElapsed).toBe(7_042);
    expect(hero.style.getPropertyValue('--demo-gesture-tap')).toBe('0');
    drawAt(20_614);
    expect(hero.style.getPropertyValue('--demo-gesture-tap')).toBe('0.5');
    drawAt(20_958);
    expect(timeline.filmElapsed).toBe(7_730);
    expect(showcase.style.getPropertyValue('--demo-gesture-frame')).toBe('0% 0%');
    expect(opacity()).toBe(0);
    drawAt(24_478);
    expect(timeline.filmElapsed).toBe(11_250);
    expect(cameraCover()).toBe(0);
    drawAt(25_478);
    expect(timeline.filmElapsed).toBe(12_250);
    drawAt(30_495);
    expect(timeline.filmElapsed).toBe(17_267);
    expect(opacity()).toBe(0.5);
    drawAt(30_920);
    expect(opacity()).toBe(1);
    expect(timeline.filmElapsed).toBe(0);
    drawAt(32_020);
    expect(opacity()).toBe(0);
    drawAt(38_187);
    expect(timeline.filmElapsed).toBe(7_267);
    expect(opacity()).toBe(0.5);
    drawAt(38_612);
    expect(timeline.filmElapsed).toBe(0);
    expect(opacity()).toBe(1);
    drawAt(39_712);
    expect(opacity()).toBe(0);

    expect(update.mock.calls).toEqual([
      ['emergency', 0], ['emergency', 2], ['emergency', 3], ['verifiable-home', 0],
      ['verifiable-loading', 0], ['verifiable-recording', 0], ['verifiable-recording', 1],
      ['verifiable-recording', 7], ['gesture-request', 7], ['gesture-sample', 7],
      ['gesture-response', 11], ['gesture-response', 12], ['gesture-response', 17],
      ['waterfront-recording', 0], ['waterfront-recording', 1],
      ['waterfront-recording', 7], ['locked', 0]
    ]);
    drawAt(45_940);
    expect(cameraCover()).toBe(1);
  });

  it('keeps one film and a continuous timecode through signing, both passes of the guide and the hand', () => {
    const showcase = document.createElement('div');
    const update = jest.fn();
    const timeline = bindRecorderDemo(document.createElement('section'), showcase, update);
    const tile = () => showcase.style.getPropertyValue('--demo-gesture-frame');
    for (const scene of ['verifiable-recording', 'gesture-request', 'gesture-sample', 'gesture-response'] as const) {
      expect(recorderDemoFilm(scene)).toBe('document');
      expect(recorderDemoPlaysFilm(scene)).toBe(true);
    }
    timeline.setPlaying(true);
    drawAt(0);
    drawAt(20_958 + 8 * 40);
    expect(tile()).toBe('0% 20%');
    expect(showcase.style.getPropertyValue('--demo-gesture-opacity')).toBe('1');
    timeline.setPlaying(false);
    drawAt(40_000);
    timeline.setPlaying(true);
    drawAt(50_000);
    expect(tile()).toBe('0% 20%');
    expect(timeline.filmElapsed).toBe(8_050);
    drawAt(50_000 + (44 - 8) * 40);
    expect(tile()).toBe('0% 0%');
    drawAt(50_000 + (88 - 8) * 40 - 1);
    expect(update).toHaveBeenLastCalledWith('gesture-sample', 11);
    expect(timeline.filmElapsed).toBe(11_249);
    drawAt(50_000 + (88 - 8) * 40);
    expect(update).toHaveBeenLastCalledWith('gesture-response', 11);
    expect(timeline.filmElapsed).toBe(11_250);
  });

  it('continues from the same point after a pause during a scene fade', () => {
    const hero = document.createElement('section');
    const update = jest.fn();
    const timeline = bindRecorderDemo(hero, document.createElement('div'), update);
    const opacity = () => Number(hero.style.getPropertyValue('--demo-scene-fade'));
    timeline.setPlaying(true);
    drawAt(0);
    drawAt(6_903);
    expect(opacity()).toBe(0.5);
    timeline.setPlaying(false);
    expect(frames.size).toBe(0);

    timeline.setPlaying(true);
    drawAt(10_000);
    expect(opacity()).toBe(0.5);
    expect(timeline.filmElapsed).toBeCloseTo(5_522.4);
    drawAt(10_425);
    expect(opacity()).toBe(1);
    expect(update).toHaveBeenLastCalledWith('verifiable-home', 0);
  });
});
