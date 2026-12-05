/**
 * Thin wrapper over the Web Speech API. Everything still works without
 * speech: the words also appear in Noodle's speech bubble.
 */

const PREFERRED_VOICES = [/Google US English/i, /Samantha/i, /Karen/i, /en-US/i];

export function chooseVoice(voices) {
  const english = voices.filter((v) => /^en/i.test(v.lang));
  for (const pattern of PREFERRED_VOICES) {
    const match = english.find((v) => pattern.test(v.name) || pattern.test(v.lang));
    if (match) return match;
  }
  return english[0] ?? null;
}

export function createSpeaker({
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
} = {}) {
  const supported = Boolean(synth && Utterance);
  let muted = false;

  function speak(text) {
    if (!supported || muted || !text) return false;
    synth.cancel(); // a new line always replaces the old one
    const utterance = new Utterance(text);
    const voice = chooseVoice(synth.getVoices?.() ?? []);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'en-US';
    utterance.rate = 0.9;
    utterance.pitch = 1.15;
    synth.speak(utterance);
    return true;
  }

  return {
    supported,
    speak,
    cancel: () => supported && synth.cancel(),
    setMuted: (value) => {
      muted = Boolean(value);
      if (muted && supported) synth.cancel();
    },
    isMuted: () => muted,
  };
}
