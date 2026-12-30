/** What a built page needs for its videos: parts of `scriptParts.ts`. */
export const ON_VIDEO = `
/** When a video comes to a time, in milliseconds, or to its end where that is null. */
function onVideo(id, time, act) {
  const own = byId(id);
  // One that is pressed lies in a button
  const video = own.querySelector('video') ?? own;
  let last = -1;
  const look = ({ type }) => {
    const { currentTime: now, duration, loop } = video;
    // One that begins again was at its end
    const isAgain = loop && now < last && now < 1 && last > duration - 1;
    const isThere = type === 'timeupdate' && time / 1000 > last && time / 1000 <= now;
    last = isAgain ? -1 : now;
    if (video.closest('[inert], [hidden]')) return;
    if (time === null ? isAgain || type === 'ended' : isThere) act();
  };
  ['timeupdate', 'seeking', 'ended'].forEach((name) => video.addEventListener(name, look));
  if (!video.autoplay) return;
  // It begins with its screen, and not while that is hidden
  const screen = video.closest('.screen');
  screen.addEventListener('show', () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  });
  screen.addEventListener('hide', () => video.pause());
}
`;
export const DIRECT = `
/** Does something with a video, or with all on the screen in front. The time is in milliseconds. */
function direct(id, how, time = 0) {
  const videos = [...document.querySelectorAll('video')];
  const isMeant = (video) => byId(id ?? way.at(-1).id).contains(video);
  videos.filter(isMeant).forEach((video) => {
    if (how === 'play' || (how === 'playOrPause' && video.paused)) video.play().catch(() => {});
    else if (how === 'pause' || how === 'playOrPause') video.pause();
    else if (how === 'to' || how === 'by') {
      const wanted = Math.max(0, (how === 'by' ? video.currentTime : 0) + time / 1000);
      video.currentTime = Math.min(video.duration || wanted, wanted);
    } else video.muted = how === 'mute' || (how === 'muteOrNot' && !video.muted);
  });
}
`;
