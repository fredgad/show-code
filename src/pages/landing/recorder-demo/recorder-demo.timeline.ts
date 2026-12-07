export type RecorderDemoScene =
  | 'locked' | 'emergency' | 'verifiable-home' | 'verifiable-loading' | 'verifiable-recording'
  | 'gesture-request' | 'gesture-sample' | 'gesture-response' | 'waterfront-recording';
export type RecorderDemoFilm = 'tunnel' | 'document' | 'waterfront';

export const tunnelPlaybackRate = 0.8;
const shortcutLine = [180, 820] as const;
const shortcutText = [shortcutLine[1], 1_300] as const;
const pressDelay = 2_520;
const pressDuration = 340;
const pressEnd = pressDelay + 3 * pressDuration;
const unlockAt = pressEnd + 210;
const tunnelFilmDuration = 5_542;
const fadeBeforeEnd = 450;
const fadeAfterEnd = 400;
const fadeHoldDuration = 100;
const fadeInDuration = 1_000;
const tunnelEnd = Math.round(tunnelFilmDuration / tunnelPlaybackRate);
const emergencyDuration = tunnelEnd + fadeAfterEnd;
const verifiedTimeline = {
  collapse: [1_600, 2_200],
  scroll: [2_350, 3_600],
  select: [3_830, 4_250],
  openRecorder: [4_980, 5_470],
  loadingDuration: 430
} as const;
// Frame boundaries in the continuous 24 fps document edit.
const documentCut = { signed: 169, hand: 270, end: 415 } as const;
const documentFrameMs = (frame: number) => Math.round(frame * 1000 / 24);
// The app's left-hand arc has 44 frames at 40 ms each and plays twice.
const gestureFrames = 44;
const gestureFrameMs = 40;
const gestureColumns = 8;
const gestureRows = Math.ceil(gestureFrames / gestureColumns);
const recordingStart = verifiedTimeline.openRecorder[1] + verifiedTimeline.loadingDuration;
const documentStart = emergencyDuration + recordingStart;
const gestureTapStart = documentStart + documentFrameMs(documentCut.signed);
const gestureResponseStart = documentStart + documentFrameMs(documentCut.hand);
const gestureSampleStart = gestureResponseStart - 2 * gestureFrames * gestureFrameMs;
const documentEnd = documentStart + documentFrameMs(documentCut.end);
const waterfrontStart = documentEnd + fadeAfterEnd;
const waterfrontEnd = waterfrontStart + 7_292;
const duration = waterfrontEnd + fadeAfterEnd;
const cameraReveal = [documentStart, documentStart + fadeInDuration] as const;

function revealAfter(start: number) {
  return [start + fadeHoldDuration, start + fadeHoldDuration + fadeInDuration] as const;
}

const fades = {
  tunnel: { reveal: revealAfter(0), close: [tunnelEnd - fadeBeforeEnd, emergencyDuration] },
  document: { reveal: revealAfter(emergencyDuration), close: [documentEnd - fadeBeforeEnd, waterfrontStart] },
  waterfront: { reveal: revealAfter(waterfrontStart), close: [waterfrontEnd - fadeBeforeEnd, duration] }
} as const;

export function recorderDemoFilm(scene: RecorderDemoScene): RecorderDemoFilm {
  if (scene === 'locked' || scene === 'emergency') return 'tunnel';
  if (scene === 'waterfront-recording') return 'waterfront';
  return 'document';
}

export function recorderDemoPlaysFilm(scene: RecorderDemoScene): boolean {
  return scene !== 'verifiable-home' && scene !== 'verifiable-loading';
}

function documentRecordingScene(elapsed: number): RecorderDemoScene {
  if (elapsed < gestureTapStart) return 'verifiable-recording';
  if (elapsed < gestureSampleStart) return 'gesture-request';
  if (elapsed < gestureResponseStart) return 'gesture-sample';
  return 'gesture-response';
}

