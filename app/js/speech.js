/**
 * Thin wrapper over the Web Speech API. Everything still works without
 * speech: the words also appear on screen.
 *
 * speak() returns a promise that settles when the line has been said, so the
 * game can wait for Noodle to finish talking before moving on. Moving on too
 * early used to cancel the line mid-sentence.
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

/** A generous guess at how long a line takes, in case 'end' never fires. */
export function estimateMs(text, rate = 1) {
  const words = text.trim().split(/\s+/).length;
  return Math.round((1200 + words * 450) / rate);
}

export function createSpeaker({
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
  rate = 0.9,
  // After cancel(), Chrome can drop or clip a line that is queued straight
  // away, so the next line waits a moment.
  settleMs = 120,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  now = () => Date.now(),
} = {}) {
  const supported = Boolean(synth && Utterance);
  let muted = false;
  // Chrome stops speaking when the utterance is garbage collected, so the
  // current one is always kept referenced here.
  let current = null;
  let finishCurrent = null;
  // When the voice was last stopped. A line that comes right after any stop
  // (also one from the narrator, a moment before it calls speak) waits the
  // rest of settleMs, or phone Chrome can drop it.
  let stoppedAt = -Infinity;

  function stop() {
    finishCurrent?.();
    if (supported && (synth.speaking || synth.pending)) {
      synth.cancel();
      stoppedAt = now();
      return true;
    }
    return false;
  }

  function speak(text) {
    if (!supported || muted || !text) return Promise.resolve(false);
    stop();
    const wait = settleMs - (now() - stoppedAt);

    return new Promise((resolve) => {
      let done = false;
      let fallback = null;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimer(fallback);
        if (finishCurrent === finish) {
          finishCurrent = null;
          current = null;
        }
        resolve(true);
      };
      finishCurrent = finish;

      const start = () => {
        if (done) return;
        const utterance = new Utterance(text);
        const voice = chooseVoice(synth.getVoices?.() ?? []);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang ?? 'en-US';
        utterance.rate = rate;
        utterance.pitch = 1.15;
        utterance.onend = finish;
        utterance.onerror = finish;
        current = utterance;
        synth.speak(utterance);
        fallback = setTimer(finish, estimateMs(text, rate) + 2000);
      };

      if (wait > 0) setTimer(start, wait);
      else start();
    });
  }

  return {
    supported,
    speak,
    cancel: () => stop(),
    setMuted: (value) => {
      muted = Boolean(value);
      if (muted) stop();
    },
    isMuted: () => muted,
    get current() {
      return current;
    },
  };
}
