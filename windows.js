/* Peeti: Y2K pop-up "browser windows" for needs, HP and skills. Close (X), maximize (square), minimize (V). */
(function () {
'use strict';
var D = {
  food:   { grp: 'Needs', name: 'Food', color: '#ff8c1a', sub: 'Care: Feed', body: ['Food is your Peeti\'s tummy. Tap <b>Feed</b> to add <b>+30</b>.', 'It drains about <b>6 an hour</b> in real time, even while you are away.'], tips: ['Training a skill costs some Food, so keep it topped up.', 'A need at 90 or more is already full and can not be fed.', 'Any need under 20 starts draining HP.'] },
  clean:  { grp: 'Needs', name: 'Clean', color: '#33ccf2', sub: 'Care: Clean', body: ['Clean keeps your Peeti sparkly. Tap <b>Clean</b> to add <b>+40</b>.', 'It drains about <b>6 an hour</b>.'], tips: ['If Clean is low, training earns less XP.', 'The Self Care skill makes Clean drain slower.', 'A need at 90 or more can not be cared for.'] },
  love:   { grp: 'Needs', name: 'Love', color: '#ff6bb3', sub: 'Care: Nurture', body: ['Love is cuddles and attention. Tap <b>Nurture</b> to add <b>+30</b>.', 'It drains about <b>5 an hour</b>.'], tips: ['Training adds a little Love back.', 'Keep it up and your pet is much less likely to be sad or grumpy.'] },
  energy: { grp: 'Needs', name: 'Energy', color: '#8040e6', sub: 'Care: Chill', body: ['Energy is how rested your Peeti feels. Tap <b>Chill</b> to add <b>+40</b>.', 'It drains the slowest, about <b>3 an hour</b>.'], tips: ['Training costs some Energy.', 'Low Energy is what makes a Peeti sleepy.'] },
  'hp-care':    { grp: 'HP', name: 'Care raises HP', color: '#ffe626', sub: 'HP', body: ['Every care you give adds <b>+3 HP</b>.', 'Endurance training makes that <b>+4</b>, then <b>+5</b>.'], tips: ['Two cares plus one practice makes a round.', 'Full needs can not be cared for, so spread your cares around.'] },
  'hp-neglect': { grp: 'HP', name: 'Neglect drains HP', color: '#ff6bb3', sub: 'HP', body: ['While <b>any need is below 20</b>, your Peeti loses <b>4 HP an hour</b>.'], tips: ['The fix is simple: care for the lowest need first.', 'Nothing is ever lost forever. HP can always be built back up.'] },
  'hp-heal':    { grp: 'HP', name: 'Happiness heals', color: '#66d933', sub: 'HP', body: ['While the <b>average of the four needs is above 60</b>, your Peeti slowly regains <b>+1 HP an hour</b>.', 'Charisma makes that up to <b>+2</b>.'], tips: ['Even a little care each day keeps the average healthy.'] },
  'hp-nap':     { grp: 'HP', name: 'Zero is just a nap', color: '#8040e6', sub: 'HP', body: ['At <b>0 HP</b> your Peeti curls up for a nap.', 'Nothing is lost. Any care wakes it up gently.'], tips: ['Peeti is meant to be relaxing, so there is no game over.'] },
  smarts:   { grp: 'Skills', name: 'Intelligence', color: '#f22633', sub: 'Brainiac &middot; Read', body: ['Practice <b>Read</b> and your Peeti pulls on its glasses and gets smarter.', 'It also helps in the brain games.'], tips: ['Earns XP toward the Brainiac look.', 'Costs a little Energy and Food, and adds a bit of Love.'] },
  brawn:    { grp: 'Skills', name: 'Endurance', color: '#ff8c1a', sub: 'Marathoner &middot; Lift', body: ['Practice <b>Lift</b> to build stamina.', 'Each care then gives more HP: <b>+4</b>, then <b>+5</b>.'], tips: ['The best pick if you like to check in less often.'] },
  selfcare: { grp: 'Skills', name: 'Self Care', color: '#33ccf2', sub: 'Sparkler &middot; Wash', body: ['Practice <b>Wash</b> to become a Sparkler.', '<b>Clean drains slower</b> and there are <b>fewer nightmares</b>.'], tips: ['Pairs nicely with a busy day: less upkeep.'] },
  charm:    { grp: 'Skills', name: 'Charisma', color: '#ff6bb3', sub: 'Charmer &middot; Flip', body: ['Practice <b>Flip</b> to become a Charmer.', 'HP comes back <b>faster</b> when your pet is happy (up to +2 an hour).'], tips: ['Also boosts social skills when Peetis meet nearby.'] },
  tricks:   { grp: 'Skills', name: 'Agility', color: '#8040e6', sub: 'Acrobat &middot; Juggle', body: ['Practice <b>Juggle</b> to become an Acrobat.', 'Nightmare fights get <b>easier to win</b>.'], tips: ['Your Peeti takes on the color of its strongest skill, so purple means Agility.'] }
};
var ORDER = ['food','clean','love','energy','hp-care','hp-neglect','hp-heal','hp-nap','smarts','brawn','selfcare','charm','tricks'];
var win = null, chip = null, lastFocus = null;

function side(cur) {
  var out = '', grp = '';
  ORDER.forEach(function (k) {
    var d = D[k];
    if (d.grp !== grp) { grp = d.grp; out += '<div class="w-grp">' + grp + '</div>'; }
    out += '<button class="w-link' + (k === cur ? ' on' : '') + '" data-k="' + k + '">' + d.name + '</button>';
  });
  return out;
}
function content(k) {
  var d = D[k];
  return '<div class="w-band" style="background:' + d.color + '"></div>' +
    '<h3>' + d.name + '</h3><p class="w-sub">' + d.sub + '</p>' +
    d.body.map(function (p) { return '<p>' + p + '</p>'; }).join('') +
    '<ul>' + d.tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
}
function render(k) {
  win.querySelector('.w-title').textContent = 'Peeti - ' + D[k].name;
  win.querySelector('.w-addr').textContent = 'peeti://' + D[k].grp.toLowerCase() + '/' + k;
  win.querySelector('.w-side').innerHTML = side(k);
  win.querySelector('.w-main').innerHTML = content(k);
  win.dataset.k = k;
}
function showChip(on) {
  if (!chip) {
    chip = document.createElement('button');
    chip.className = 'w-chip';
    chip.addEventListener('click', restore);
    document.body.appendChild(chip);
  }
  chip.hidden = !on;
  if (on) chip.textContent = '▣ ' + D[win.dataset.k].name;
}
function restore() { if (!win) return; win.hidden = false; showChip(false); win.querySelector('.w-close').focus(); }
function closeWin() {
  if (win) { win.remove(); win = null; }
  showChip(false);
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function open(k, from) {
  if (window.peetiTrack) window.peetiTrack('popup_open', { topic: k });
  if (win) { win.hidden = false; showChip(false); render(k); return; }
  lastFocus = from;
  win = document.createElement('div');
  win.className = 'w-win';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Peeti info window');
  win.innerHTML =
    '<div class="w-bar"><span class="w-title"></span><span class="w-btns">' +
    '<button class="w-b w-min" aria-label="Minimize">V</button>' +
    '<button class="w-b w-max" aria-label="Full screen">□</button>' +
    '<button class="w-b w-close" aria-label="Close">X</button></span></div>' +
    '<div class="w-tool"><span class="w-addr"></span><span class="w-go">GO</span></div>' +
    '<div class="w-body"><nav class="w-side" aria-label="Topics"></nav><div class="w-main"></div></div>';
  document.body.appendChild(win);
  render(k);
  win.querySelector('.w-close').addEventListener('click', closeWin);
  win.querySelector('.w-min').addEventListener('click', function () { win.hidden = true; showChip(true); });
  win.querySelector('.w-max').addEventListener('click', function () {
    var on = win.classList.toggle('full');
    this.setAttribute('aria-label', on ? 'Restore size' : 'Full screen');
  });
  win.querySelector('.w-side').addEventListener('click', function (e) {
    var b = e.target.closest('.w-link'); if (b) render(b.dataset.k);
  });
  win.querySelector('.w-bar').addEventListener('dblclick', function () { win.querySelector('.w-max').click(); });
  win.querySelector('.w-close').focus();
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && win && !win.hidden) closeWin();
});
document.querySelectorAll('[data-win]').forEach(function (el) {
  if (!el.querySelector('.more')) {
    var m = document.createElement('span');
    m.className = 'more';
    m.textContent = 'click for more \u25B8';
    el.appendChild(m);
  }
  var go = function () { open(el.dataset.win, el); };
  el.addEventListener('click', go);
  el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});

document.querySelectorAll('[data-open]').forEach(function (el) {
  el.addEventListener('click', function () { open(el.dataset.open, el); });
});

/* Display Properties style pop-up for changing the page background. */
var THEMES = [
  ['space', 'Deep Space', 'linear-gradient(180deg,#03030a,#101040)'],
  ['ocean', 'Under The Sea', 'linear-gradient(180deg,#38b6e8,#0a3a78 70%,#06214a)'],
  ['lava', 'Lava Land', 'linear-gradient(180deg,#7a0f0f,#e8541a 60%,#2a0a0a)'],
  ['cave', 'Crystal Cave', 'linear-gradient(180deg,#2a1450,#6a3fb0 55%,#18a89a)'],
  ['rainbow', 'Rainbow Sky', 'linear-gradient(180deg,#5b4a8a,#e8708a 45%,#ffb050 75%,#ffe08a)']
];
function openBg() {
  function applyTheme() { if (P) P.setTheme(sel); if (window.peetiTrack) window.peetiTrack('background_change', { theme: sel }); }
  if (window.peetiTrack) window.peetiTrack('bg_dialog_open');
  if (win) { win.remove(); win = null; showChip(false); }
  lastFocus = document.getElementById('bgBtn');
  var P = window.__peeti, sel = P ? P.getTheme() : 'space';
  win = document.createElement('div');
  win.className = 'w-win bgwin';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Change background');
  win.dataset.k = 'bg';
  win.innerHTML =
    '<div class="w-bar"><span class="w-title">Display Properties</span><span class="w-btns">' +
    '<button class="w-b w-min" aria-label="Minimize">V</button>' +
    '<button class="w-b w-max" aria-label="Full screen">\u25A1</button>' +
    '<button class="w-b w-close" aria-label="Close">X</button></span></div>' +
    '<div class="xp-tabs" aria-hidden="true"><span class="on">Background</span><span>Screen Saver</span><span>Appearance</span></div>' +
    '<div class="xp-body">' +
    '<div class="xp-mon"><div class="xp-screen" id="xpPrev"></div><div class="xp-stand"></div></div>' +
    '<p class="xp-lbl">Background:</p>' +
    '<div class="xp-list" role="listbox" aria-label="Backgrounds"></div>' +
    '<div class="xp-btns"><button class="xp-b" id="xpOk">OK</button><button class="xp-b" id="xpCancel">Cancel</button><button class="xp-b" id="xpApply">Apply</button></div>' +
    '</div>';
  document.body.appendChild(win);
  var list = win.querySelector('.xp-list'), prev = win.querySelector('#xpPrev');
  function paint() {
    var t = THEMES.filter(function (x) { return x[0] === sel; })[0];
    prev.style.background = t[2];
    list.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.t === sel)); });
  }
  THEMES.forEach(function (t) {
    var b = document.createElement('button');
    b.setAttribute('role', 'option'); b.dataset.t = t[0]; b.textContent = t[1];
    b.addEventListener('click', function () { sel = t[0]; paint(); });
    b.addEventListener('dblclick', function () { applyTheme(); closeWin(); });
    list.appendChild(b);
  });
  paint();
  win.querySelector('.w-close').addEventListener('click', closeWin);
  win.querySelector('#xpCancel').addEventListener('click', closeWin);
  win.querySelector('#xpApply').addEventListener('click', applyTheme);
  win.querySelector('#xpOk').addEventListener('click', function () { applyTheme(); closeWin(); });
  win.querySelector('.w-min').addEventListener('click', function () { win.hidden = true; showChip(true); });
  win.querySelector('.w-max').addEventListener('click', function () { win.classList.toggle('full'); });
  win.querySelector('.xp-list button[aria-selected="true"]').focus();
}
var bgBtn = document.getElementById('bgBtn');
if (bgBtn) bgBtn.addEventListener('click', openBg);
})();