function progressAt(time: number, [start, end]: readonly [number, number]): number {
  const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

export function bindRecorderDemo(
  hero: HTMLElement,
  showcase: HTMLElement,
  onUpdate: (scene: RecorderDemoScene, seconds: number) => void
) {
  let scene: RecorderDemoScene = 'locked';
  let seconds = 0;
  let playing = false;
  let frame: number | undefined;
  let previousFrame: number | undefined;
  let elapsed = 0;
  let hasLooped = false;
  let fadeOpacity = 0;
  let cameraCover = 1;
  let lastShortcutTime = -1;
  let lastGestureFrame = -1;

  const draw = (timestamp: number) => {
    if (previousFrame !== undefined) {
      const nextElapsed = elapsed + timestamp - previousFrame;
      hasLooped ||= nextElapsed >= duration;
      elapsed = nextElapsed % duration;
    }
    previousFrame = timestamp;

    const verifiedTime = elapsed - emergencyDuration;
    let nextScene: RecorderDemoScene = 'emergency';
    let recordingTime = 0;
    if (elapsed < unlockAt) {
      nextScene = 'locked';
      const pressTime = elapsed - pressDelay;
      const pressProgress = pressTime < 0 || elapsed >= pressEnd ? 1 : (pressTime % pressDuration) / pressDuration;
      showcase.style.setProperty('--demo-volume-press', String(1 - (1 - pressProgress) ** 3));
      showcase.style.setProperty('--demo-lock-opacity', String(1 - progressAt(elapsed, [pressEnd, unlockAt])));
    } else if (verifiedTime < 0) {
      recordingTime = elapsed - unlockAt;
    } else if (elapsed < waterfrontStart) {
      if (verifiedTime < verifiedTimeline.openRecorder[1]) {
        nextScene = 'verifiable-home';
        showcase.style.setProperty('--demo-collapse', String(progressAt(verifiedTime, verifiedTimeline.collapse)));
        showcase.style.setProperty('--demo-scroll', String(progressAt(verifiedTime, verifiedTimeline.scroll)));
        showcase.style.setProperty('--demo-select', String(progressAt(verifiedTime, verifiedTimeline.select)));
        showcase.style.setProperty('--demo-record', String(progressAt(verifiedTime, verifiedTimeline.openRecorder)));
      } else {
        nextScene = verifiedTime < recordingStart ? 'verifiable-loading' : documentRecordingScene(elapsed);
        recordingTime = Math.max(0, verifiedTime - recordingStart);
      }
    } else {
      nextScene = 'waterfront-recording';
      recordingTime = elapsed - waterfrontStart;
    }

    if (nextScene === 'gesture-request') {
      hero.style.setProperty('--demo-gesture-tap', String(progressAt(elapsed, [gestureTapStart, gestureSampleStart])));
    } else if (nextScene === 'gesture-sample') {
      const index = Math.floor((elapsed - gestureSampleStart) / gestureFrameMs) % gestureFrames;
      if (index !== lastGestureFrame) {
        lastGestureFrame = index;
        const x = (index % gestureColumns) * 100 / (gestureColumns - 1);
        const y = Math.floor(index / gestureColumns) * 100 / (gestureRows - 1);
        showcase.style.setProperty('--demo-gesture-frame', `${x}% ${y}%`);
      }
      const opacity = progressAt(elapsed, [gestureSampleStart, gestureSampleStart + 140])
        - progressAt(elapsed, [gestureResponseStart - 280, gestureResponseStart]);
      showcase.style.setProperty('--demo-gesture-opacity', String(opacity));
    }

    const film = recorderDemoFilm(nextScene);
    if (film === 'tunnel') {
      const cueTime = Math.min(elapsed, shortcutText[1]);
      if (cueTime !== lastShortcutTime) {
        lastShortcutTime = cueTime;
        showcase.style.setProperty('--demo-shortcut-line', String(progressAt(cueTime, shortcutLine)));
        showcase.style.setProperty('--demo-shortcut-text', String(progressAt(cueTime, shortcutText)));
      }
    }
    const fade = fades[film];
    const revealOpacity = film === 'tunnel' && !hasLooped ? 0 : 1 - progressAt(elapsed, fade.reveal);
    const nextFadeOpacity = Math.max(progressAt(elapsed, fade.close), revealOpacity);
    if (fadeOpacity !== nextFadeOpacity) {
      fadeOpacity = nextFadeOpacity;
      hero.style.setProperty('--demo-scene-fade', String(fadeOpacity));
    }
    if (film === 'document') {
      const nextCameraCover = 1 - progressAt(elapsed, cameraReveal);
      if (cameraCover !== nextCameraCover) {
        cameraCover = nextCameraCover;
        showcase.style.setProperty('--demo-camera-cover', String(cameraCover));
      }
    }

    const nextSeconds = Math.floor(recordingTime / 1000);
    if (nextScene !== scene || nextSeconds !== seconds) {
      scene = nextScene;
      seconds = nextSeconds;
      onUpdate(scene, seconds);
    }
    if (playing) {
      frame = window.requestAnimationFrame(draw);
    }
  };

  const setPlaying = (running: boolean) => {
    if (running === playing) return;
    playing = running;

    if (playing) {
      frame = window.requestAnimationFrame(draw);
    } else if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
      frame = undefined;
      previousFrame = undefined;
    }
  };

  return {
    setPlaying,
    get filmElapsed() {
      if (elapsed < emergencyDuration) return elapsed * tunnelPlaybackRate;
      if (elapsed < waterfrontStart) return Math.max(0, elapsed - documentStart);
      return elapsed - waterfrontStart;
    }
  };
}
