import type { RecorderDemoFilm } from './recorder-demo/recorder-demo.timeline';

const fileNames: Record<RecorderDemoFilm, string> = {
  tunnel: 'tunnel',
  document: 'document-gesture',
  waterfront: 'moment'
};
export const compactFilmMedia = '(max-width: 54rem), (pointer: coarse) and (max-height: 34rem)';
export const showcaseVisibility = 0.2;

export function prepareLandingFilm(video: HTMLVideoElement, film: RecorderDemoFilm): void {
  if (video.hasAttribute('src')) return;
  const suffix = matchMedia(compactFilmMedia).matches ? '-mobile' : '';
  video.preload = 'auto';
  video.src = `assets/landing/${fileNames[film]}${suffix}.mp4`;
}

export function warmOpeningFilm(): void {
  // The prerendered page can start buffering while the landing module is loading.
  if (location.pathname !== new URL(document.baseURI).pathname || location.hash) return;
  const opening = document.querySelector<HTMLVideoElement>('video[data-opening-film]');
  const showcase = document.querySelector('.recorder-showcase');
  if (!opening || !showcase || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(([entry]) => {
    observer.disconnect();
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (entry.intersectionRatio >= showcaseVisibility && opening.isConnected && !document.hidden &&
        !connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      prepareLandingFilm(opening, 'tunnel');
    }
  }, { threshold: showcaseVisibility });
  observer.observe(showcase);
}
