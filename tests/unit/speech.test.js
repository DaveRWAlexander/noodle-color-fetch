import { describe, it, expect, vi } from 'vitest';
import { createSpeaker, chooseVoice } from '../../app/js/speech.js';

class FakeUtterance {
  constructor(text) { this.text = text; }
}

function fakeSynth(voices = []) {
  return { speak: vi.fn(), cancel: vi.fn(), getVoices: () => voices };
}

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

describe('createSpeaker', () => {
  it('cancels the old line and speaks the new one', () => {
    const synth = fakeSynth([{ name: 'Samantha', lang: 'en-US' }]);
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    expect(speaker.speak('Bring me the red ball!')).toBe(true);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    const utterance = synth.speak.mock.calls[0][0];
    expect(utterance.text).toBe('Bring me the red ball!');
    expect(utterance.voice.name).toBe('Samantha');
    expect(utterance.rate).toBeLessThan(1);
  });

  it('is a quiet no-op when speech is not available', () => {
    const speaker = createSpeaker({ synth: undefined, Utterance: undefined });
    expect(speaker.supported).toBe(false);
    expect(speaker.speak('hello')).toBe(false);
    expect(speaker.cancel()).toBe(false);
  });

  it('does not speak while muted or for empty text', () => {
    const synth = fakeSynth();
    const speaker = createSpeaker({ synth, Utterance: FakeUtterance });
    speaker.setMuted(true);
    expect(speaker.isMuted()).toBe(true);
    expect(speaker.speak('hello')).toBe(false);
    speaker.setMuted(false);
    expect(speaker.speak('')).toBe(false);
    expect(synth.speak).not.toHaveBeenCalled();
  });
});
