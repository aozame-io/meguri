/** What is done with a video while the screens are tried, and what begins with one. */
import { start } from '../film';
import type { FilmAct, Trigger } from '../trigger';

export function directed(video: HTMLVideoElement, { how, time = 0 }: FilmAct): void {
  const { paused, muted, currentTime, duration } = video;
  if (how === 'play' || (how === 'playOrPause' && paused)) void start(video);
  else if (how === 'pause' || how === 'playOrPause') video.pause();
  else if (how === 'to' || how === 'by') {
    const wanted = Math.max(0, (how === 'by' ? currentTime : 0) + time / 1000);
    // How long it is is not known before it is loaded
    video.currentTime = Number.isFinite(duration) ? Math.min(duration, wanted) : wanted;
  } else video.muted = how === 'mute' || (how === 'muteOrNot' && !muted);
}

/** Whether that trigger is meant by a video that went from one time to another. */
type Meant = (trigger: Trigger | undefined) => boolean;
/** So near to its end, in seconds, one that begins again was at the end. */
const NEAR = 1;
/** Listens to the videos in an element. `then` gets the id of the shape that has the video. */
export function watchFilms(
  stand: HTMLElement,
  signal: AbortSignal,
  then: (id: string, isMeant: Meant) => void,
): void {
  /** Where each of them was last, in seconds. */
  const seen = new WeakMap<HTMLVideoElement, number>();
  const tell = ({ type, target }: Event): void => {
    if (!(target instanceof HTMLVideoElement)) return;
    const { currentTime: now, duration, loop } = target;
    const id = target.dataset['film'];
    const last = seen.get(target) ?? -1;
    const isAgain = loop && now < last && now < NEAR && last > duration - NEAR;
    seen.set(target, isAgain ? -1 : now);
    if (id === undefined) return;
    const isEnd = type === 'ended' || isAgain;
    // What somebody skips is not come to
    const from = isAgain ? -1 : last;
    const isPassed = (time: number): boolean => time > from && time <= now;
    then(id, (trigger) => {
      if (trigger?.on === 'end') return isEnd;
      return trigger?.on === 'moment' && type === 'timeupdate' && isPassed(trigger.time / 1000);
    });
  };
  // These do not come up from where they happen
  ['timeupdate', 'seeking', 'ended'].forEach((name) => {
    stand.addEventListener(name, tell, { capture: true, signal });
  });
}
