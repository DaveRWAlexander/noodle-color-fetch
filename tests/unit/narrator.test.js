import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createNarrator } from '../../app/js/narrator.js';

/** A fake <audio> that "plays" until we call end() or fail(). */
function fakeAudioClass({ rejectPlay = false } = {}) {
  const made = [];
  class FakeAudio {
    constructor(src) {
      this.src = src;
      this.listeners = {};
      this.paused = true;
      made.push(this);
    }
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
    play() {
      this.paused = false;
      return rejectPlay ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
    }
    pause() { this.paused = true; }
    end() { this.listeners.ended?.forEach((fn) => fn()); }
    fail() { this.listeners.error?.forEach((fn) => fn()); }
  }
  return { FakeAudio, made };
}

function fakeSpeaker() {
  return { speak: vi.fn(() => Promise.resolve(true)), cancel: vi.fn() };
}

const clips = new Map([['Bring me the red ball!', 'voice/bring-me-the-red-ball.mp3']]);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createNarrator', () => {
  it('plays the recorded clip and resolves when it ends', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const speaker = fakeSpeaker();
    const narrator = createNarrator({ speaker, clips, Audio: FakeAudio });
    let done = false;
    const said = narrator.speak('Bring me the red ball!').then(() => (done = true));
    expect(made[0].src).toBe('voice/bring-me-the-red-ball.mp3');
    expect(speaker.speak).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(done).toBe(false);
    made[0].end();
    await said;
    expect(done).toBe(true);
  });

  it('uses the browser voice for a line with no clip', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const speaker = fakeSpeaker();
    const narrator = createNarrator({ speaker, clips, Audio: FakeAudio });
    await narrator.speak('Something new');
    expect(made).toHaveLength(0);
    expect(speaker.speak).toHaveBeenCalledWith('Something new');
  });

  it('falls back to the browser voice if the clip fails to load', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const speaker = fakeSpeaker();
    const narrator = createNarrator({ speaker, clips, Audio: FakeAudio });
    const said = narrator.speak('Bring me the red ball!');
    made[0].fail();
    await said;
    expect(speaker.speak).toHaveBeenCalledWith('Bring me the red ball!');
  });

  it('falls back to the browser voice if the browser blocks playback', async () => {
    const { FakeAudio } = fakeAudioClass({ rejectPlay: true });
    const speaker = fakeSpeaker();
    const narrator = createNarrator({ speaker, clips, Audio: FakeAudio });
    await narrator.speak('Bring me the red ball!');
    expect(speaker.speak).toHaveBeenCalledWith('Bring me the red ball!');
  });

  it('a new line stops the old one, and the old promise still settles', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const both = new Map([...clips, ['Hooray!', 'voice/hooray.mp3']]);
    const narrator = createNarrator({ speaker: fakeSpeaker(), clips: both, Audio: FakeAudio });
    const first = narrator.speak('Bring me the red ball!');
    narrator.speak('Hooray!');
    await first;
    expect(made[0].paused).toBe(true);
    expect(made[1].src).toBe('voice/hooray.mp3');
  });

  it('never hangs if the end is never reported', async () => {
    const { FakeAudio } = fakeAudioClass();
    const narrator = createNarrator({ speaker: fakeSpeaker(), clips, Audio: FakeAudio });
    const said = narrator.speak('Bring me the red ball!');
    vi.advanceTimersByTime(20000);
    await expect(said).resolves.toBe(true);
  });

  it('stays quiet when muted, and can get clips later', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const speaker = fakeSpeaker();
    const narrator = createNarrator({ speaker, Audio: FakeAudio });
    expect(narrator.hasClip('Bring me the red ball!')).toBe(false);
    narrator.setClips(clips);
    expect(narrator.hasClip('Bring me the red ball!')).toBe(true);
    narrator.setMuted(true);
    await expect(narrator.speak('Bring me the red ball!')).resolves.toBe(false);
    expect(made).toHaveLength(0);
    expect(speaker.speak).not.toHaveBeenCalled();
  });

  it('preloads each clip once', () => {
    const fetch = vi.fn(() => Promise.resolve());
    const narrator = createNarrator({ speaker: fakeSpeaker(), clips: new Map([['a', 'x.mp3'], ['b', 'x.mp3'], ['c', 'y.mp3']]) });
    narrator.preload(fetch);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('can preload just the lines of one game', () => {
    const fetch = vi.fn(() => Promise.resolve());
    const narrator = createNarrator({ speaker: fakeSpeaker(), clips: new Map([['a', 'x.mp3'], ['b', 'y.mp3']]) });
    narrator.preload(fetch, ['b', 'missing']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('y.mp3');
  });

  it('knows when she is speaking, so her barks wait', async () => {
    const { FakeAudio, made } = fakeAudioClass();
    const speaker = { ...fakeSpeaker(), current: null };
    const narrator = createNarrator({ speaker, clips, Audio: FakeAudio });
    expect(narrator.isSpeaking()).toBe(false);
    const said = narrator.speak('Bring me the red ball!');
    expect(narrator.isSpeaking()).toBe(true);
    made[0].end();
    await said;
    expect(narrator.isSpeaking()).toBe(false);
    speaker.current = {};
    expect(narrator.isSpeaking()).toBe(true);
  });
});
