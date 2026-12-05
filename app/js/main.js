import { createGame } from './game.js';
import { colorsMode } from './modes/colors.js';
import { createSpeaker } from './speech.js';
import { createNarrator } from './narrator.js';
import { loadClips } from './voice.js';
import { noodleHtml, starSvg, handSvg, nextArrowSvg, MOUTH, allPoseUrls, poseUrl } from './noodle.js';
import { roomSvg } from './room.js';
import { progressFor } from './progress.js';

const params = new URLSearchParams(location.search);
// ?fast is for automated tests: no speech, no waiting, no auto-advance.
// Reduced motion only skips animations; Noodle still finishes every sentence.
const testMode = params.has('fast');
const reduced = testMode || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ms = (value) => (reduced ? 1 : value);
const AUTO_NEXT_MS = 6000;
const sleep = (t) => new Promise((resolve) => setTimeout(resolve, t));
const PER_STAR = 5;

const mode = colorsMode; // future: shapes, numbers, letters
const game = createGame(mode, { levelUpEvery: PER_STAR });
const speaker = createSpeaker(); // browser voice, only a backup now
const narrator = createNarrator({ speaker });
if (testMode) narrator.setMuted(true);
const clipsReady = loadClips().then((clips) => narrator.setClips(clips));

const $ = (id) => document.getElementById(id);
const app = $('app');
const taskText = $('task-text');
const bubble = $('bubble');
const tray = $('tray');
const noodle = $('noodle');
const hand = $('hand');
const nextBtn = $('next');

$('room').innerHTML = roomSvg('tall') + roomSvg('wide');
noodle.innerHTML = noodleHtml();
$('start-noodle').innerHTML = noodleHtml({ withIds: false });
$('star').innerHTML = starSvg();
hand.innerHTML = handSvg();
nextBtn.innerHTML = nextArrowSvg();
const noodleImg = $('noodle-img');

// Load every pose now so swapping pictures never flickers.
for (const url of allPoseUrls(mode.items.map((item) => item.id))) {
  const img = new Image();
  img.src = url;
}

let poseTimer = null;
function setPose(pose, color) {
  clearTimeout(poseTimer);
  noodleImg.src = poseUrl(pose, color);
  noodleImg.dataset.pose = pose;
}

let busy = false;
let currentPrompt = '';
let autoNext = null;

function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}

/** Noodle says a line in the bubble. Resolves when the line has been spoken. */
function noodleSays(text) {
  bubble.textContent = text;
  restart(bubble, 'pop');
  return narrator.speak(text);
}

function showHand(el, where = 'below') {
  const r = el.getBoundingClientRect();
  const size = hand.offsetWidth || 74;
  hand.hidden = false;
  const x = where === 'below' ? r.left + r.width / 2 : r.left + r.width * 0.2;
  hand.style.left = `${x - size * 0.42}px`;
  hand.style.top = where === 'below' ? `${r.bottom - r.height * 0.15}px` : `${r.top + r.height * 0.35}px`;
  hand.dataset.for = el.dataset.item ?? el.id;
}

function hideHand() {
  hand.hidden = true;
  delete hand.dataset.for;
}

function renderProgress(score, { celebrate = false } = {}) {
  const { fill, stars, full } = progressFor(score, PER_STAR, { celebrate });
  const barFill = $('bar-fill');
  barFill.style.setProperty('--fill', String(fill));
  barFill.dataset.fill = String(fill);
  const count = $('star-count');
  count.hidden = stars === 0;
  count.textContent = String(stars);
  const progress = $('progress');
  progress.dataset.score = String(score);
  progress.setAttribute('aria-label', `Balls found: ${score}`);
  if (full) restart($('star'), 'pop');
}

function startRound() {
  clearTimeout(autoNext);
  hideHand();
  nextBtn.disabled = true;
  noodle.classList.remove('happy');
  setPose('sit');
  bubble.textContent = '';
  renderProgress(game.getState().score);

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
  taskText.innerHTML = mode.promptHtml(target);
  narrator.speak(currentPrompt);
  busy = false;
}

