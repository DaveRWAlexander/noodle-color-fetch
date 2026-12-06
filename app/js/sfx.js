/**
 * Noodle's little noises: barks, yips, a happy whine, a howl, and the clink of
 * a bone landing in her treat jar. Short CC0 clips (see app/sfx/CREDITS.md).
 *
 * Her noises never talk over her voice: a dog noise asked for while she is
 * speaking is simply skipped. The jar clink is not a voice, so it may play
 * softly underneath a line.
 */

/** Each noise and the clips it picks from (never the same clip twice in a row). */
export const SOUNDS = {
  bark: { clips: ['bark-1', 'bark-2', 'bark-3', 'bark-4'], volume: 0.7 },
  yip: { clips: ['yip-1', 'yip-2', 'yip-3'], volume: 0.6 },
  whine: { clips: ['whine'], volume: 0.6 },
  howl: { clips: ['howl'], volume: 0.6 },
  clink: { clips: ['clink-1', 'clink-2'], volume: 0.5, overVoice: true },
};

/** How long each noise lasts (ms), so a line can wait until she has finished. */
export const SOUND_MS = { bark: 650, yip: 300, whine: 600, howl: 1050, clink: 350 };

export function createSfx({
  Audio = globalThis.Audio,
  isTalking = () => false,
  random = Math.random,
  base = 'sfx/',
} = {}) {
  let muted = false;
  const players = new Map(); // clip name -> <audio>, made once and reused
  const last = new Map(); // noise -> clip it played last

  function player(clip) {
    if (!players.has(clip)) {
      const audio = new Audio(`${base}${clip}.wav`);
      audio.preload = 'auto';
      players.set(clip, audio);
    }
    return players.get(clip);
  }

  function pick(name) {
    const { clips } = SOUNDS[name];
    const options = clips.length > 1 ? clips.filter((c) => c !== last.get(name)) : clips;
    const clip = options[Math.floor(random() * options.length)];
    last.set(name, clip);
    return clip;
  }

  /** Plays a noise. Returns true if it played, false if it was skipped. */
  function play(name) {
    const sound = SOUNDS[name];
    if (!sound || muted || !Audio) return false;
    if (!sound.overVoice && isTalking()) return false;
    const audio = player(pick(name));
    audio.volume = sound.volume;
    try {
      audio.currentTime = 0;
    } catch {
      // Not loaded yet: it starts from the beginning anyway.
    }
    const playing = audio.play?.();
    if (playing?.catch) playing.catch(() => {});
    return true;
  }

  function stop() {
    for (const audio of players.values()) audio.pause?.();
  }

  return {
    play,
    stop,
    /** Loads every clip ahead of time so the first bark is not late. */
    preload() {
      if (!Audio) return;
      for (const { clips } of Object.values(SOUNDS)) clips.forEach(player);
    },
    setMuted(value) {
      muted = Boolean(value);
      if (muted) stop();
    },
    isMuted: () => muted,
  };
}
