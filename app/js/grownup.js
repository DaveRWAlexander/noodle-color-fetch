/**
 * The grown-up corner on the page: the gate, the tabs, the unlock switches
 * and starting over. The screens themselves are built in grownup-view.js.
 * Opened by the small lock button, or by holding the version number for
 * 3 seconds; either way a grown-up answers a sum first.
 */
import { mathGate, checkGate, progressHtml, rewardsHtml } from './grownup-view.js';
import { toCsv, recordGift, newStats } from './stats.js';
import { unlockGift, lockGift, unlockAll, resetSave } from './trunk.js';
import { GIFTS } from './gifts.js';

/**
 * `game` gives the corner the save and stats, and lets it change them:
 * getSave(), setSave(save), getStats(), setStats(stats), onOpen(), onClose().
 */
export function setupGrownupCorner(game, { holdMs = 3000 } = {}) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('grownup');
  const gateForm = $('gu-gate');
  const answer = $('gu-answer');
  const corner = $('gu-corner');
  let gate = null;

  function newSum(message = '') {
    gate = mathGate();
    $('gu-sum').textContent = gate.text;
    dialog.dataset.answer = String(gate.answer); // for the browser tests
    answer.value = '';
    $('gu-gate-msg').textContent = message;
  }

  function open() {
    if (dialog.open) return;
    game.onOpen?.();
    newSum();
    gateForm.hidden = false;
    corner.hidden = true;
    dialog.classList.remove('full');
    dialog.showModal();
    answer.focus();
  }

  function close() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('close', () => {
    hideConfirm();
    game.onClose?.();
  });

  gateForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!checkGate(gate, answer.value)) {
      newSum('Not quite. Here is another one.');
      answer.focus();
      return;
    }
    gateForm.hidden = true;
    corner.hidden = false;
    dialog.classList.add('full');
    showTab('progress');
  });
  $('gu-gate-cancel').addEventListener('click', close);
  $('grownup-close').addEventListener('click', close);

  // ---------- Tabs ----------
  const TABS = ['progress', 'rewards', 'settings'];
  function showTab(name) {
    for (const t of TABS) {
      $(`gu-tab-${t}`).setAttribute('aria-selected', String(t === name));
      $(`gu-${t}`).hidden = t !== name;
    }
    if (name === 'progress') $('gu-progress').innerHTML = progressHtml(game.getStats(), game.getSave());
    if (name === 'rewards') renderRewards();
    corner.querySelector('.gu-scroll').scrollTop = 0;
  }
  for (const t of TABS) $(`gu-tab-${t}`).addEventListener('click', () => showTab(t));

  // ---------- Rewards ----------
  function renderRewards() {
    const panel = $('gu-rewards');
    const y = corner.querySelector('.gu-scroll').scrollTop;
    panel.innerHTML = rewardsHtml(game.getSave());
    corner.querySelector('.gu-scroll').scrollTop = y;
  }
  $('gu-rewards').addEventListener('click', (event) => {
    const sw = event.target.closest('[data-gift]');
    const all = event.target.closest('#gu-unlock-all');
    if (!sw && !all) return;
    const before = game.getSave();
    const save = all ? unlockAll(before) : sw.getAttribute('aria-checked') === 'true' ? lockGift(before, sw.dataset.gift) : unlockGift(before, sw.dataset.gift);
    let stats = game.getStats();
    const t = Date.now();
    for (const g of GIFTS) {
      const had = before.gifts.includes(g.id);
      const has = save.gifts.includes(g.id);
      if (had !== has) stats = recordGift(stats, { t, id: g.id, how: has ? 'unlocked' : 'locked' });
    }
    game.setStats(stats);
    game.setSave(save);
    renderRewards();
  });

  // ---------- Settings ----------
  function hideConfirm() {
    $('gu-confirm').hidden = true;
    $('reset').hidden = false;
  }
  $('reset').addEventListener('click', () => {
    $('gu-confirm').hidden = false;
    $('reset').hidden = true;
  });
  $('gu-reset-no').addEventListener('click', hideConfirm);
  $('gu-reset-yes').addEventListener('click', () => {
    if ($('gu-reset-stats').checked) game.setStats(newStats());
    game.setSave(resetSave(), { reset: true });
    hideConfirm();
    close();
  });
  $('gu-csv').addEventListener('click', () => {
    const blob = new Blob([toCsv(game.getStats())], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `noodle-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  // ---------- Ways in ----------
  $('grownup-btn').addEventListener('click', open);
  const version = $('version');
  let holdTimer = null;
  version.addEventListener('pointerdown', () => {
    holdTimer = setTimeout(open, holdMs);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
    version.addEventListener(ev, () => clearTimeout(holdTimer));
  }
  const versionText = () => ($('gu-version').textContent = version.textContent);
  new MutationObserver(versionText).observe(version, { childList: true, characterData: true, subtree: true });
  versionText();

  return { open, close };
}
