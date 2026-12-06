import { describe, it, expect } from 'vitest';
import { loudness, matches, parseWav, splitPoints, trim, words } from '../../scripts/voice/audio.mjs';

const RATE = 24000;
// Speech stand-in: a tone for `sec` seconds; silence is zeros.
const tone = (sec, amp = 0.3) => Array.from({ length: Math.round(sec * RATE) }, (_, i) => Math.round(amp * 32767 * Math.sin(i / 3)));
const quiet = (sec) => new Array(Math.round(sec * RATE)).fill(0);
const audio = (...parts) => ({ rate: RATE, samples: Int16Array.from(parts.flat()) });

describe('voice recorder audio helpers', () => {
  it('reads a 16-bit WAV', () => {
    const b = Buffer.alloc(48);
    b.write('RIFF', 0); b.writeUInt32LE(40, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt16LE(16, 34);
    b.write('data', 36); b.writeUInt32LE(4, 40); b.writeInt16LE(5, 44); b.writeInt16LE(-7, 46);
    expect(parseWav(b)).toEqual({ rate: RATE, samples: Int16Array.from([5, -7]) });
    expect(() => parseWav(Buffer.from('nope nope nope'))).toThrow();
  });

  it('cuts a batch between lines, not at a pause inside a line', () => {
    // Line 1 (short), pause, line 2 with a mid-line beat, pause, line 3.
    const wav = audio(quiet(0.2), tone(1), quiet(0.5), tone(1), quiet(0.3), tone(1), quiet(0.5), tone(1), quiet(0.2));
    const cuts = splitPoints(wav, [20, 40, 20]).map((s) => s / RATE);
    expect(cuts).toHaveLength(2);
    expect(cuts[0]).toBeGreaterThan(1.2); expect(cuts[0]).toBeLessThan(1.7);
    expect(cuts[1]).toBeGreaterThan(4.0); expect(cuts[1]).toBeLessThan(4.5);
  });

  it('gives up when there are fewer pauses than line breaks', () => {
    expect(splitPoints(audio(tone(2)), [10, 10])).toBeNull();
    expect(splitPoints(audio(tone(1)), [10])).toEqual([]);
  });

  it('trims silence at both ends', () => {
    expect(trim(Int16Array.from([0, 1, 5000, 0, 6000, 2, 0]), RATE)).toEqual(Int16Array.from([5000, 0, 6000]));
  });

  it('measures louder audio as louder, about 6 dB per doubling', () => {
    const a = loudness(Float32Array.from(tone(2, 0.1), (v) => v / 32768), RATE);
    const b = loudness(Float32Array.from(tone(2, 0.2), (v) => v / 32768), RATE);
    expect(b - a).toBeCloseTo(6.02, 1);
  });

  it('accepts a transcript only if it says exactly the line', () => {
    expect(words("Wow! You found 15 balls! You're a super fetcher!")).toEqual(
      ['you', 'found', 'fifteen', 'balls', 'you', 'are', 'a', 'super', 'fetcher']);
    expect(matches('Wow, you found fifteen balls. You are a super fetcher!', "Wow! You found 15 balls! You're a super fetcher!")).toBe(true);
    expect(matches('Woof woof woof! Thank you!', 'Woof woof! Thank you!')).toBe(true);
    expect(matches('Bring me the red ball. Can you find', 'Bring me the red ball!')).toBe(false);
    expect(matches('Can you find the blue ball?', 'Can you find the red ball?')).toBe(false);
    expect(matches('Plummee, can you find the red ball?', 'Can you find the red ball?')).toBe(false);
    expect(matches('Haha, can you find Chatan?', 'Can you find Chaton?')).toBe(true); // French name, laugh aside
    expect(matches('That is Titan. Good try.', "That's Chaton. Good try!")).toBe(true); // how the checker hears sha-TOHN
    expect(matches("That's Pinky! Good try.", "That's Piggy. Good try!")).toBe(false);
  });
});
