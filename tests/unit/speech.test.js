import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSpeaker, chooseVoice, estimateMs } from '../../app/js/speech.js';

class FakeUtterance {
  constructor(text) { this.text = text; }
}

/** A fake speechSynthesis that "talks" until finishLine() is called. */
function fakeSynth(voices = []) {
  const synth = {
    speaking: false,
    pending: false,
    spoken: [],
    getVoices: () => voices,
    speak: vi.fn((u) => {
      synth.speaking = true;
      synth.spoken.push(u);
    }),
    cancel: vi.fn(() => {
      const u = synth.spoken.at(-1);
      synth.speaking = false;
      u?.onerror?.({ error: 'interrupted' });
    }),
    finishLine() {
      synth.speaking = false;
      synth.spoken.at(-1).onend?.();
    },
  };
  return synth;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('chooseVoice', () => {
  it('prefers a known friendly English voice', () => {
    const voices = [
      { name: 'Deutsch', lang: 'de-DE' },
      { name: 'Daniel', lang: 'en-GB' },
      { name: 'Google US English', lang: 'en-US' },
    ];
    expect(chooseVoice(voices).name).toBe('Google US English');
  });

  it('falls back to any English voice, or null', () => {
    expect(chooseVoice([{ name: 'Daniel', lang: 'en-GB' }]).name).toBe('Daniel');
    expect(chooseVoice([{ name: 'Anna', lang: 'de-DE' }])).toBeNull();
    expect(chooseVoice([])).toBeNull();
  });
});

describe('estimateMs', () => {
  it('grows with the number of words and slows with a lower rate', () => {
    expect(estimateMs('Bring me the red ball!')).toBeGreaterThan(estimateMs('Hooray!'));
    expect(estimateMs('Hooray!', 0.5)).toBeGreaterThan(estimateMs('Hooray!', 1));
  });
});

describe('createSpeaker', () => {
  it('says the line and resolves only when it has finished', async () => {
    const synth = fakeSynth([{ name: 'Samantha', lang: 'en-US' }]);
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    let finished = false;
    const said = speaker.speak('Bring me the red ball!').then(() => (finished = true));

    const utterance = synth.spoken[0];
    expect(utterance.text).toBe('Bring me the red ball!');
    expect(utterance.voice.name).toBe('Samantha');
    expect(utterance.rate).toBeLessThan(1);
    // Kept referenced, so Chrome cannot garbage collect it mid-sentence.
    expect(speaker.current).toBe(utterance);

    await Promise.resolve();
    expect(finished).toBe(false);
    synth.finishLine();
    await said;
    expect(finished).toBe(true);
    expect(speaker.current).toBeNull();
  });

  it('does not cancel anything when nothing is being said', () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    speaker.speak('Hello');
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('waits a moment after interrupting before saying the next line', async () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance, settleMs: 100 });
    const first = speaker.speak('That is the blue ball.');
    speaker.speak('Bring me the red ball!');
    await first; // the interrupted line settles instead of hanging
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(synth.speak).toHaveBeenCalledTimes(2);
    expect(synth.spoken[1].text).toBe('Bring me the red ball!');
  });

  it('still resolves if the browser never reports the end', async () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    const said = speaker.speak('Hooray!');
    vi.advanceTimersByTime(estimateMs('Hooray!', 0.9) + 2000);
    await expect(said).resolves.toBe(true);
  });

  it('is a quiet no-op when speech is not available', async () => {
    const speaker = createSpeaker({ synth: undefined, Utterance: undefined });
    expect(speaker.supported).toBe(false);
    await expect(speaker.speak('hello')).resolves.toBe(false);
    expect(speaker.cancel()).toBe(false);
  });

  it('does not speak while muted or for empty text', async () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    speaker.setMuted(true);
    expect(speaker.isMuted()).toBe(true);
    await expect(speaker.speak('hello')).resolves.toBe(false);
    speaker.setMuted(false);
    await expect(speaker.speak('')).resolves.toBe(false);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('muting stops the current line', async () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    const said = speaker.speak('A long line');
    speaker.setMuted(true);
    await said;
    expect(synth.cancel).toHaveBeenCalled();
  });
});

describe('a line that follows a stop', () => {
  it('waits a moment even when the stop came from outside, before speak()', () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance, settleMs: 100 });
    speaker.speak("Let's go to the bathroom! Bath time!");
    // The narrator stops the old line first, then asks for the next one.
    speaker.cancel();
    speaker.speak('Bring me the smaller duck!');
    expect(synth.speak).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(99);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(synth.speak).toHaveBeenCalledTimes(2);
    expect(synth.spoken[1].text).toBe('Bring me the smaller duck!');
  });

  it('starts straight away when nothing was stopped lately', () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance, settleMs: 100 });
    speaker.speak('One!');
    synth.finishLine();
    vi.advanceTimersByTime(500);
    speaker.speak('Two!');
    expect(synth.speak).toHaveBeenCalledTimes(2);
  });
});