/** The ball arcs into Noodle's mouth while he hops toward it. */
async function fetchBall(button, item) {
  const b = button.getBoundingClientRect();
  const n = noodle.getBoundingClientRect();
  const mouth = { x: n.left + n.width * MOUTH.x, y: n.top + n.height * MOUTH.y };
  const dx = mouth.x - (b.left + b.width / 2);
  const dy = mouth.y - (b.top + b.height / 2);
  const scale = (n.width * MOUTH.size) / b.width;
  const lean = dx > 0 ? -1 : 1;

  const flyer = button.querySelector('svg').cloneNode(true);
  // The ball art has a white rim; the mouth ball is the inner part, so scale to match.
  flyer.classList.add('flyer');
  Object.assign(flyer.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  document.body.append(flyer);
  button.classList.add('taken');

  const hop = noodle.animate(
    [
      { transform: 'translate(0, 0) rotate(0)' },
      { transform: `translate(${lean * 6}%, -9%) rotate(${lean * 5}deg)` },
      { transform: 'translate(0, 0) rotate(0)' },
    ],
    { duration: ms(800), easing: 'ease-in-out' },
  );
  const fly = flyer.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - Math.max(80, Math.abs(dx) * 0.4)}px) scale(${(1 + scale) / 2}) rotate(200deg)` },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(360deg)` },
    ],
    { duration: ms(800), easing: 'ease-in-out', fill: 'forwards' },
  );
  await Promise.all([fly.finished, hop.finished]);
  setPose('fetch', item.id);
  await noodleImg.decode().catch(() => {});
  flyer.remove();
}

function party(colorHex) {
  if (reduced) return;
  const layer = $('party');
  const shapes = ['50%', '4px'];
  for (let i = 0; i < 24; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = ['#ffd84d', colorHex, '#86d6cf', '#f4b3c6'][i % 4];
    bit.style.borderRadius = shapes[i % 2];
    bit.style.animationDelay = `${Math.random() * 400}ms`;
    layer.append(bit);
    setTimeout(() => bit.remove(), 2400);
  }
}

async function onPick(button, item) {
  if (busy) return;
  const result = game.guess(item.id);
  if (!result) return;

  if (!result.correct) {
    restart(button, 'wiggle');
    restart(noodle, 'tilt');
    setPose('tilt');
    poseTimer = setTimeout(() => setPose('sit'), testMode ? 50 : 2200);
    noodleSays(mode.retry(result.guessed, result.target));
    if (result.showHint) {
      showHand(tray.querySelector(`[data-item="${result.target.id}"]`));
    }
    return;
  }

  busy = true;
  hideHand();
  await fetchBall(button, item);
  renderProgress(result.score, { celebrate: true });
  noodle.classList.add('happy');
  party(mode.carryColor(item));
  // Wait for the whole sentence before offering the next round.
  const line = result.milestone ? mode.milestone(result.score) : mode.praise(item);
  // Show off the ball for at least a moment, even where speech is silent.
  await Promise.all([noodleSays(line), sleep(testMode ? 0 : 2200)]);
  setPose('happy');
  noodle.classList.remove('happy');
  nextBtn.disabled = false;
  showHand(nextBtn, 'over');
  if (!testMode) autoNext = setTimeout(startRound, AUTO_NEXT_MS);
}

nextBtn.addEventListener('click', () => {
  if (!nextBtn.disabled) startRound();
});

$('play').addEventListener('click', async () => {
  app.dataset.state = 'playing';
  // The clip list is tiny and usually loaded by now; wait for it so the very
  // first line is Noodle's real voice, then warm up the rest.
  await Promise.race([clipsReady, sleep(1500)]);
  startRound();
  narrator.preload();
});

$('replay').addEventListener('click', () => {
  if (currentPrompt) {
    bubble.textContent = '';
    narrator.speak(currentPrompt);
    restart(taskText, 'pop');
  }
});

addEventListener('resize', () => {
  const owner = hand.dataset.for;
  if (!owner || hand.hidden) return;
  const el = owner === 'next' ? nextBtn : tray.querySelector(`[data-item="${owner}"]`);
  if (el) showHand(el, owner === 'next' ? 'over' : 'below');
});

fetch('version.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((info) => {
    if (info?.version) $('version').textContent = info.version;
  })
  .catch(() => {});
