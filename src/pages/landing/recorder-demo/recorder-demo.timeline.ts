export type RecorderDemoScene = 'locked' | 'emergency' | 'verifiable-home' | 'verifiable-loading' | 'verifiable-recording';

const pressDelay = 110;
const pressDuration = 265;
const pressEnd = pressDelay + 3 * pressDuration;
const unlockAt = pressEnd + 190;
const emergencyDuration = 7_300;
const verifiedTimeline = {
  collapse: [1_450, 2_280],
  scroll: [2_480, 4_400],
  select: [4_720, 5_250],
  openRecorder: [6_200, 6_850],
  loadingDuration: 1_000,
  recordingDuration: 5_950
} as const;

function progressAt(time: number, [start, end]: readonly [number, number]): number {
  const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

export function bindRecorderDemo(
  showcase: HTMLElement,
  onUpdate: (scene: RecorderDemoScene, seconds: number) => void
): (playing: boolean) => void {
  let scene: RecorderDemoScene = 'locked';
  let seconds = 0;
  let playing = false;
  let frame: number | undefined;
  let previousFrame: number | undefined;
  let elapsed = 0;
  const recordingStart = verifiedTimeline.openRecorder[1] + verifiedTimeline.loadingDuration;
  const duration = emergencyDuration + recordingStart + verifiedTimeline.recordingDuration;

  const draw = (timestamp: number) => {
    if (previousFrame !== undefined) {
      elapsed = (elapsed + timestamp - previousFrame) % duration;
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
    } else {
      if (verifiedTime < verifiedTimeline.openRecorder[1]) {
        nextScene = 'verifiable-home';
        showcase.style.setProperty('--demo-collapse', String(progressAt(verifiedTime, verifiedTimeline.collapse)));
        showcase.style.setProperty('--demo-scroll', String(progressAt(verifiedTime, verifiedTimeline.scroll)));
        showcase.style.setProperty('--demo-select', String(progressAt(verifiedTime, verifiedTimeline.select)));
        showcase.style.setProperty('--demo-record', String(progressAt(verifiedTime, verifiedTimeline.openRecorder)));
      } else {
        nextScene = verifiedTime < recordingStart ? 'verifiable-loading' : 'verifiable-recording';
        recordingTime = Math.max(0, verifiedTime - recordingStart);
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

  return running => {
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
}
