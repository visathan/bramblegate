// Screens, input, sound and effects. Rules live in sim.js, drawing in art.js.
{
const $ = id => document.getElementById(id), S = Sim, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'bramblegate1', fresh = { stars: [], gold: 0, ups: {}, learned: 0, own: [], team: null, train: {}, best: 0, bestForts: 0, gift: '', streak: 0, day: null, seen: [], vMus: .6, vFx: .8, fast: false, hero: 'bear', xp: {}, relics: {}, worn: [], chests: 0, chested: [], fused: [], rush: 0, life: {}, goals: {} };
let save = { ...fresh }; try { save = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (save.mute) save.vMus = save.vFx = 0; if (save.quiet) save.vMus = 0; delete save.mute; delete save.quiet; // on and off switches from older versions
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const open = () => Math.min(S.STAGES, save.stars.filter(Boolean).length + 1);
let sel = open(), wsel = S.worldOf(sel), tab = 'tPlay', g = null, paused = false, L = null, back = null, maxD = 2, W = 0, H = 0, D = 1, T = 0;
let drag = null, picked = -1, aim = null, fx = [], shake = 0, note = '', noteT = 0;
const cv = $('cv'), c = cv.getContext('2d');

// ---------- sound (made in sound.js) ----------
let ac = null, snd = null;
const loud = () => snd?.volume(save.vMus, save.vFx);
const wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); snd = new Sound.Player(ac); snd.warm(); loud(); } if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} };
const play = (k, o) => { if (snd && save.vFx > 0 && ac.state === 'running') snd.play(k, o); };
const pan = x => Math.max(-.6, Math.min(.6, (x / W - .5) * 1.2));
addEventListener('pointerdown', wake, true);

