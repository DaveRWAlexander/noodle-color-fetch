/**
 * Noodle's voice. Plays the recorded clip for a line when there is one and
 * falls back to the browser's speech voice when there isn't (or when the
 * clip can't play). speak() resolves once the whole line has been heard.
 */
import { estimateMs } from './speech.js';

export function createNarrator({
  speaker,
  clips = new Map(),
  Audio = globalThis.Audio,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  let muted = false;
  let current = null; // { audio, finish }

  function stop() {
    if (current) {
      current.audio.pause();
      current.finish();
    }
    speaker?.cancel();
  }

  function speak(text) {
    if (muted || !text) return Promise.resolve(false);
    stop();
    const url = clips.get(text);
    if (!url || !Audio) return speaker ? speaker.speak(text) : Promise.resolve(false);

    return new Promise((resolve) => {
      const audio = new Audio(url);
      let done = false;
      let timer = null;
      const finish = (result = true) => {
        if (done) return;
        done = true;
        clearTimer(timer);
        if (current?.audio === audio) current = null;
        resolve(result);
      };
      const fallBack = () => {
        if (done) return;
        if (current?.audio === audio) current = null;
        clearTimer(timer);
        done = true;
        Promise.resolve(speaker ? speaker.speak(text) : false).then(resolve);
      };
      current = { audio, finish };
      audio.addEventListener('ended', () => finish(true));
      audio.addEventListener('error', fallBack);
      // In case the browser never reports the end.
      timer = setTimer(() => finish(true), estimateMs(text) + 3000);
      const playing = audio.play();
      if (playing?.catch) playing.catch(fallBack);
    });
  }

  return {
    speak,
    cancel: stop,
    setClips(map) {
      clips = map;
    },
    hasClip: (text) => clips.has(text),
    /** True while a clip or the browser voice is saying a line. */
    isSpeaking: () => Boolean(current || speaker?.current),
    setMuted(value) {
      muted = Boolean(value);
      if (muted) stop();
    },
    /**
     * Warm the cache so clips start instantly. Pass lines to load only those
     * (the game it is about to play), instead of every clip.
     */
    preload(fetchImpl = globalThis.fetch, lines = null) {
      if (!fetchImpl) return;
      const urls = lines ? lines.map((t) => clips.get(t)).filter(Boolean) : clips.values();
      for (const url of new Set(urls)) fetchImpl(url).catch(() => {});
    },
  };
}
