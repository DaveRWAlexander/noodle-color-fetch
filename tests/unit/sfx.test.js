import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { createSfx, SOUNDS, SOUND_MS } from '../../app/js/sfx.js';

function fakeAudioClass({ rejectPlay = false } = {}) {
  const made = [];
  class FakeAudio {
    constructor(src) {
      this.src = src;
      this.plays = 0;
      this.paused = true;
      this.currentTime = 5;
      made.push(this);
    }
    play() {
      this.plays += 1;
      this.paused = false;
      return rejectPlay ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }
  return { FakeAudio, made };
}

describe('createSfx', () => {
  it('plays a noise from the start at its volume', () => {
    const { FakeAudio, made } = fakeAudioClass();
    const sfx = createSfx({ Audio: FakeAudio, random: () => 0 });
    expect(sfx.play('bark')).toBe(true);
    expect(made[0].src).toBe('sfx/bark-1.wav');
    expect(made[0].plays).toBe(1);
    expect(made[0].currentTime).toBe(0);
    expect(made[0].volume).toBe(SOUNDS.bark.volume);
  });

  it('never plays the same clip twice in a row', () => {
    const { FakeAudio } = fakeAudioClass();
    const played = [];
    class Spy extends FakeAudio {
      play() {
        played.push(this.src);
        return super.play();
      }
    }
    const sfx = createSfx({ Audio: Spy, random: () => 0 });
    for (let i = 0; i < 4; i++) sfx.play('yip');
    expect(played).toEqual(['sfx/yip-1.wav', 'sfx/yip-2.wav', 'sfx/yip-1.wav', 'sfx/yip-2.wav']);
  });

  it('reuses one audio element per clip', () => {
    const { FakeAudio, made } = fakeAudioClass();
    const sfx = createSfx({ Audio: FakeAudio });
    sfx.play('howl');
    sfx.play('howl');
    expect(made).toHaveLength(1);
    expect(made[0].plays).toBe(2);
  });

  it('skips dog noises while Noodle is talking, but the jar still clinks', () => {
    const { FakeAudio, made } = fakeAudioClass();
    const sfx = createSfx({ Audio: FakeAudio, isTalking: () => true });
    expect(sfx.play('bark')).toBe(false);
    expect(sfx.play('whine')).toBe(false);
    expect(made).toHaveLength(0);
    expect(sfx.play('clink')).toBe(true);
    expect(made[0].src).toMatch(/clink-\d\.wav$/);
  });

  it('stays quiet when muted, and muting stops what is playing', () => {
    const { FakeAudio, made } = fakeAudioClass();
    const sfx = createSfx({ Audio: FakeAudio });
    sfx.play('howl');
    sfx.setMuted(true);
    expect(sfx.isMuted()).toBe(true);
    expect(made[0].paused).toBe(true);
    expect(sfx.play('bark')).toBe(false);
    sfx.setMuted(false);
    expect(sfx.play('bark')).toBe(true);
  });

  it('ignores unknown noises, missing Audio and blocked playback', async () => {
    const { FakeAudio } = fakeAudioClass({ rejectPlay: true });
    expect(createSfx({ Audio: FakeAudio }).play('meow')).toBe(false);
    expect(createSfx({ Audio: null }).play('bark')).toBe(false);
    expect(createSfx({ Audio: FakeAudio }).play('bark')).toBe(true);
    await Promise.resolve();
  });

  it('copes with a clip that cannot seek yet', () => {
    class NoSeek {
      set currentTime(v) {
        throw new Error('InvalidStateError');
      }
      play() {}
    }
    expect(createSfx({ Audio: NoSeek }).play('bark')).toBe(true);
  });

  it('preloads every clip once', () => {
    const { FakeAudio, made } = fakeAudioClass();
    const sfx = createSfx({ Audio: FakeAudio });
    sfx.preload();
    sfx.preload();
    const all = Object.values(SOUNDS).flatMap((s) => s.clips);
    expect(made.map((a) => a.src).sort()).toEqual(all.map((c) => `sfx/${c}.wav`).sort());
    expect(made.every((a) => a.preload === 'auto')).toBe(true);
    createSfx({ Audio: null }).preload();
  });
});

describe('sound files', () => {
  it('every clip exists, is a small WAV and is credited', () => {
    const credits = readFileSync('app/sfx/CREDITS.md', 'utf8');
    for (const [name, { clips }] of Object.entries(SOUNDS)) {
      expect(SOUND_MS[name]).toBeGreaterThan(0);
      for (const clip of clips) {
        const file = `app/sfx/${clip}.wav`;
        expect(existsSync(file)).toBe(true);
        const bytes = readFileSync(file);
        expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
        expect(bytes.length).toBeLessThan(60_000);
        expect(credits).toContain(`${clip}.wav`);
      }
    }
    expect(credits).toMatch(/CC0/);
  });
});