// ---------- home ----------
const stars = n => [1, 2, 3].map(i => `<i class="star${i <= n ? ' got' : ''}"></i>`).join('');
const coin = '<i class="coin"></i>', ENDLESS_AT = 5; // endless opens once stage 4 is won
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const owned = k => save.own.includes(k) || (S.KINDS[k].from || 99) <= open();
function team() { // the saved team, or the free critters until the player picks one; new free ones fill empty places
  const free = Object.keys(S.KINDS).filter(owned), t = (save.team || free).filter(owned).slice(0, S.TEAM);
  if (save.team) for (const k of free) if (S.KINDS[k].from && !save.seen.includes(k) && !t.includes(k) && t.length < S.TEAM) t.push(k);
  return t;
}
function daily() { const d = today(); if (!save.day || save.day.d < d) { save.day = { d, q: S.quests(d, open() >= ENDLESS_AT) }; keep(); } return save.day; }
const heroOk = k => k.includes('+') ? save.fused.includes(k) && !!S.hero(k) : S.hero(k)?.after < open(), hero = () => heroOk(save.hero) ? save.hero : 'bear', heroLv = k => S.heroLevel(save.xp[k] || 0);
const wornMax = () => open() > 24 ? 3 : 2, worn = () => Object.fromEntries(save.worn.slice(0, wornMax()).filter(k => save.relics[k]).map(k => [k, save.relics[k]]));
// One chest for each boss stage won and each five forts of the endless record. Progress from older versions counts too.
function findChests() {
  const due = []; for (let n = 4; n <= S.STAGES; n += 4) if (save.stars[n]) due.push('s' + n); for (let f = 5; f <= save.bestForts; f += 5) due.push('e' + f); for (let t = 1; t <= save.rush; t++) due.push('r' + t);
  const add = due.filter(k => !save.chested.includes(k)); if (add.length) { save.chested = [...save.chested, ...add]; save.chests += add.length; keep(); } return add.length;
}
const goalHave = k => ({ stars: () => save.stars.reduce((a, b) => a + (b || 0), 0), forts: () => save.bestForts, fusions: () => save.fused.length, rush: () => save.rush, kinds: () => Object.keys(S.KINDS).filter(owned).length, relics: () => Object.keys(save.relics).length }[k] || (() => save.life[k] || 0))();
const goalNow = k => { const t = save.goals[k] || 0, s = S.GOALS[k].steps[t], have = goalHave(k); return { t, s, have, ready: !!s && have >= s[0] }; };
const sheet = (k, lv = 1) => S.sheet(k, lv, { ups: save.ups, train: save.train, heroLv: S.hero(k) && heroLv(k).lv, reached: open() });
const TOP = lv => ({ hp: 340 * 2.3 ** (lv - 1), dmg: 32 * 2.15 ** (lv - 1), dps: 32 * 2.15 ** (lv - 1), rate: 2, range: 30, speed: 14 });
function numbers(k, lv = 1, heroAt = 0) { // bars compare with the strongest of the same level
  const s = heroAt ? S.sheet(k, 1, { ups: save.ups, heroLv: heroAt, reached: open() }) : sheet(k, lv), big = S.hero(k) ? S.sheet(k, 1, { ups: { might: 15 }, heroLv: S.HERO_MAX, reached: S.STAGES }) : null, top = big ? { ...TOP(1), hp: Math.max(big.hp, 1), dmg: big.dmg, dps: big.dps } : TOP(lv);
  return `<dl class="stats">${[['hp', 'Health'], ['dmg', 'Attack'], ['rate', 'Attack speed', '/s'], ['dps', 'Damage a second'], ['range', 'Range'], ['speed', 'Move speed']].map(([q, name, unit = '']) => `<div><dt>${name}</dt><dd>${s[q]}${unit}</dd><i style="--v:${Math.min(1, s[q] / top[q]).toFixed(2)}"></i></div>`).join('')}</dl>${s.more.length ? `<ul class="more">${s.more.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`;
}
let view = '', evolving = false, parts = []; // heroes screen: the hero shown, and the ones picked to evolve
const RUSH_AT = 13, evoCost = () => S.EVOLVE[parts.length];
function heroMenu() {
  const now = hero(); if (!view || !S.hero(view)) view = now;
  $('listV').hidden = evolving; $('evoV').hidden = !evolving; $('mList').setAttribute('aria-pressed', !evolving); $('mEvo').setAttribute('aria-pressed', evolving);
  $('roster').innerHTML = [...Object.keys(S.HEROES), ...save.fused].map(k => `<button data-v="${k}" class="${k.includes('+') ? 'evo' : ''}" aria-pressed="${k === view}"><canvas data-h="${k}"></canvas>${k.includes('+') ? S.hero(k).name : S.hero(k).name.split(' ')[0]}${k === now ? ' ✓' : ''}</button>`).join('');
  const k = view, d = S.hero(k), l = heroLv(k), ok = heroOk(k), top = l.lv >= S.HERO_MAX;
  $('heroes').innerHTML = `<article><canvas data-h="${k}" role="img" aria-label="${d.name}"></canvas><h3>${d.name}${ok ? `, level ${l.lv}` : ''}</h3><p>${d.what}</p><button data-hero="${k}" class="${now === k ? 'in' : ''}" ${ok ? '' : 'disabled'}>${!ok ? `Win stage ${d.after}` : now === k ? 'Chosen' : 'Choose'}</button><div class="wide">${ok ? `<div class="bar xp"><i style="transform:scaleX(${top ? 1 : l.xp / l.need})"></i><span>${top ? 'Top level' : `${l.xp} of ${l.need} experience to level ${l.lv + 1}`}</span></div>` : ''}${numbers(k)}</div></article>`;
  // evolve
  const c = evoCost(), id = S.fuseId(parts), have = save.fused.includes(id), n = parts.length;
  $('parts').innerHTML = Object.entries(S.HEROES).map(([k, d]) => { const ok = heroOk(k), on = parts.includes(k), lv = heroLv(k).lv; return `<button data-p="${k}" aria-pressed="${on}" ${!ok || (!on && n > 2) ? 'disabled' : ''}><canvas data-h="${k}"></canvas>${d.name.split(' ')[0]}<small>${ok ? `Level ${lv}` : `Win stage ${d.after}`}</small></button>`; }).join('');
  if (n < 2) { $('evo').innerHTML = `<p>${n ? 'Pick one more hero to see what they become.' : 'Two heroes need level 3 each. Three heroes need level 5 each and make the strongest form.'} Heroes resting at home also gain some experience from every battle.</p>`; return; }
  const e = S.hero(id), weak = parts.filter(k => heroLv(k).lv < c.lv).map(k => S.hero(k).name.split(' ')[0]), start = S.heroLevel(startXp()).lv;
  $('evo').innerHTML = `<canvas data-h="${id}" data-big="1" role="img" aria-label="${e.name}"></canvas><div><h3>${e.name}</h3><p>${e.what} Skill: ${e.skill}. ${have ? 'You already have this hero.' : `Starts at level ${start}.`}</p>${numbers(id, 1, have ? heroLv(id).lv : start)}
    ${have ? `<button class="go" data-see="${id}">See hero</button>` : `<button class="go" id="evoB" ${weak.length || save.gold < c.gold ? 'disabled' : ''}>Evolve ${coin}${c.gold}</button>${weak.length ? `<p style="margin-top:8px">${weak.join(' and ')} must reach level ${c.lv} first.</p>` : save.gold < c.gold ? `<p style="margin-top:8px">You need ${c.gold - save.gold} more gold.</p>` : ''}`}</div>`;
}
const startXp = () => Math.round(parts.reduce((s, k) => s + (save.xp[k] || 0), 0) / parts.length);
function evolveHeroes() {
  const c = evoCost(), id = S.fuseId(parts); if (!c || save.fused.includes(id) || parts.some(k => !heroOk(k) || heroLv(k).lv < c.lv) || save.gold < c.gold) return;
  save.gold -= c.gold; save.xp = { ...save.xp, [id]: startXp() }; save.fused = [...save.fused, id]; save.hero = view = id; const ks = id.split('+'), d = S.hero(id); keep(); wake(); play('growth');
  card(`<canvas id="show"></canvas><div id="born" ${calm ? '' : 'style="visibility:hidden"'}><h2>${d.name}</h2><p>${d.what}</p><div class="row"><button data-a="ok">Great</button></div></div>`, { ok: () => { $('over').hidden = true; evolving = false; parts = []; menu(); $('tHero').scrollTop = 0; } });
  const b = $('show'), w = b.clientWidth, h = b.clientHeight, x = b.getContext('2d'); b.width = w * D; b.height = h * D; let t0 = 0, rang = false;
  const go = now => {
    if (!b.isConnected || $('over').hidden) return; t0 ||= now; const t = calm ? 9 : (now - t0) / 1000, q = Math.min(1, t / 1.7), cx = w / 2, cy = h * .84; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, w, h);
    if (q < 1) ks.forEach((k, i) => { const a = i / ks.length * Math.PI * 2 + q * q * 13, R = w * .3 * (1 - q * q); x.globalAlpha = 1; Art.critter(x, k, 1, cx + Math.cos(a) * R, cy - 24 + Math.sin(a) * R * .35, 84, { t: t * 2, walk: 1, dpr: D, hit: q > .75 && (t * 14 | 0) % 2 ? .1 : 0 }); });
    else {
      if (!rang) { rang = true; play('evolve'); play('win', { vol: .7 }); $('born').style.visibility = ''; }
      const s = t - 1.7; x.save(); x.translate(cx, cy - 74); x.rotate(t * .4); x.fillStyle = '#ffd23e'; for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(-13, -150); x.lineTo(13, -150); x.fill(); } x.restore();
      Art.critter(x, id, 1, cx, cy, Math.min(142, h * .53), { t, dpr: D, pop: calm ? 1 : 1 + Math.max(0, .35 - s) * Math.cos(s * 22) });
      if (s < .5 && !calm) { x.fillStyle = `rgba(255,255,255,${1 - s * 2})`; x.fillRect(0, 0, w, h); }
    }
    if (!calm) requestAnimationFrame(go);
  }; go(performance.now());
}
const form = {}; // which of the five forms each critter card is showing
const giftNow = () => S.gift(save.gift, save.streak, today());
function pay(n) { if (n > save.gold) return false; save.gold -= n; wake(); play('buy'); return true; }
function home() {
  bank(); g = null; $('over').hidden = true; $('game').hidden = true; $('home').hidden = false; daily(); findChests(); menu(); size();
}
function menu() {
  const o = open(), t = team(), gi = giftNow(), q = save.day.q;
  for (const e of document.querySelectorAll('.g')) e.textContent = save.gold;
  for (const b of $('nav').children) { b.setAttribute('aria-current', b.dataset.t === tab); $(b.dataset.t).hidden = b.dataset.t !== tab; }
  $('nav').lastElementChild.classList.toggle('dot', gi.ready || q.some(x => x.have >= x.n && !x.got) || Object.keys(S.GOALS).some(k => goalNow(k).ready));
  $('nav').children[3].classList.toggle('dot', save.chests > 0);
  // play
  $('worlds').innerHTML = S.WORLDS.map((w, i) => `<button data-w="${i}" class="${i === wsel ? 'on' : ''}" ${i * S.PER + 1 > o ? 'disabled' : ''}>${w.name}</button>`).join('');
  for (const b of $('stages').querySelectorAll('button')) b.remove(); $('stages').insertAdjacentHTML('beforeend', Array.from({ length: S.PER }, (_, i) => wsel * S.PER + i + 1).map(n => `<button data-n="${n}" ${n > o ? 'disabled' : ''} class="${S.isBoss(n) ? 'boss' : ''} ${n === sel ? 'on' : ''}" aria-label="Stage ${n}${S.isBoss(n) ? ', boss' : ''}">${n}<small>${save.stars[n] ? stars(save.stars[n]) : ''}</small></button>`).join(''));
  $('where').textContent = `Stage ${sel}` + (S.isBoss(sel) ? ': ' + S.FOES[S.WORLDS[S.worldOf(sel)].boss].name.replace('The', 'the') : '');
  const e = o >= ENDLESS_AT; $('endB').disabled = !e; $('endT').textContent = !e ? 'Win stage 4 to open it.' : save.best ? `Best score ${save.best}, with ${save.bestForts} forts broken.` : 'Break fort after fort until your gate falls.';
  const ru = o >= RUSH_AT, tier = save.rush + 1; $('rushB').disabled = !ru; $('rushB').textContent = ru ? `Fight tier ${tier}` : 'Fight'; $('rushT').textContent = ru ? 'Beat all three bosses in one battle. Each new tier is harder and wins a chest.' : 'Win stage 12 to open it.';
  // critters
  heroMenu();
  // relics
  const allTop = Object.keys(S.RELICS).every(k => save.relics[k] >= S.RELIC_MAX), w = Object.keys(worn());
  $('chestT').textContent = save.chests ? `${save.chests} ${save.chests > 1 ? 'chests' : 'chest'} to open` : 'No chests waiting'; $('chestP').textContent = allTop ? 'Every relic is at its top level.' : 'Beat a boss stage for the first time to win one, or buy one.';
  $('chestB').innerHTML = save.chests ? 'Open' : `Buy ${coin}${S.CHEST}`; $('chestB').disabled = allTop || (!save.chests && save.gold < S.CHEST);
  $('wornT').textContent = `Wearing ${w.length} of ${wornMax()}.` + (wornMax() < 3 ? ' A third place opens after stage 24.' : '');
  $('relics').innerHTML = Object.entries(S.RELICS).map(([k, d]) => { const lv = save.relics[k] || 0, on = w.includes(k); return `<article><canvas data-r="${k}"></canvas><h3>${lv ? `${d.name} ${lv}` : 'Not found yet'}</h3><p>${lv ? S.relicText(k, lv) : 'Look in chests.'}</p>${lv ? `<button data-wear="${k}" class="${on ? 'in' : ''}" ${!on && w.length >= wornMax() ? 'disabled' : ''}>${on ? 'Wearing' : 'Wear'}</button>` : ''}</article>`; }).join('');
  // achievements
  $('goals').innerHTML = Object.entries(S.GOALS).map(([k, d]) => { const o = goalNow(k), s = o.s || d.steps.at(-1), h = Math.min(o.have, s[0]); return `<div class="quest"><h3>${d.what(s[0])}</h3><div class="bar"><i style="transform:scaleX(${h / s[0]})"></i><span>${h} of ${s[0]}</span></div><button data-g="${k}" ${o.ready ? '' : 'disabled'}>${o.s ? coin + s[1] : 'Done'}</button></div>`; }).join('');
  $('kinds').innerHTML = Object.entries(S.KINDS).map(([k, d]) => {
    const has = owned(k), lv = save.train[k] || 0, p = S.trainCost(lv), inT = t.includes(k), max = lv >= S.TRAIN.max;
    const act = has ? `<button data-in="${k}" class="${inT ? 'in' : ''}" ${inT ? (t.length < 3 ? 'disabled' : '') : t.length >= S.TEAM ? 'disabled' : ''}>${inT ? 'In team' : t.length >= S.TEAM ? 'Team full' : 'Add'}</button><button data-tr="${k}" ${max || p > save.gold ? 'disabled' : ''}>${max ? 'Fully trained' : `Train ${coin}${p}`}</button>`
      : d.from ? `<button disabled>Joins at stage ${d.from}</button>` : `<button class="buy" data-buy="${k}" ${d.price > save.gold ? 'disabled' : ''}>Unlock ${coin}${d.price}</button>`;
    return `<article><canvas data-k="${k}" role="img" aria-label="${d.names.join(', ')}"></canvas><div class="forms">${d.names.map((nm, i) => `<button data-form="${i + 1}" data-k="${k}" aria-label="${nm}, level ${i + 1}" aria-pressed="${(form[k] || 1) === i + 1}"></button>`).join('')}</div><h3>${d.names[(form[k] || 1) - 1]}, level ${form[k] || 1}</h3><p>${d.role}${lv ? `, training ${lv}` : ''}. ${d.what}</p>${numbers(k, form[k] || 1)}<div class="row">${act}</div></article>`;
  }).join('');
  // upgrades
  $('ups').innerHTML = Object.entries(S.UPS).map(([k, u]) => { const lv = save.ups[k] || 0, p = S.upCost(k, lv), full = lv >= u.max; return `<div><canvas data-i="${k}"></canvas><b>${u.name} ${lv || ''}</b><p>${u.each ? (full ? `${S.SLOTS + lv} ${u.what}` : `${S.SLOTS + lv} ${u.what}, next ${S.SLOTS + lv + 1}`) : `+${Math.round(u.step * 100)}% ${u.what}`}</p><button data-u="${k}" ${full || p > save.gold ? 'disabled' : ''} aria-label="Buy ${u.name} for ${p}">${full ? 'Full' : coin + p}</button></div>`; }).join('');
  // daily
  const at = (gi.streak + 6) % 7; $('giftT').textContent = gi.ready ? (gi.streak > 1 ? `Day ${gi.streak} in a row. Keep it going!` : 'Come back every day for bigger gifts.') : `Taken today, day ${gi.streak} in a row. The next one is ready tomorrow.`;
  $('gifts').innerHTML = S.GIFTS.map((n, i) => `<div class="${i < at || (i === at && !gi.ready) ? 'got' : i === at ? 'now' : ''}"><small>Day ${i + 1}</small>${n}</div>`).join(''); $('giftB').hidden = !gi.ready;
  $('quests').innerHTML = q.map((x, i) => { const d = S.QUESTS[x.k], h = Math.min(x.n, x.have); return `<div class="quest"><h3>${d.what(x.n)}</h3><div class="bar"><i style="transform:scaleX(${h / x.n})"></i><span>${h} of ${x.n}</span></div><button data-q="${i}" ${h < x.n || x.got ? 'disabled' : ''}>${x.got ? 'Done' : coin + d.gold}</button></div>`; }).join('');
  pictures();
}
// Fills every small canvas that names a picture
function icons(root = document) { for (const b of root.querySelectorAll('canvas[data-i]')) { const w = b.clientWidth, h = b.clientHeight; if (!w) continue; const D = Math.min(3, devicePixelRatio || 1); b.width = w * D; b.height = h * D; const x = b.getContext('2d'); x.scale(D, D); Art.icon(x, b.dataset.i, w / 2, h / 2, Math.min(w, h) * .98); } }
// Stages sit along a trail, turning at each end
function trail() {
  const box = $('stages'), w = box.clientWidth; if (!w || tab !== 'tPlay') return; const cols = w > 860 ? 12 : w > 520 ? 6 : 4, rows = S.PER / cols, h = rows * 92 + 26, P = []; box.style.height = h + 'px';
  for (let i = 0; i < S.PER; i++) { const r = i / cols | 0, k = i % cols, q = r % 2 ? cols - 1 - k : k; P.push([w * (.5 + q) / cols * .94 + w * .03, 62 + r * 92 + (k % 2 ? 9 : -9)]); }
  box.querySelectorAll('button').forEach((b, i) => { b.style.left = P[i][0] + 'px'; b.style.top = P[i][1] + 'px'; });
  const c = $('trail'), key = [w, D, wsel, open()].join(); if (c.key === key) return; c.key = key; c.width = w * D; c.height = h * D; const x = c.getContext('2d'); x.scale(D, D); Art.map(x, w, h, P, wsel, open() - wsel * S.PER);
}
function pictures() {
  icons($('home')); trail(); if ($('home').hidden || !['tCrit', 'tRel', 'tHero'].includes(tab)) return; const put = (b, f) => { const w = b.clientWidth, h = b.clientHeight; b.width = w * D; b.height = h * D; const x = b.getContext('2d'); x.scale(D, D); f(x, w, h); };
  if (tab === 'tRel') { put($('chestC'), x => Art.icon(x, 'chest', 48, 44, 94)); for (const b of $('relics').querySelectorAll('canvas')) put(b, x => Art.icon(x, b.dataset.r, 32, 33, 62, !save.relics[b.dataset.r])); return; }
  if (tab === 'tHero') { for (const b of $('tHero').querySelectorAll('canvas')) if (b.clientWidth) put(b, (x, w, h) => Art.critter(x, b.dataset.h, 1, w * .47, h * .92, h * (b.dataset.big ? .56 : b.clientWidth > 95 ? .54 : .6), { dpr: D, t: 1, dim: !b.dataset.big && !heroOk(b.dataset.h) })); return; }
  put($('team'), (x, w) => { const t = team(); { const q = Art.THEMES[0]; let G = x.createLinearGradient(0, 0, 0, 112); G.addColorStop(0, q.land[0]); G.addColorStop(1, q.land[1]); x.fillStyle = G; x.fillRect(0, 0, w, 112); G = x.createLinearGradient(0, 58, 0, 100); G.addColorStop(0, q.lane[1]); G.addColorStop(.3, '#f8d9a4'); G.addColorStop(1, q.lane[1]); x.fillStyle = G; x.fillRect(0, 60, w, 40); } for (let i = 0; i < S.TEAM; i++) { const a = w * (i + .5) / S.TEAM; if (t[i]) Art.critter(x, t[i], 1, a, 88, Math.min(72, w / 5.2), { dpr: D, t: 1 }); else { x.setLineDash([7, 7]); x.lineWidth = 3; x.strokeStyle = Art.INK; x.beginPath(); x.arc(a, 60, 24, 0, 7); x.stroke(); } } });
  for (const b of $('kinds').querySelectorAll('canvas')) put(b, (x, w) => { for (let i = 0; i < 5; i++) Art.critter(x, b.dataset.k, i + 1, w * (i + .44) / 5, 76, Math.min(56, w / 8), { dpr: D, t: 1, dim: !owned(b.dataset.k) && i }); });
}
$('nav').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (t) { tab = t; daily(); menu(); $(t).scrollTop = 0; if (t === 'tPlay') size(); } });
$('worlds').addEventListener('click', e => { const w = e.target.closest('button')?.dataset.w; if (w) { wsel = +w; sel = Math.min(open(), wsel * S.PER + S.PER); menu(); } });
$('stages').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.n; menu(); } });
$('heroes').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.hero; if (k) { save.hero = k; keep(); play('buy'); menu(); } });
$('roster').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.v; if (k) { view = k; play('tap'); menu(); $('heroes').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } });
$('parts').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.p; if (k) { parts = parts.includes(k) ? parts.filter(x => x !== k) : [...parts, k]; play('pick'); menu(); } });
$('evo').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.id === 'evoB') evolveHeroes(); else if (b?.dataset.see) { view = b.dataset.see; evolving = false; menu(); } });
$('mList').addEventListener('click', () => { evolving = false; play('tap'); menu(); });
$('mEvo').addEventListener('click', () => { evolving = true; play('tap'); menu(); });
$('relics').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.wear; if (!k) return; const w = Object.keys(worn()); save.worn = w.includes(k) ? w.filter(x => x !== k) : [...w, k]; keep(); wake(); play('tap'); menu(); });
$('chestB').addEventListener('click', () => {
  const k = S.openChest(save.relics); if (!k) return; if (save.chests) { save.chests--; wake(); } else if (!pay(S.CHEST)) return;
  const old = save.relics[k] || 0; save.relics = { ...save.relics, [k]: old + 1 }; if (!old && Object.keys(worn()).length < wornMax()) save.worn = [...Object.keys(worn()), k]; keep(); menu(); play('chest');
  card(`<canvas id="found" style="width:150px;height:150px"></canvas><h2>${S.RELICS[k].name}</h2><p>${old ? `Now level ${old + 1}. ` : ''}${S.relicText(k, old + 1)}.</p><div class="row"><button data-a="ok">Great</button></div>`, { ok: () => { $('over').hidden = true; } });
  const b = $('found'); b.width = b.height = 150 * D; const x = b.getContext('2d'); let t = 0; const spin = () => { t += 1 / 60; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, 150, 150); x.save(); x.translate(75, 75); x.rotate(t * .5); x.fillStyle = '#ffd23e'; for (let i = 0; i < 10; i++) { x.rotate(Math.PI / 5); x.beginPath(); x.moveTo(0, 0); x.lineTo(-12, -74); x.lineTo(12, -74); x.fill(); } x.restore(); const q = calm ? 1 : Math.min(1, t * 3), z = 104 * (q + Math.sin(q * Math.PI) * .3); Art.icon(x, k, 75, 75, Math.max(1, z)); if (!calm && b.isConnected && !$('over').hidden && t < 20) requestAnimationFrame(spin); }; spin();
});
$('goals').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.g; if (!k) return; const o = goalNow(k); if (!o.ready) return; save.gold += o.s[1]; save.goals = { ...save.goals, [k]: o.t + 1 }; keep(); wake(); play('coin', { vol: 4 }); menu(); });
$('ups').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.u; if (k && pay(S.upCost(k, save.ups[k] || 0))) { save.ups = { ...save.ups, [k]: (save.ups[k] || 0) + 1 }; keep(); menu(); } });
$('kinds').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; const t = team(), set = v => { save.team = v; save.seen = Object.keys(S.KINDS).filter(owned); };
  if (d.form) { wake(); play('tap'); form[d.k] = +d.form; menu(); return; }
  if (d.buy && pay(S.KINDS[d.buy].price)) { save.own = [...save.own, d.buy]; if (t.length < S.TEAM) set([...t, d.buy]); }
  else if (d.tr && pay(S.trainCost(save.train[d.tr] || 0))) save.train = { ...save.train, [d.tr]: (save.train[d.tr] || 0) + 1 };
  else if (d.in) { wake(); play('tap'); set(t.includes(d.in) ? t.filter(k => k !== d.in) : [...t, d.in]); }
  keep(); menu();
});
$('giftB').addEventListener('click', () => { const x = giftNow(); if (!x.ready) return; save.gold += x.gold; save.streak = x.streak; save.gift = today(); keep(); wake(); play('coin', { vol: 4 }); menu(); });
$('quests').addEventListener('click', e => { const i = e.target.closest('button')?.dataset.q, x = save.day.q[i]; if (!x || x.got || x.have < x.n) return; x.got = 1; save.gold += S.QUESTS[x.k].gold; keep(); wake(); play('coin', { vol: 4 }); menu(); });
$('play').addEventListener('click', () => { wake(); begin(sel); });
$('endB').addEventListener('click', () => { wake(); begin(open(), null, 1); });
$('rushB').addEventListener('click', () => { wake(); begin(open(), null, 0, save.rush + 1); });
// Counts a battle toward today's quests, once, however it ends.
function bank() {
  if (!g || g.banked) return; g.banked = 1; const add = { merges: g.merges, kills: g.kills, casts: g.casts, deploys: g.deploys, forts: g.forts, tops: g.top >= 4 ? 1 : 0, wins: g.over > 0 ? 1 : 0 };
  for (const x of daily().q) x.have = Math.min(x.n, x.have + add[x.k]);
  const L0 = { ...save.life }; for (const k of ['kills', 'merges', 'fives', 'bosses', 'skills']) L0[k] = (L0[k] || 0) + (g[k] || 0); L0.combo = Math.max(L0.combo || 0, g.comboTop || 0); save.life = L0;
  if (g.hero) { const a = heroLv(g.hero).lv; save.xp = { ...save.xp, [g.hero]: (save.xp[g.hero] || 0) + g.kills + g.forts * 5 + (g.over > 0 ? 15 + g.stage : 0) }; const b = heroLv(g.hero).lv; g.rose = b > a ? b : 0; }
  if (g.hero) for (const k of Object.keys(S.HEROES)) if (k !== g.hero && heroOk(k)) save.xp[k] = (save.xp[k] || 0) + Math.round((g.kills + (g.over > 0 ? 15 : 0)) * (g.hero.split('+').includes(k) ? .5 : .35));
  if (g.rush && g.over > 0) save.rush = Math.max(save.rush, g.rush);
  g.gold = Math.round(g.gold);
  if (g.endless) { save.gold += g.gold; g.old = save.best; save.best = Math.max(save.best, S.score(g)); save.bestForts = Math.max(save.bestForts, g.forts); }
  keep();
}

// ---------- layout ----------
function size() {
  D = Math.min(maxD, devicePixelRatio || 1);
  const p = $('poster'); if (!$('home').hidden) { p.width = p.clientWidth * D; p.height = p.clientHeight * D; pictures(); return; }
  W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return; cv.width = W * D; cv.height = H * D;
  const cs = getComputedStyle($('hud')), sl = parseFloat(cs.left) || 8, bot = parseFloat(getComputedStyle($('spells')).bottom) || 8, tall = W < 620, sp = $('spells').offsetWidth + 14;
  const n = g?.tray.length || S.SLOTS; let slot = 0, cols = n, rows = 1; // as many rows as give the biggest slots
  for (let r = 1; r < 5; r++) { const c = Math.ceil(n / r), s = Math.min(tall ? 78 : 84, (W - sl * 2 - sp) / c - 6, H * (r > 1 ? .3 / r : .19) - (r > 1 ? 6 : 0)); if (s > slot + 1) { slot = s; cols = c; rows = r; } }
  const slotsH = rows * (slot + 6), trayH = Math.max(slotsH, $('spells').offsetHeight) + bot + 8;
  const hudB = $('hud').offsetTop + $('hud').offsetHeight, ground = H - trayH, hz = hudB + Math.max(12, Math.min(90, (ground - hudB) * .14)), top = hz + (ground - hz) * .02, edge = Math.max(46, Math.min(130, W * .12)) + sl - 8;
  L = { hz, top, lh: (ground - top - 4) / 4, x0: edge, x1: W - edge, slot, cols, rows, tx: sl, ty: H - trayH + 6 + (trayH - bot - 8 - slotsH) / 2, trayH };
  $('tip').style.top = hudB + 6 + 'px';
  back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; const b = back.getContext('2d'); b.scale(D, D); L.flags = Art.field(b, W, H, L, g?.world || 0); Art.shelf(b, 0, H - trayH, W, trayH);
}
const LX = x => L.x0 + x / 100 * (L.x1 - L.x0), jit = u => ((u.id * 37) % 9 - 4) / 4, LY = u => L.top + L.lh * (u.lane + .8 + jit(u) * .055);
const usize = (k, lv, side) => Math.min(L.lh * (L.lh < 90 ? 1.22 : 1), (L.x1 - L.x0) * .19) * (S.FOES[k]?.boss ? 1.05 : S.hero(k) ? .74 + .05 * (k.split('+').length - 1) : k === 'stove' ? .72 : side ? .64 : .56 + lv * .055);
const slotXY = i => [L.tx + (i % L.cols + .5) * (L.slot + 6), L.ty + ((i / L.cols | 0) + .5) * (L.slot + 6)];
const slotAt = (x, y) => { for (let i = 0; i < g.tray.length; i++) { const [a, b] = slotXY(i); if (Math.abs(x - a) <= L.slot / 2 + 3 && Math.abs(y - b) <= L.slot / 2 + 3) return i; } return -1; };
const laneAt = y => y < L.top - 10 || y > L.top + L.lh * 4 + 4 ? -1 : Math.max(0, Math.min(3, (y - L.top) / L.lh | 0));
const twin = (i, x, y) => { const l = laneAt(y), t = g.tray[i]; let best = null, d = Math.max(44, L.lh * .6); if (t && l >= 0) for (const u of g.units) if (!u.side && u.lane === l && S.same(t, u) && Math.abs(LX(u.x) - x) < d) { d = Math.abs(LX(u.x) - x); best = u; } return best; };

// ---------- battle ----------
function begin(n, saved, endless, rush) {
  bank(); g = saved || S.start(n, { ups: save.ups, train: save.train, team: team(), endless, rush, relics: worn(), hero: hero(), heroLv: heroLv(hero()).lv, reached: open() }); g.ev = []; if (!g.endless && !g.rush) { sel = g.stage; wsel = S.worldOf(sel); } fx = []; title = null; flash = 0; drag = aim = null; picked = -1; paused = false; note = ''; shake = 0;
  $('home').hidden = true; $('game').hidden = false; $('over').hidden = true;
  $('spells').innerHTML = Object.entries(S.SPELLS).map(([k, s]) => `<button data-s="${k}" style="--c:${{ rocks: '#e3975a', honey: '#ffd23e', frost: '#7fd0ee' }[k]}"><i></i><canvas data-i="${{ rocks: 'rocks', honey: 'honeypot', frost: 'frost' }[k]}"></canvas><span>${s.name}</span></button>`).join('');
  $('spells').insertAdjacentHTML('afterbegin', '<button id="heroB" aria-label="Hero"><canvas></canvas><span></span></button>'); heroPic = '';
  mute(); icons($('spells')); size(); if (saved) pause();
  soon = []; for (const k of g.pool) for (let lv = 1; lv < 6; lv++) soon.push([k, lv, L.slot * .58], [k, lv, usize(k, lv, 0)]); if (g.hero) soon.unshift([g.hero, 1, usize(g.hero, 1, 0)]);
  if (!saved && g.stage === 13 && !g.endless && !g.rush) say('Watch for snow: it slows everyone in the lane', 5);
  if (!saved && g.stage === 25 && !g.endless && !g.rush) say('Watch for steam: it burns everyone in the lane', 5);
  if (!saved && g.rush) say('Three bosses are coming, one after another', 3);
  if (!saved && g.endless) say('Break as many forts as you can', 3);
}
const say = (s, t = 3) => { note = s; noteT = t; };
function lesson() {
  if (noteT > 0) return note;
  if (aim) return aim === 'hero' ? 'Tap a lane for your hero' : 'Tap a lane to drop the rocks';
  if (g.hero && g.t > (g.stage === 1 ? 16 : 3) && !g.heroId && !g.heroT && !save.life.skills && !g.skills) return `Tap ${S.hero(g.hero).name.split(' ')[0]}, then a lane, to send your hero`;
  if (S.heroOf(g) && g.skillT <= 0 && !save.life.skills && !g.skills) return `Tap your hero to use ${S.hero(g.hero).skill}`;
  if (g.stage > 1 || save.learned || g.endless || g.rush) return '';
  if (!g.merges) return 'Drag one hedgehog onto the other to evolve it';
  if (!g.deploys) return 'Now drag a critter onto a lane';
  if (g.t < 14) return 'Keep evolving, and break the enemy fort!';
  return '';
}
function put(i, x, y) { // returns true when the drop did something
  const j = slotAt(x, y); if (j >= 0) { const r = S.trayMove(g, i, j); if (r === 'swap') play('swap'); return !!r; }
  const u = twin(i, x, y); if (u) return S.evolve(g, i, u.id);
  const l = laneAt(y); return l >= 0 && !!S.deploy(g, i, l);
}
let heroPic = '';
function heroTap() { // out of battle: choose a lane. In battle: use the skill.
  if (!g || paused || g.over) return; wake(); if (aim) { const was = aim; aim = null; if (was === 'hero') return; }
  if (S.heroOf(g)) { if (!S.skill(g)) { say(`${S.hero(g.hero).skill} is ready in ${Math.ceil(g.skillT)}`, 1); play('no'); } }
  else if (g.heroT > 0) { say(`Back in ${Math.ceil(g.heroT)}`, 1); play('no'); } else aim = 'hero';
}
function onLane(l) { if (aim === 'hero') { S.sendHero(g, l); aim = null; } else dropRocks(l); }
function dropRocks(l) { if (S.cast(g, 'rocks', l)) aim = null; }
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => {
  wake(); if (!g || paused || g.over || drag) return; const [x, y] = at(e), i = slotAt(x, y);
  if (aim) { const l = laneAt(y); if (l >= 0) onLane(l); else aim = null; return; }
  if (picked >= 0 && g.tray[picked] && picked !== i && (i < 0 || S.same(g.tray[picked], g.tray[i]))) { put(picked, x, y); picked = -1; return; }
  const h = S.heroOf(g); if (i < 0 && h && Math.abs(LX(h.x) - x) < 34 && Math.abs(LY(h) - L.lh * .35 - y) < Math.max(34, L.lh * .5)) { drag = { hero: 1, i: -1, x, y, sx: x, sy: y, id: e.pointerId, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch {} return; }
  if (i >= 0 && g.tray[i]) { drag = { i, x, y, sx: x, sy: y, id: e.pointerId, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch {} play('pick'); } else { picked = -1; const u = i < 0 && g.units.filter(u => u.hp > 0).map(u => [Math.hypot(LX(u.x) - x, LY(u) - usize(u.k, u.lv, u.side) * .45 - y), u]).sort((a, b) => a[0] - b[0])[0]; if (u && u[0] < Math.max(26, usize(u[1].k, u[1].lv, u[1].side) * .6)) { const v = u[1], d = S.def(v); play('tap'); say(`${v.side ? d.name : d.names[v.lv - 1]}: health ${Math.ceil(v.hp)} of ${v.max}, attack ${Math.round(v.dmg)}, ${(1 / d.every).toFixed(1)} hits a second`, 2.6); } }
});
cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; [drag.x, drag.y] = at(e); if (Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 9) drag.moved = true; });
cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!g || paused || g.over) return; if (d.hero) { const l = laneAt(d.y); if (d.moved && l >= 0) S.sendHero(g, l); else if (!d.moved) heroTap(); return; } if (d.moved) { put(d.i, d.x, d.y); picked = -1; } else picked = picked === d.i ? -1 : d.i; });
cv.addEventListener('pointercancel', () => { drag = null; });
$('spells').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.id === 'heroB') heroTap(); else if (b) magic(b.dataset.s); });
function magic(k) {
  if (!g || paused || g.over) return; wake(); if (aim) { aim = null; if (k === 'rocks') return; }
  if (g.magic < S.SPELLS[k].cost) { say('Not enough magic yet', 1.2); play('no'); return; }
  if (S.SPELLS[k].aim) aim = k; else S.cast(g, k);
}
addEventListener('keydown', e => {
  if (!g || e.repeat || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape' || e.key === 'p') { paused ? resume() : pause(); return; } if (paused || g.over) return;
  const n = '12345678'.indexOf(e.key), l = 'qwer'.indexOf(e.key.toLowerCase());
  if (n >= 0) { if (picked >= 0 && picked !== n && S.same(g.tray[picked], g.tray[n])) { S.trayMove(g, picked, n); picked = -1; } else picked = g.tray[n] ? n : -1; }
  if (l >= 0) { if (aim) onLane(l); else if (picked >= 0) { S.deploy(g, picked, l); picked = -1; } }
  const k = { a: 'rocks', s: 'honey', d: 'frost' }[e.key.toLowerCase()]; if (k) magic(k); if (e.key.toLowerCase() === 'f') heroTap();
});
function card(html, on) { $('card').innerHTML = html; $('over').hidden = false; $('card').onclick = e => on[e.target.closest('button')?.dataset.a]?.(); $('card').querySelector('button')?.focus({ preventScroll: true }); }
function resume() { paused = false; $('over').hidden = true; }
function pause() { if (!g || paused || g.over) return; paused = true; drag = null; card(`<h2>Paused</h2><p>${g.endless ? `Endless, ${g.forts} forts broken` : g.rush ? `Boss rush, tier ${g.rush}` : `Stage ${g.stage}`}</p><div class="row"><button data-a="go">Keep fighting</button><button data-a="again">Restart</button><button data-a="out">Leave</button></div>${sliders()}`, { go: resume, again: () => begin(g.stage, null, g.endless, g.rush), out: home }); mute(); }
$('pause').addEventListener('click', pause);
function mute() { $('fast').textContent = save.fast ? '2x' : '1x'; }
const sliders = () => ['vMus', 'vFx'].map(k => `<label class="vol"><span>${k === 'vMus' ? 'Music' : 'Effects'}</span><input type="range" id="${k}" min="0" max="100" step="5" value="${Math.round(save[k] * 100)}"></label>`).join('');
$('card').addEventListener('input', e => { if (e.target.type !== 'range') return; save[e.target.id] = e.target.value / 100; keep(); wake(); loud(); });
$('card').addEventListener('change', e => { if (e.target.id === 'buzz') { save.buzz = e.target.checked; keep(); buzz(40); } if (e.target.id === 'vFx') play('merge'); });
const pack = () => btoa(unescape(encodeURIComponent(JSON.stringify(save))));
function unpack(s) { try { const o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s/g, ''))))); return o && Array.isArray(o.stars) && Number.isFinite(o.gold) && o.ups && typeof o.ups === 'object' ? o : null; } catch { return null; } }
$('snd').addEventListener('click', () => { card(`<h2>Settings</h2>${sliders()}${navigator.vibrate ? `<label class="vol check"><span>Vibration</span><input type="checkbox" id="buzz" ${save.buzz === false ? '' : 'checked'}></label>` : ''}<div class="row"><button data-a="move">Move my progress</button><button data-a="ok">Done</button></div>`, { ok: () => { $('over').hidden = true; }, move: mover }); });
function mover() { // carries progress between the browser and the app as text
  card(`<h2>Move my progress</h2><p>Copy this code, open the game on your other device, and paste it there. Loading a code replaces the progress on that device.</p><textarea id="code" aria-label="Progress code" spellcheck="false"></textarea><p id="codeT" role="status"></p><div class="row"><button data-a="copy">Copy my code</button><button data-a="load">Load this code</button><button data-a="ok">Done</button></div>`, {
    ok: () => { $('over').hidden = true; },
    copy: async () => { $('code').value = pack(); $('code').select(); try { await navigator.clipboard.writeText($('code').value); $('codeT').textContent = 'Copied.'; } catch { $('codeT').textContent = 'Select the code above and copy it.'; } },
    load: () => { const o = unpack($('code').value); if (!o) { $('codeT').textContent = 'That code is not complete. Copy all of it and try again.'; return; } if (o.stars.length === save.stars.length && pack() === $('code').value.trim()) { $('codeT').textContent = 'That is the progress already on this device.'; return; } if (!mover.sure) { mover.sure = 1; $('codeT').textContent = `This code has ${o.stars.filter(Boolean).length} stages won and ${o.gold} gold. Press Load again to replace the progress here.`; return; } mover.sure = 0; save = { ...fresh, ...o }; save.team = Array.isArray(o.team) && o.team.every(k => S.KINDS[k]) ? o.team : null; for (const k of ['own', 'worn', 'fused', 'chested', 'seen']) if (!Array.isArray(save[k])) save[k] = []; for (const k of ['train', 'xp', 'relics', 'life', 'goals']) if (!save[k] || typeof save[k] !== 'object') save[k] = {}; save.fused = save.fused.filter(k => S.hero(k)); keep(); sel = open(); wsel = S.worldOf(sel); view = ''; parts = []; loud(); $('over').hidden = true; home(); },
  }); mover.sure = 0;
}
$('fast').addEventListener('click', () => { save.fast = !save.fast; keep(); mute(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); ac?.suspend?.(); } else if (ac) wake(); });
function finish() {
  if (!g) return; bank();
  if (g.endless) { const s = S.score(g), top = s > g.old; play(top ? 'win' : 'lose');
    card(`<h2>${top ? 'New best score!' : 'Gate lost'}</h2><p class="num" style="font-size:44px;line-height:1.2">${s}</p><p>${g.forts} forts broken, ${g.kills} foes knocked out.${top ? '' : ` Best score ${save.best}.`}</p><span class="gold"><i></i><span class="num">+${g.gold}</span></span><div class="row"><button data-a="again">Play again</button><button data-a="out">Home</button></div>`, { again: () => begin(g.stage, null, 1), out: home }); return; }
  if (g.rush) { const won = g.over > 0, r = S.reward(g), chest = findChests(), t = g.rush; save.gold += r.gold; keep(); play(won ? 'win' : 'lose');
    card(`<h2>${won ? `Tier ${t} cleared!` : 'Gate lost'}</h2><p>${won ? 'All three bosses are beaten.' : `${g.beaten} of 3 bosses beaten. Evolved heroes and trained critters help most here.`}${chest ? ' You found a chest!' : ''}</p><span class="gold"><i></i><span class="num">+${r.gold}</span></span><div class="row"><button data-a="again">${won ? `Fight tier ${t + 1}` : 'Try again'}</button>${chest ? '<button data-a="chest">Open chest</button>' : ''}<button data-a="out">Home</button></div>`, { again: () => begin(open(), null, 0, won ? t + 1 : t), chest: () => { tab = 'tRel'; home(); $('chestC').scrollIntoView({ block: 'center' }); }, out: home }); return; }
  const n = g.stage, won = g.over > 0, had = save.stars[n] || 0, r = S.reward(g, had);
  save.gold += r.gold; if (won) { save.stars[n] = Math.max(had, r.stars); save.learned = 1; } keep();
  play(won ? 'win' : 'lose');
  const chest = findChests(), rose = g.rose ? ` ${S.hero(g.hero).name} is now level ${g.rose}.` : '';
  const last = n === S.STAGES, joins = Object.values(S.KINDS).find(k => k.from === n + 1);
  const line = won ? (last ? 'The Grand Oven has gone cold. You finished every stage.' : !had && n % S.PER === 0 ? `You beat ${S.FOES[S.WORLDS[S.worldOf(n)].boss].name.replace('The', 'the')}. The ${S.WORLDS[S.worldOf(n) + 1].name} is open.` : !had && n === 4 ? 'Endless mode is open, and Skitter has joined you.' : !had && joins ? `${joins.names[0]} joins your side: ${joins.role.toLowerCase()}.` : `Gate health left: ${Math.round(g.gate / g.gateMax * 100)}%`) : 'Your gate fell. Evolve critters before you send them, and spend gold on training and upgrades.';
  card(`<h2>${won ? 'Fort taken!' : 'Gate lost'}</h2>${won ? `<div>${stars(r.stars)}</div>` : ''}<p>${line}${rose}${chest ? ' You found a chest!' : ''}</p><span class="gold"><i></i><span class="num">+${r.gold}</span></span><div class="row">${won && !last ? '<button data-a="next">Next stage</button>' : '<button data-a="again">Try again</button>'}${chest ? '<button data-a="chest">Open chest</button>' : ''}<button data-a="out">Home</button></div>`,
    { next: () => begin(n + 1), again: () => begin(n), chest: () => { tab = 'tRel'; home(); $('chestC').scrollIntoView({ block: 'center' }); }, out: () => { sel = won && !last ? n + 1 : n; wsel = S.worldOf(sel); tab = 'tPlay'; home(); $('tPlay').scrollTop = 0; } });
}

// ---------- effects ----------
const SOFT = new Set(['#a9b0c8', '#ffe3b8', '#f3cd8a', '#fff', '#ffe0c8', '#e6fbff']), buzz = ms => { if (save.buzz !== false && !calm) navigator.vibrate?.(ms); };
let title = null, flash = 0; // the boss's entrance, and a white flash
const crescent = (x, y, r, dir, q, w) => { const a = dir > 0 ? -1.35 : Math.PI + 1.35, b = a + dir * 2.7 * Math.min(1, q * 1.7); c.beginPath(); c.arc(x, y, r, a, b, dir < 0); c.arc(x - dir * w, y, r * .94, b, a, dir > 0); c.fill(); };
const puff = (x, y, n, col, v = 90, r = 5) => { if (calm) n = Math.min(n, 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, q = v * (.4 + Math.random()); fx.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 40, g: 220, r: r * (.5 + Math.random()), col, t: 0, life: .5 + Math.random() * .3 }); } };
const ring = (x, y, r, col) => fx.push({ ring: r, x, y, col, t: 0, life: .45 });
const word = (x, y, s, col, px = 17) => { if (fx.length < 160) fx.push({ s, x, y, vx: 0, vy: -46, g: 0, col, px, t: 0, life: .7 }); };
function events() {
  for (const e of g.ev) {
    const u = e.u, x = u && LX(u.x), y = u && LY(u);
    if (e.e === 'hit') { { const big = e.d > u.max * .3; word(x + jit(u) * 8, y - L.lh * .62, e.d, u.side ? big ? '#ffe35a' : '#fff' : '#ffb3a8', big ? 21 : 15); fx.push({ spark: 1, x: x - (u.side ? 1 : -1) * L.lh * .1, y: y - L.lh * .3, r: L.lh * (big ? .5 : .32), a: Math.random() * 3, col: u.side ? '#ffe9a0' : '#ff9a7a', t: 0, life: .16 }); } play(u.side ? 'hitFoe' : 'hitPal', { pan: pan(x) }); }
    if (e.e === 'die') { puff(x, y - L.lh * .25, 9, u.side ? '#a9b0c8' : '#ffe3b8'); if (u.side) word(x, y - L.lh * .3, '+' + S.FOES[u.k].gold, '#ffd23e', 20); play(u.side ? 'foeDie' : 'palDie', { pan: pan(x) }); if (u.side) play('coin'); if (S.FOES[u.k]?.boss) { shake = .8; flash = .5; buzz(120); puff(x, y - 20, 30, '#ffd23e', 230, 8); puff(x, y - 20, 16, '#a9b0c8', 150, 14); for (const q of [1, 1.9, 2.8]) ring(x, y - L.lh * .3, L.lh * q, '#ffe35a'); } }
    if (e.e === 'spawn' && !u.side) { puff(x + 6, y, 5, '#f3cd8a', 60); play('spawn', { rate: S.hero(u.k) ? .7 : 1.06 - u.lv * .05 }); }
    if (e.e === 'evolve') { fx.push({ beam: 1, x, y, r: L.lh * .5, t: 0, life: .6 }); ring(x, y - L.lh * .25, L.lh * .7, '#fff6b0'); puff(x, y - L.lh * .3, 14, '#ffd23e', 130); word(x, y - L.lh * .8, S.KINDS[u.k].names[u.lv - 1], '#fff', 20); play('evolve', { rate: 1 + u.lv * .06 }); }
    if (e.e === 'merge') { const [a, b] = slotXY(e.slot); fx.push({ spark: 1, x: a, y: b, r: L.slot * .95, a: 0, col: '#fff0a0', t: 0, life: .3 }); ring(a, b, L.slot * .8, '#fff6b0'); if (e.lv > 2) buzz(12); puff(a, b, 10, '#ffd23e', 110); word(a, b - L.slot * .6, S.KINDS[g.tray[e.slot].k].names[e.lv - 1], '#fff', 18); play('merge', { rate: .84 + e.lv * .08 }); }
    if (e.e === 'fort') { shake = Math.max(shake, .12); { const a = e.side ? L.x0 - 6 : L.x1 + 6; puff(a, L.top + L.lh * (1 + Math.random() * 2.4), 4, '#a9b0c8', 90, 7); } if (e.side) buzz(18); play('fort', { rate: e.side ? .85 : 1 }); }
    if (e.e === 'boss') { title = { k: u.k, name: S.FOES[u.k].name, t: 0 }; shake = .5; buzz(80); play('boss'); }
    if (e.e === 'swing' && S.def(u).range > 10 && !S.FOES[u.k]?.boss) play('shoot', { rate: u.side ? .8 : 1, pan: pan(x) }); else if (e.e === 'swing') play('bite', { pan: pan(x) });
    if (e.e === 'swing' && S.def(u).range <= 10) fx.push({ slash: 1, x: x + (u.side ? -1 : 1) * usize(u.k, u.lv, u.side) * .45, y: y - L.lh * .3, dir: u.side ? -1 : 1, r: usize(u.k, u.lv, u.side) * .42, col: u.side ? '#ffd0c0' : '#fff', t: 0, life: .18 });
    if (e.e === 'die' && !calm) fx.push({ body: u.k, lv: u.lv, side: u.side, x, y, vx: (u.side ? 1 : -1) * 70, vy: -190, g: 520, size: usize(u.k, u.lv, u.side), t: 0, life: .55 });
    if (e.e === 'combo' && e.n > 1) { const [a, b] = e.slot !== undefined ? slotXY(e.slot) : [x, y]; word(a, b - L.slot * .95, `Chain x${e.n}!`, '#ffd23e', 20 + Math.min(10, e.n * 2)); play('chain', { rate: 2 ** (Math.min(9, [0, 0, 2, 4, 7, 9][Math.min(5, e.n)]) / 12) }); }
    if (e.e === 'hop') { puff(x, y, 7, '#f3cd8a', 70); play('hop'); }
    if (e.e === 'herodown') say(`${S.hero(u.k).name} needs a rest`, 2);
    if (e.e === 'skill') {
      word(Math.min(W - 120, Math.max(120, x)), y - L.lh, S.hero(e.k).skill + '!', '#fff', 26); shake = .4; flash = .28; buzz(35); fx.push({ beam: 1, x, y, r: L.lh * .7, t: 0, life: .7 });
      if (e.parts.includes('bear')) { for (const q of [.8, 1.5, 2.3]) fx.push({ ring: L.lh * q, x, y: y - L.lh * .3, col: '#ffe35a', t: 0, life: .6 }); play('roar'); }
      if (e.parts.includes('fox')) { for (let i = 0; i < 9; i++) fx.push({ slash: 1, x: L.x0 + (L.x1 - L.x0) * (i + .5) / 9, y: y - L.lh * .3, dir: 1, r: L.lh * .5, col: '#ffe35a', t: -i * .03, life: .22 }); play('dash'); }
      if (e.parts.includes('otter')) { for (let i = 0; i < 26; i++) fx.push({ x: L.x0 + (x - L.x0) * .2 + i * (L.x1 - x) / 26 + x * .2, y: y - L.lh * (.1 + (i % 5) * .13), vx: 210, vy: -40 - (i % 4) * 26, g: 150, r: 5 + i % 6, col: i % 3 ? '#6ed0f2' : '#fff', t: -i * .012, life: .75 }); play('snow', { vol: 1.6, rate: .8 }); }
      if (e.parts.includes('ram')) { for (let i = 0; i < 8; i++) fx.push({ slash: 1, x: x + (L.x1 - x) * i / 8, y: y - L.lh * .3, dir: 1, r: L.lh * .42, col: '#ffb45a', t: -i * .035, life: .25 }); puff(L.x1 + 14, L.top + L.lh * 2, 24, '#ffb45a', 190, 8); play('rocks', { vol: .8, rate: 1.25 }); }
      if (e.parts.includes('raven')) { puff(x, y - L.lh * .5, 16, '#a56ae0', 150, 6); play('dash', { rate: 1.3 }); }
      if (e.parts.length > 1) { fx.push({ ring: L.lh * 2.6, x, y: y - L.lh * .3, col: '#ffd23e', t: 0, life: .7 }); puff(x, y - L.lh * .4, 18, '#ffd23e', 200, 6); }
      if (e.parts.includes('stag')) { for (const v of g.units) if (!v.side) puff(LX(v.x), LY(v) - L.lh * .3, 6, '#9df07a', 80); ring(x, y - L.lh * .3, L.lh * 1.6, '#9df07a'); play('growth'); }
    }
    if (e.e === 'bolt') fx.push({ bolt: 1, x, y: y - L.lh * .3, t: -e.i * .05, life: .35 });
    if (e.e === 'gild') say('Golden pot! Catch it for 35 gold', 2.6);
    if (e.e === 'next') { say(`${e.n} down, ${3 - e.n} to go`, 2.4); play('win', { vol: .7 }); size(); }
    if (e.e === 'heal') { play('heal', { pan: pan(x) }); word(x, y - L.lh * .7, '+', '#9df07a', 24); ring(x, y - L.lh * .3, L.lh * .32, '#ffe07a'); }
    if (e.e === 'boom') { ring(x, y - L.lh * .3, L.lh * .8, '#ffb02e'); puff(x, y - L.lh * .3, 16, '#ff7a2e', 170, 7); puff(x, y - L.lh * .3, 8, '#a9b0c8', 90, 13); fx.push({ spark: 1, x, y: y - L.lh * .3, r: L.lh, a: 0, col: '#ffb02e', t: 0, life: .25 }); shake = Math.max(shake, .25); play('boom', { pan: pan(x) }); }
    if (e.e === 'burst') { const a = LX(e.x), b = L.top + L.lh * (e.lane + .52); ring(a, b, L.lh * .5, '#ffe35a'); puff(a, b, 7, '#ffe35a', 110, 4); }
    if (e.e === 'warn') { play('warn'); }
    if (e.e === 'snow') { play('snow'); for (let i = 0; i < 16; i++) puff(L.x0 + Math.random() * (L.x1 - L.x0), L.top + L.lh * (e.lane + Math.random()), 1, '#fff', 50, 7); }
    if (e.e === 'steam') { for (let i = 0; i < 22; i++) puff(L.x0 + Math.random() * (L.x1 - L.x0), L.top + L.lh * (e.lane + .8), 1, i % 2 ? '#fff' : '#ffe0c8', 110, 12); shake = Math.max(shake, .25); play('steam'); }
    if (e.e === 'fortdown') { say(`Fort ${e.n} broken! The next one is tougher`, 2.6); play('win', { vol: .8 }); shake = .5; for (let i = 0; i < 5; i++) puff(L.x1 + 10, L.top + L.lh * i * .8, 9, i % 2 ? '#ffd23e' : '#fff', 190, 8); size(); }
    if (e.e === 'rocks') { shake = .5; for (let i = 0; i < 12; i++) fx.push({ rock: 1, x: L.x0 + (L.x1 - L.x0) * (i + Math.random()) / 12, y: L.top + L.lh * (e.lane + .7), t: -i * .02, life: .5, r: L.lh * (.13 + Math.random() * .1) }); play('rocks'); }
    if (e.e === 'honey') { for (const v of g.units) if (!v.side) { ring(LX(v.x), LY(v) - L.lh * .3, L.lh * .5, '#ffd23e'); puff(LX(v.x), LY(v) - L.lh * .5, 4, '#ffd23e', 50); } play('honey'); }
    if (e.e === 'frost') { for (let i = 0; i < 24; i++) puff(L.x0 + Math.random() * (L.x1 - L.x0), L.top + Math.random() * L.lh * 4, 1, '#e6fbff', 60, 7); play('frost'); }
  }
  g.ev = [];
}
function drawFx(dt) {
  fx = fx.filter(p => (p.t += dt) < p.life);
  for (const p of fx) {
    const q = Math.max(0, p.t / p.life); c.globalAlpha = Math.min(1, 2 - q * 2); if (p.t < 0 && !p.paper) continue;
    if (p.ring) { const r = p.ring * (.3 + (1 - (1 - q) ** 2) * .8); c.strokeStyle = p.col; c.globalAlpha *= .4; c.lineWidth = 20 * (1 - q) + 1; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); c.globalAlpha = Math.min(1, 2 - q * 2); c.globalAlpha *= .75; c.strokeStyle = '#fff'; c.lineWidth = 4 * (1 - q) + .5; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); continue; }
    if (p.spark) { const r = p.r * (.5 + q * .6); Art.glow(c, p.x, p.y, r * 1.2, p.col, 1 - q); c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, k = i % 2 ? r * .22 : r * (i % 4 ? .6 : 1) * (1 - q * .4); c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.fill(); c.restore(); continue; }
    if (p.beam) { const w = p.r * (1 - q * .5), h = L.lh * 2.4, G = c.createLinearGradient(0, p.y - h, 0, p.y); G.addColorStop(0, 'rgba(255,240,150,0)'); G.addColorStop(1, 'rgba(255,240,150,.75)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = G; c.beginPath(); c.moveTo(p.x - w * .55, p.y); c.lineTo(p.x - w, p.y - h); c.lineTo(p.x + w, p.y - h); c.lineTo(p.x + w * .55, p.y); c.fill(); c.restore(); continue; }
    if (p.rock) { const y = p.y - (1 - Math.min(1, q * 1.8)) * p.y, r = p.r; if (q > .55 && !p.hit) { p.hit = 1; dust.push([p.x, p.y]); } Art.shadow(c, p.x, p.y, r * 1.2, r * .4, Math.min(1, q * 1.8) * .6); const G = c.createRadialGradient(p.x - r * .4, y - r * .5, 0, p.x, y, r * 1.1); G.addColorStop(0, '#dcbba0'); G.addColorStop(.5, '#a17f77'); G.addColorStop(1, '#5e4056'); c.fillStyle = G; c.strokeStyle = Art.INK; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * .785 + p.x, k = r * (i % 2 ? .86 : 1.06); c.lineTo(p.x + Math.cos(a) * k, y + Math.sin(a) * k * .9); } c.closePath(); c.fill(); c.stroke(); continue; }
    if (p.bolt) { const k = 1 - Math.min(1, q * 1.7), a = p.x - k * 46, b = p.y - k * 130; Art.glow(c, a, b, 26, '#a56ae0', .8); c.strokeStyle = 'rgba(199,155,255,.4)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.lineTo(a - 24, b - 68); c.stroke(); c.save(); c.translate(a, b); c.rotate(-.35); c.fillStyle = '#c79bff'; c.strokeStyle = Art.INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(9, -12, 0, -34); c.quadraticCurveTo(-9, -12, 0, 8); c.fill(); c.stroke(); c.restore(); if (q > .58 && !p.hit) { p.hit = 1; dust.push([p.x, p.y, '#c79bff']); } continue; }
    if (p.slash) { c.globalAlpha *= .55; c.fillStyle = p.col; crescent(p.x, p.y, p.r * 1.12, p.dir, q, p.r * .62 * (1 - q)); c.globalAlpha = Math.min(1, 2 - q * 2); c.fillStyle = '#fff'; crescent(p.x, p.y, p.r, p.dir, q, p.r * .34 * (1 - q)); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.body) { Art.critter(c, p.body, p.lv, p.x, p.y, p.size, { pop: 1 - q * .3, t: 1, flip: p.side, spin: (p.side ? 1 : -1) * (.01 + q * 2.4), hit: q < .3 ? .1 : 0, still: 1, dpr: D }); continue; }
    if (p.paper) { c.save(); c.translate(p.x, p.y); c.rotate(p.t * p.paper); c.fillStyle = p.col; c.fillRect(-5, -3, 10, 6 * Math.abs(Math.cos(p.t * 7)) + 1); c.restore(); continue; }
    if (p.s !== undefined) { const z = p.px * (1 + Math.max(0, .14 - p.t) * 5); c.font = `400 ${z}px Lilita,sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = z * .28; c.strokeStyle = Art.INK; const x = Math.max(40, Math.min(W - 40, p.x)); c.strokeText(p.s, x, p.y + z * .07); c.strokeText(p.s, x, p.y); c.fillStyle = p.col; c.fillText(p.s, x, p.y); continue; }
    const r = p.r * (1 - q * .45);
    if (p.col[0] !== '#' || SOFT.has(p.col)) { const k = p.r * (.8 + q * .9); c.globalAlpha *= .8; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, k, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(p.x - k * .25, p.y - k * .3, k * .5, 0, 7); c.fill(); }
    else { Art.glow(c, p.x, p.y, r * 2.8, p.col, .55); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(p.x - r * .2, p.y - r * .25, r * .45, 0, 7); c.fill(); }
  }
  c.globalAlpha = 1; for (const [x, y, k] of dust) { puff(x, y, 5, k || '#f3cd8a', 90, 7); if (!k) puff(x, y, 2, '#a9b0c8', 120, 5); } dust = [];
}
let dust = [];
// A boss walks on: dark bands, its portrait and its name
function entrance(dt) {
  if (!title) return; title.t += dt; const t = title.t, a = Math.min(1, t * 5, (2.3 - t) * 4); if (t > 2.3) { title = null; return; }
  const mid = L.top + L.lh * 1.75, h = Math.min(150, L.lh * 1.9) * a, s = calm ? 0 : (1 - Math.min(1, t * 3)) ** 2 * W; c.save(); c.globalAlpha = a; c.beginPath(); c.moveTo(0, mid - h * .42); c.lineTo(W, mid - h * .58); c.lineTo(W, mid + h * .42); c.lineTo(0, mid + h * .58); c.closePath(); const G = c.createLinearGradient(0, 0, W, 0); G.addColorStop(0, '#2a0f33'); G.addColorStop(.55, '#5c1f45'); G.addColorStop(1, '#c0392f'); c.fillStyle = G; c.fill(); c.strokeStyle = '#ffd23e'; c.lineWidth = 4; c.stroke(); c.clip();
  c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 9; i++) { const x = ((i * .23 - t * 1.6) % 1 + 1) % 1 * (W + 160) - 80; c.fillRect(x, mid - h * .5 + i * h * .11, 120, 3); }
  const pw = Math.min(h * .72, W * .2); Art.glow(c, W * .78 + s, mid, pw * 1.2, '#ffb02e', .7); Art.critter(c, title.k, 1, W * .78 + s, mid + pw * .72, pw * 1.05, { flip: 1, t: T, dpr: D });
  const z = Math.min(46, W * .085); c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeStyle = Art.INK; c.font = `400 ${z}px Lilita,sans-serif`; c.lineWidth = z * .26; c.strokeText(title.name, W * .07 - s, mid + z * .2); c.fillStyle = '#fff'; c.fillText(title.name, W * .07 - s, mid + z * .2); if (h > 100) { c.font = `400 ${z * .5}px Lilita,sans-serif`; c.lineWidth = z * .16; c.strokeText('Boss', W * .07 - s, mid - z * .85); c.fillStyle = '#ffd23e'; c.fillText('Boss', W * .07 - s, mid - z * .85); } c.restore();
}
function badge(x, y, lv, s) { // level pips
  const w = s * .16; for (let i = 0; i < lv; i++) { const a = x + (i - (lv - 1) / 2) * w * 1.35; c.beginPath(); c.arc(a, y, w * .5, 0, 7); c.fillStyle = lv === 5 ? '#ff7a4a' : '#ffd23e'; c.fill(); c.lineWidth = 2; c.strokeStyle = Art.INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(a - w * .12, y - w * .15, w * .16, 0, 7); c.fill(); }
}
// Smoke, then fire, as a fort weakens
function damage(x, q) {
  if (q > .6) return; const n = q < .3 ? 5 : 2;
  for (let i = 0; i < n; i++) {
    const y0 = L.top + L.lh * (.7 + (i * 1.37) % 3), k = calm ? .4 : (T * .5 + i * .37) % 1; c.globalAlpha = (1 - k) * .5; c.fillStyle = '#4a3a50'; c.beginPath(); c.arc(x + Math.sin(k * 5 + i) * 8, y0 - k * L.lh * .9, 6 + k * 13, 0, 7); c.fill();
    if (q < .3) { c.globalAlpha = 1; Art.glow(c, x, y0 - 12, 34 + Math.sin(T * 11 + i * 2) * 5, '#ff7a2e', .7); for (const [r, col] of [[1, '#ff7a2e'], [.55, '#ffe35a']]) { const h = (15 + Math.sin(T * 11 + i * 2) * 4) * r; c.fillStyle = col; c.beginPath(); c.moveTo(x - 9 * r, y0); c.quadraticCurveTo(x - 9 * r, y0 - h, x, y0 - h * 1.8); c.quadraticCurveTo(x + 9 * r, y0 - h, x + 9 * r, y0); c.fill(); } }
  }
  c.globalAlpha = 1;
}
// Falling leaves, snow, or rising sparks
function weather() {
  if (calm) return; const w = g.world, h = H - L.trayH;
  for (let i = 0; i < 20; i++) {
    const v = .05 + (i * 7 % 10) / 130, k = (T * v + i * .317) % 1, x = ((i * .618 + Math.sin(T * .6 + i) * .02 + (w === 2 ? 0 : k * .12)) % 1) * W, y = (w === 2 ? 1 - k : k) * h, r = 2 + i % 3;
    c.fillStyle = w === 1 ? 'rgba(255,255,255,.85)' : w === 2 ? `rgba(255,${150 + i * 4},60,${1 - k})` : i % 2 ? '#e2683f' : '#ffb84a'; c.beginPath();
    if (w === 2) Art.glow(c, x, y, r * 4, '#ff8a3a', (1 - k) * .7);
    w ? c.arc(x, y, r, 0, 7) : c.ellipse(x, y, r * 1.7, r * .9, T * 1.5 + i, 0, 7); c.fill();
  }
}
function draw(dt) {
  c.setTransform(D, 0, 0, D, 0, 0); c.drawImage(back, 0, 0, W, H);
  c.save(); shake = Math.max(0, shake - dt); if (shake && !calm) c.translate((Math.random() - .5) * shake * 16, (Math.random() - .5) * shake * 16);
  const hold = drag?.moved ? drag.i : picked, item = hold >= 0 ? g.tray[hold] : null;
  const over = drag?.moved ? laneAt(drag.y) : -1, tw = drag?.moved ? twin(drag.i, drag.x, drag.y) : null;
  if (aim || (drag?.hero && drag.moved) || (item && !tw)) for (let i = 0; i < 4; i++) { c.fillStyle = i === over ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(L.x0 - 8, L.top + L.lh * (i + .47), L.x1 - L.x0 + 16, L.lh * .45, L.lh * .2); c.fill(); }
  if (g.haz) { const h = g.haz, y = L.top + L.lh * (h.lane + .44), w = L.x1 - L.x0 + 16, hh = L.lh * .5; c.beginPath(); c.roundRect(L.x0 - 8, y, w, hh, L.lh * .2);
    if (h.on) { c.fillStyle = h.kind === 'snow' ? 'rgba(255,255,255,.72)' : 'rgba(255,240,225,.7)'; c.fill(); }
    else { c.fillStyle = h.kind === 'snow' ? 'rgba(80,130,220,.35)' : 'rgba(232,73,63,.4)'; if (calm || Math.sin(T * 12) > -.3) c.fill(); } }
  for (const [x, y, foe] of L.flags) Art.flag(c, x, y, foe, calm ? 1 : T + (foe ? 1 : 0), Math.max(.7, Math.min(1.2, L.lh / 90)), g.world);
  for (const u of [...g.units].sort((a, b) => LY(a) - LY(b))) {
    const age = Math.max(0, g.t - (u.at ?? -9)), pop = calm || age > .35 ? 1 : .35 + Math.sin(Math.min(1, age / .35) * 2.2) * .8, x = LX(u.x), y = LY(u), s0 = usize(u.k, u.lv, u.side), s = s0 * pop, fr = u.side && g.freeze > 0;
    if (item && !u.side && S.same(item, u)) { c.fillStyle = u === tw ? 'rgba(255,255,255,.95)' : 'rgba(255,246,150,.75)'; c.beginPath(); c.ellipse(x, y, s * .62, s * .2, 0, 0, 7); c.fill(); }
    if (u.id === g.heroId && u.k.includes('+')) { const n = u.k.split('+').length; for (let i = 0; i < n * 2 && !calm; i++) { const a = T * 2 + i * Math.PI / n; c.fillStyle = i % 2 ? '#ffd23e' : '#fff'; c.beginPath(); c.arc(x + Math.cos(a) * s * .62, y - s * .5 + Math.sin(a) * s * .2, s * .045, 0, 7); c.fill(); } }
    if (S.FOES[u.k]?.boss) Art.glow(c, x, y - s * .4, s * 1.25, '#ff5a3a', .32 + Math.sin(T * 3) * .08);
    if (u.id === g.heroId) { Art.glow(c, x, y - s * .3, s * .9, '#ffe07a', g.skillT <= 0 ? .5 : .22); c.strokeStyle = g.skillT <= 0 ? '#fff6a0' : '#ffd23e'; c.lineWidth = g.skillT <= 0 ? 5 + Math.sin(T * 8) * 1.5 : 3; c.beginPath(); c.ellipse(x, y, s * .6, s * .17, 0, 0, 7); c.stroke(); }
    if (u.walkT === undefined || Math.abs(T - u.walkT) > .4) { u.walkT = T; if (u.moving && !paused && !calm && !fr) fx.push({ x: x - (u.side ? -1 : 1) * s * .3, y, vx: 0, vy: -14, g: 0, r: s * .07, col: 'rgba(255,255,255,.55)', t: 0, life: .4 }); }
    if (u.lv === 5) { Art.glow(c, x, y - s * .45, s * (1.05 + Math.sin(T * 4) * .08), '#ffd86a', .6); }
    Art.critter(c, u.k, u.lv, x, y, s0, { pop, t: fr || paused ? u.id : T + u.id * .7, walk: u.moving && !fr, atk: u.atk, hit: u.hit, flip: u.side, frozen: fr, dpr: D });
    if (u.slow > 0 || u.stun > 0) { c.fillStyle = u.side ? '#a8d84a' : '#dff6ff'; for (let i = 0; i < 3; i++) { const a = T * 2.4 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * s * .42, y - s * .15 + Math.sin(a) * s * .12, s * .07, 0, 7); c.fill(); } }
    const top = y - s * ({ boss: 1.55, queen: 1.55, oven: 1.5, stove: 1.45, whisk: 1.3, pepper: 1.35, cone: 1.2 }[u.k] || 1.08 + (u.lv > 2 ? .1 : 0)), bw = S.FOES[u.k]?.boss ? s * 1.1 : s * .62;
    if (u.hp < u.max) { const bh = S.FOES[u.k]?.boss ? 8 : 5, v = Math.max(3, bw * u.hp / u.max); u.lag = Math.max(u.hp, (u.lag ?? u.max) - u.max * dt * .5); c.fillStyle = Art.INK; c.beginPath(); c.roundRect(x - bw / 2 - 2.5, top - 2.5, bw + 5, bh + 5, 5); c.fill(); c.fillStyle = '#fff3d0'; c.beginPath(); c.roundRect(x - bw / 2, top, Math.max(3, bw * u.lag / u.max), bh, 3); c.fill(); c.fillStyle = u.side ? '#f2483c' : '#62cf3f'; c.beginPath(); c.roundRect(x - bw / 2, top, v, bh, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x - bw / 2 + 1, top + .8, v - 2, bh * .32); }
  }
  for (const s of g.shots) { const x = LX(s.x), y = L.top + L.lh * (s.lane + .52), r = L.lh * (.075 + (s.lv - 1) * .015), d = s.side ? 1 : -1, col = s.k === 'cone' ? '#dff6ff' : s.k === 'skunk' ? '#a8d84a' : s.k === 'owl' ? '#ffe35a' : s.side ? '#ff7a2e' : ['#c9ee6a', '#7be0a0', '#6ed6e8', '#ffb35a', '#e39bff'][s.lv - 1] || '#ffe35a';
    Art.shadow(c, x, y + L.lh * .3, r * 1.4, r * .5, .35); Art.glow(c, x, y, r * 3.4, col, .75); c.fillStyle = col; for (let i = 3; i > 0; i--) { c.globalAlpha = .55 - i * .13; c.beginPath(); c.arc(x + d * i * r * 1.05, y + Math.sin(T * 20 + i) * r * .2, r * (1 - i * .2), 0, 7); c.fill(); } c.globalAlpha = 1; c.strokeStyle = Art.INK; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, r * 1.25, r, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * .35, y - r * .35, r * .4, r * .25, -.4, 0, 7); c.fill(); }
  if (g.haz && !g.haz.on) { const y = L.top + L.lh * (g.haz.lane + .79); c.font = `400 ${Math.max(16, L.lh * .24)}px Lilita,sans-serif`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = Art.INK; c.lineWidth = 5; c.lineJoin = 'round'; const s = g.haz.kind === 'snow' ? 'Snow coming!' : 'Steam coming!'; c.strokeText(s, W / 2, y); c.fillText(s, W / 2, y); }
  c.restore();
  if (g.freeze > 0) { c.fillStyle = `rgba(190,240,255,${Math.min(.25, g.freeze * .2)})`; c.fillRect(0, L.hz, W, H - L.hz - L.trayH); }
  damage(L.x0 * .5, g.gate / g.gateMax); if (!g.rush) damage(W - L.x0 * .5, g.fort / g.fortMax); weather();
  if (g.gate < g.gateMax * .3 && !g.over) { const G = c.createRadialGradient(W / 2, (H - L.trayH) / 2, Math.min(W, H) * .25, W / 2, (H - L.trayH) / 2, Math.max(W, H) * .65); G.addColorStop(0, 'rgba(232,40,50,0)'); G.addColorStop(1, `rgba(232,40,50,${calm ? .3 : .3 + Math.sin(T * 5) * .12})`); c.fillStyle = G; c.fillRect(0, 0, W, H - L.trayH - 8); }
  if (flash > 0) { flash -= dt; if (!calm) { c.fillStyle = `rgba(255,250,225,${Math.max(0, flash) * .9})`; c.fillRect(0, 0, W, H - L.trayH - 8); } }
  // tray
  const next = g.tray.indexOf(null);
  for (let i = 0; i < g.tray.length; i++) {
    const [x, y] = slotXY(i), s = L.slot, t = g.tray[i], match = item && i !== hold && S.same(item, t);
    Art.slot(c, x, y, s, match ? 'match' : i === hold ? 'hold' : t ? 'full' : 'empty', D); if (match && !calm) Art.glow(c, x, y, s * (.75 + Math.sin(T * 7) * .06), '#fff0a0', .5);
    if (i === next) { const q = g.hatch, w = Math.sin(T * 14) * .12 * q; c.save(); c.translate(x, y + s * .28); c.rotate(calm ? 0 : w); const z = s * (.14 + q * .16), G = c.createRadialGradient(-z * .35, -z * 1.7, 0, 0, -z, z * 1.5); G.addColorStop(0, '#fff'); G.addColorStop(.5, '#ffeccb'); G.addColorStop(1, '#d9a878'); if (q > .7) Art.glow(c, 0, -z, z * 2.6, '#ffe9a0', (q - .7) * 2); c.fillStyle = G; c.lineWidth = 3; c.strokeStyle = Art.INK; c.beginPath(); c.ellipse(0, -z * 1.15, z, z * 1.25, 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
    if (t && !(drag?.moved && drag.i === i)) { Art.critter(c, t.k, t.lv, x, y + s * .3, s * .58, { t: T + i, dpr: D }); badge(x, y + s * .39, t.lv, s * .62); }
  }
  drawFx(dt); entrance(dt);
  if (drag?.hero && drag.moved && S.heroOf(g)) { c.globalAlpha = .75; Art.critter(c, g.hero, 1, drag.x, drag.y + 14, L.slot * .95, { t: T, dpr: D, alpha: .75 }); c.globalAlpha = 1; }
  if (drag?.moved && item) { Art.critter(c, item.k, item.lv, drag.x, drag.y + L.slot * .1, L.slot * .85, { t: T, dpr: D }); }
}
const set = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; k === 'text' ? e.textContent = v : e.style[k] = v; } };
function hud() {
  if (g.rush) { const b = g.units.find(u => S.FOES[u.k]?.boss); g.fort = b ? Math.max(.001, b.hp / b.max) : 1; }
  set($('gateB'), 'transform', `scaleX(${(g.gate / g.gateMax).toFixed(3)})`); set($('fortB'), 'transform', `scaleX(${(g.fort / g.fortMax).toFixed(3)})`);
  set($('gateT'), 'text', 'Gate ' + Math.ceil(g.gate)); set($('fortT'), 'text', g.endless ? `Fort ${g.forts + 1}` : g.rush ? `Boss ${Math.min(3, g.beaten + 1)} of 3` : 'Fort ' + Math.ceil(g.fort));
  for (const b of $('spells').children) { if (!b.dataset.s) continue; const q = Math.min(1, g.magic / S.SPELLS[b.dataset.s].cost); set(b.firstChild, 'transform', `scaleY(${q.toFixed(2)})`); b.classList.toggle('aim', aim === b.dataset.s); set(b, 'opacity', q < 1 ? '.8' : '1'); }
  if (g.hero) {
    const b = $('heroB'), h = S.heroOf(g), rest = g.heroT > 0, wait = h && g.skillT > 0, key = b.clientWidth + g.hero + (rest ? 1 : 0); b.classList.toggle('aim', aim === 'hero'); b.classList.toggle('ready', !rest && !wait);
    set(b.lastChild, 'text', rest ? Math.ceil(g.heroT) : wait ? Math.ceil(g.skillT) : h ? 'Skill' : 'Send');
    if (key !== heroPic && b.clientWidth) { heroPic = key; const p = b.firstChild, w = p.clientWidth, q = p.clientHeight; p.width = w * D; p.height = q * D; const x = p.getContext('2d'); x.scale(D, D); Art.critter(x, g.hero, 1, w * .47, q * 1.75, q * 1.4, { t: 1, dpr: D, dim: rest }); }
  } else $('heroB').hidden = true;
  const s = lesson(); set($('tip'), 'text', s); $('tip').hidden = !s;
}
let last = 0, acc = 0, lag = 0, soon = []; // pictures to paint ahead, one each frame
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  // On a slow phone, draw fewer pixels so that battles stay smooth.
  if (g && !paused && dt < .1) { lag = Math.max(0, lag + (dt > .03 ? dt : -dt * .5)); if (lag > 2 && D > 1) { lag = 0; maxD = Math.max(1, D - .5); Art.lite = true; size(); } }
  if (snd && save.vMus > 0 && ac.state === 'running' && !document.hidden) snd.tick({ world: g ? g.world : wsel, battle: !!g && !g.over, boss: !!g && g.boss === 2 && g.units.some(u => S.FOES[u.k]?.boss) });
  if (!$('home').hidden) { T += dt; if (tab === 'tPlay' && $('tPlay').scrollTop < $('top').offsetHeight) { const p = $('poster'), x = p.getContext('2d'); if (p.width) { x.setTransform(D, 0, 0, D, 0, 0); Art.poster(x, p.width / D, p.height / D, calm ? 1 : T, D, wsel); } } return; }
  if (!g || !L) return;
  if (soon.length) { const [k, lv, s] = soon.shift(); Art.warm(k, lv, s * D); }
  if (!paused) {
    T += dt; noteT -= dt; if (!g.over) { acc += dt * (save.fast ? 2 : 1); while (acc >= 1 / 30) { acc -= 1 / 30; const w = g.wave; S.step(g, 1 / 30); if (g.stage === 1 && !save.learned && !g.deploys) g.wave = w; } }
    events(); if (g.over && !g.done) { g.done = 1; drag = null; setTimeout(finish, g.over > 0 ? 1300 : 800); if (g.over > 0 && !calm) for (let i = 0; i < 70; i++) fx.push({ paper: 4 + Math.random() * 8, x: Math.random() * W, y: -Math.random() * H * .4, vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 130, g: 60, col: ['#ffd23e', '#e8493f', '#7fd0ee', '#8fd46a', '#fff'][i % 5], t: -Math.random() * .3, life: 2.2 }); shake = .6; for (let i = 0; i < 5; i++) puff(g.over > 0 ? L.x1 + 20 : L.x0 - 20, L.top + L.lh * i * .9, 8, i % 2 ? '#ffd23e' : '#ff8a3a', 180, 8); }
  }
  draw(paused ? 0 : dt); hud();
}
new ResizeObserver(size).observe(document.body); document.fonts?.ready.then(size);
// Android back button: battle pauses, then leaves; false lets the app close.
window.goBack = () => { if (!g && !$('over').hidden) { $('over').hidden = true; return true; } if (!g) { if (tab === 'tPlay') return false; tab = 'tPlay'; menu(); size(); return true; } if (g.over || paused) home(); else pause(); return true; };
const BATTLE = KEY + '-battle', stash = () => { try { g && !g.over && g.t > 2 ? localStorage.setItem(BATTLE, JSON.stringify({ ...g, ev: [] })) : localStorage.removeItem(BATTLE); } catch {} };
addEventListener('pagehide', stash); document.addEventListener('visibilitychange', () => { if (document.hidden) stash(); });
window.claude?.hot?.snapshot?.(() => ({ g: g && !g.over ? { ...g, ev: [] } : null }));
const boot = d => { home(); mute(); let old = null; try { old = JSON.parse(localStorage.getItem(BATTLE)); localStorage.removeItem(BATTLE); } catch {} const b = d?.g || old; if (b?.v === 4 && Array.isArray(b.units) && Array.isArray(b.tray)) begin(b.stage, b); requestAnimationFrame(frame); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
