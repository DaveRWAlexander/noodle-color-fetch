import { createGame } from './game.js';
import { colorsMode } from './modes/colors.js';
import { createSpeaker } from './speech.js';
import { noodleSvg, boneSvg } from './noodle.js';

const params = new URLSearchParams(location.search);
// ?fast is for automated tests. Reduced motion skips the running animation
// but keeps the pauses, so a child still has time to hear the praise.
const testMode = params.has('fast');
const fast = testMode || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ms = (value) => (fast ? 1 : value);
const wait = (value) =>
  new Promise((resolve) => setTimeout(resolve, testMode ? 600 : value));

const mode = colorsMode; // future: pick shapes or numbers here
const game = createGame(mode);
const speaker = createSpeaker();

const $ = (id) => document.getElementById(id);
const app = $('app');
const bubble = $('bubble');
const tray = $('tray');
const noodle = $('noodle');
const bones = $('bones');

noodle.innerHTML = noodleSvg();
$('start-noodle').innerHTML = noodleSvg();
const mouthBall = noodle.querySelector('#noodle-mouth-ball');

let busy = false;
let currentPrompt = '';

function say(text) {
  bubble.textContent = text;
  bubble.classList.remove('pop');
  void bubble.offsetWidth; // restart the pop animation
  bubble.classList.add('pop');
  speaker.speak(text);
}

function renderBones(score) {
  const shown = score % 10;
  bones.innerHTML = Array.from({ length: shown }, () => `<span class="bone">${boneSvg()}</span>`).join('');
  bones.setAttribute('aria-label', `Balls found: ${score}`);
  bones.dataset.score = String(score);
}

function startRound() {
  const { choices, target } = game.nextRound();
  app.dataset.target = target.id;
  tray.dataset.count = String(choices.length);
  tray.innerHTML = '';
  for (const item of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ball';
    button.dataset.item = item.id;
    button.setAttribute('aria-label', mode.label(item));
    button.innerHTML = mode.render(item);
    button.addEventListener('click', () => onPick(button, item));
    tray.append(button);
  }
  currentPrompt = mode.prompt(target);
  say(currentPrompt);
  busy = false;
}

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

async function fetchBall(button, item) {
  const from = centerOf(noodle);
  const to = centerOf(button);
  const dx = to.x - from.x;
  const dy = to.y - from.y - noodle.offsetHeight * 0.25;
  const face = dx < 0 ? -1 : 1;

  noodle.classList.add('running');
  const go = noodle.animate(
    [
      { transform: 'translate(0,0) scaleX(1)' },
      { transform: `translate(${dx}px, ${dy}px) scaleX(${face})` },
    ],
    { duration: ms(650), easing: 'ease-in', fill: 'forwards' },
  );
  await go.finished;

  button.classList.add('taken');
  mouthBall.setAttribute('fill', mode.carryColor(item));
  mouthBall.setAttribute('visibility', 'visible');

  const back = noodle.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scaleX(${-face})` },
      { transform: 'translate(0,0) scaleX(1)' },
    ],
    { duration: ms(650), easing: 'ease-out', fill: 'forwards' },
  );
  await back.finished;
  noodle.classList.remove('running');
  go.cancel();
  back.cancel();
}

function party(colorHex) {
  if (fast) return;
  const layer = $('party');
  for (let i = 0; i < 18; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = i % 2 ? colorHex : '#ffd54f';
    bit.style.animationDelay = `${Math.random() * 300}ms`;
    layer.append(bit);
    setTimeout(() => bit.remove(), 1800);
  }
}

async function onPick(button, item) {
  if (busy) return;
  const result = game.guess(item.id);
  if (!result) return;

  if (!result.correct) {
    button.classList.remove('wiggle');
    void button.offsetWidth;
    button.classList.add('wiggle');
    noodle.classList.remove('tilt');
    void noodle.offsetWidth;
    noodle.classList.add('tilt');
    say(mode.retry(result.guessed, result.target));
    if (result.showHint) {
      tray.querySelector(`[data-item="${result.target.id}"]`)?.classList.add('hint');
    }
    return;
  }

  busy = true;
  tray.querySelectorAll('.ball').forEach((b) => b.classList.remove('hint'));
  await fetchBall(button, item);
  renderBones(result.score);
  noodle.classList.add('happy');
  party(mode.carryColor(item));
  say(result.milestone ? mode.milestone(result.score) : mode.praise(item));
  await wait(result.milestone ? 3200 : 2200);
  noodle.classList.remove('happy');
  mouthBall.setAttribute('visibility', 'hidden');
  startRound();
}

$('play').addEventListener('click', () => {
  app.dataset.state = 'playing';
  renderBones(0);
  startRound();
});

$('replay').addEventListener('click', () => {
  if (currentPrompt) say(currentPrompt);
});

fetch('version.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((info) => {
    if (info?.version) $('version').textContent = info.version;
  })
  .catch(() => {});
