// Game rules only: no drawing, no DOM. All state is plain JSON, so it can be saved and tested in Node.
{
const LANES = 4, SLOTS = 8, MAXLV = 5, STAGES = 36, PER = 12, TEAM = 4;

// Critters (yours). Speed and range are in lane-percent; every: seconds between hits.
// from: stage that brings them for free. price: gold to unlock them.
const KINDS = {
  thorn: { hp: 60, dmg: 12, every: .8, range: 7, speed: 7, from: 1, role: 'Fighter', what: 'Tough and quick to bite. Good anywhere.', names: ['Pricklet', 'Bristler', 'Thornguard', 'Briar Knight', 'Bramble King'] },
  shell: { hp: 135, dmg: 7, every: 1.1, range: 7, speed: 5, from: 1, role: 'Wall', what: 'Soaks up hits for the friends behind.', names: ['Pebbleback', 'Mossback', 'Boulderback', 'Cragback', 'Old Mountain'] },
  frog:  { hp: 40, dmg: 12, every: 1.2, range: 27, speed: 5.5, from: 2, role: 'Shooter', what: 'Spits from far away. Keep it behind a wall.', names: ['Dribble', 'Spitter', 'Bog Slinger', 'Marsh Mortar', 'Swamp Oracle'] },
  hare:  { hp: 44, dmg: 10, every: .5, range: 7, speed: 14, from: 4, role: 'Raider', what: 'Races down empty lanes to hit the fort.', names: ['Skitter', 'Dasher', 'Gale Hare', 'Storm Hare', 'Thunderfoot'] },
  boar:  { hp: 88, dmg: 19, every: 1.4, range: 7, speed: 7.5, price: 250, fort: 2.5, push: 4, role: 'Breaker', what: 'Shoves foes back. Hits forts 2.5 times as hard.', names: ['Snuffle', 'Rooter', 'Tuskar', 'Iron Tusk', 'Earthshaker'] },
  bee:   { hp: 42, dmg: 8, every: 1.1, range: 22, speed: 6.5, price: 450, heal: 1.7, fly: 1, role: 'Healer', what: 'Heals the most hurt friend in its lane.', names: ['Bumble', 'Nectar Nurse', 'Honey Sage', 'Royal Healer', 'Queen of Hives'] },
  skunk: { hp: 78, dmg: 8, every: 1, range: 16, speed: 6, price: 700, slow: 2.2, role: 'Slower', what: 'Its cloud slows walking and hitting by half.', names: ['Whiffle', 'Stinker', 'Fumetail', 'Miasma', 'Lord of Stench'] },
  owl:   { hp: 40, dmg: 15, every: 1.8, range: 26, speed: 5, price: 1000, splash: 9, role: 'Blaster', what: 'Star bolts burst and hit whole groups.', names: ['Hoot', 'Moonwing', 'Star Reader', 'Night Mage', 'Comet Owl'] },
};
// Heroes: one per battle. Drag them between lanes; they come back a while after falling. after: stage to win first.
const HEROES = {
  bear: { hp: 330, dmg: 20, every: 1.2, range: 8, speed: 6, after: 0, cd: 20, hit: 1.2, stun: 2.8, name: 'Bruno the Bear', skill: 'Roar', what: 'A huge wall of fur. Roar stuns foes in his lane and the lanes beside it, and throws them back.' },
  fox: { hp: 190, dmg: 17, every: .55, range: 7, speed: 12, after: 8, cd: 14, hit: 4, name: 'Vix the Fox', skill: 'Dash', what: 'Quick blades. Dash cuts every foe in her lane at once.' },
  stag: { hp: 220, dmg: 16, every: 1.4, range: 26, speed: 5.5, after: 16, cd: 24, splash: 7, mend: .35, name: 'Fern the Stag', skill: 'Wild growth', what: 'Old forest magic. Wild growth heals everyone and evolves your weakest critter on the field.' },
  otter: { hp: 235, dmg: 15, every: .85, range: 8, speed: 8, after: 4, cd: 16, hit: 1.8, slow: 4, name: 'Otis the Otter', skill: 'Tidal wave', what: 'Calm until the water rises. Tidal wave sweeps the foes in his lane far back and slows them.' },
  ram: { hp: 290, dmg: 24, every: 1.5, range: 8, speed: 8.5, after: 12, cd: 18, hit: 2.4, siege: 9, name: 'Rhoda the Ram', skill: 'Battering charge', what: 'Built to break walls. Battering charge hits her whole lane and shakes the fort from anywhere.' },
  raven: { hp: 185, dmg: 16, every: 1.1, range: 24, speed: 7, after: 20, cd: 15, hit: 2.2, bolts: 9, name: 'Mora the Raven', skill: 'Feather storm', what: 'She sees every lane. Feather storm strikes foes all over the field.' },
};
// Evolved heroes: two or three heroes combined. The id joins the parts in the order above, such as 'bear+fox'.
const PAIRS = {
  'bear+fox': ['Razorfur', 'Savage dance'], 'bear+stag': ['Grovekeeper', 'Oak wrath'], 'bear+otter': ['Riverclaw', 'Flood roar'], 'bear+ram': ['Stonebrow', 'Avalanche'], 'bear+raven': ['Nightmaul', 'Black howl'],
  'fox+stag': ['Thornblade', 'Petal storm'], 'fox+otter': ['Tideblade', 'Rapids'], 'fox+ram': ['Emberhorn', 'Wildfire'], 'fox+raven': ['Duskwing', 'Thousand cuts'],
  'stag+otter': ['Springwarden', 'Living rain'], 'stag+ram': ['Elderhorn', 'Forest march'], 'stag+raven': ['Moonantler', 'Dream flock'],
  'otter+ram': ['Breakwater', 'Crashing tide'], 'otter+raven': ['Stormquill', 'Squall'], 'ram+raven': ['Thunderhorn', 'Sky hammer'],
};
const THIRD = { stag: 'of the Grove', otter: 'of the Tides', ram: 'of the Peaks', raven: 'of the Night' };
const EVOLVE = { 2: { lv: 3, gold: 400 }, 3: { lv: 5, gold: 1200 } }; // level each part needs, and the price
const fuseId = ks => Object.keys(HEROES).filter(k => ks.includes(k)).join('+');
const fused = {};
function heroDef(k) { // a plain hero, an evolved one, or undefined for anything else
  if (HEROES[k] || !k || !k.includes('+')) return HEROES[k];
  if (fused[k]) return fused[k];
  const ks = k.split('+'), p = ks.map(x => HEROES[x]), n = p.length; if (n > 3 || p.some(x => !x) || fuseId(ks) !== k) return undefined;
  const sum = q => p.reduce((s, x) => s + x[q], 0), pair = PAIRS[ks.slice(0, 2).join('+')], far = Math.max(...p.map(x => x.range));
  return fused[k] = { hp: Math.round(sum('hp') * (n > 2 ? .66 : .74)), dmg: +(sum('dmg') * (n > 2 ? .62 : .74)).toFixed(1), every: +(sum('every') / n).toFixed(2), range: far, speed: +(sum('speed') / n).toFixed(1), cd: Math.max(...p.map(x => x.cd)) + (n > 2 ? 2 : 0),
    splash: far > 10 ? p.find(x => x.splash)?.splash : undefined, parts: ks, name: n > 2 ? `${pair[0]} ${THIRD[ks[2]]}` : pair[0], skill: n > 2 ? `Grand ${pair[1].toLowerCase()}` : pair[1], what: `${p.map(x => x.name.split(' ')[0]).join(', ').replace(/, (\w+)$/, ' and $1')} in one body. Uses ${n > 2 ? 'all three skills' : 'both skills'} at once.` };
}
const HERO_MAX = 20, REVIVE = 18;
const heroLevel = xp => { let l = 1; while (l < HERO_MAX && xp >= 40 * l) { xp -= 40 * l; l++; } return { lv: l, xp, need: 40 * l }; };
// Relics come from chests; a second copy raises the level. v: strength at level 1, up: added per level.
const RELICS = {
  clover:  { name: 'Lucky clover', v: .08, up: .05, what: p => `${p}% of eggs hatch one level higher` },
  basket:  { name: 'Picnic basket', v: 2, up: 1, n: 1, what: p => `Start each battle with ${p} more critters` },
  honeypot:{ name: 'Honey pot', v: .012, up: .005, what: p => `Critters heal ${p}% of their health each second` },
  thistle: { name: 'Thistle coat', v: .2, up: .08, what: p => `Close-up attackers take back ${p}% of their damage` },
  hammer:  { name: 'Siege hammer', v: .2, up: .1, what: p => `Critters hit forts ${p}% harder` },
  moon:    { name: 'Moonstone', v: 2, up: 1, n: 1, what: p => `Each foe knocked out gives ${p} more magic` },
  feather: { name: 'Swift feather', v: .15, up: .06, what: p => `Critters walk ${p}% faster` },
  acorn:   { name: 'Golden acorn', v: .15, up: .08, what: p => `Earn ${p}% more gold in battle` },
  bell:    { name: 'Frost bell', v: .25, up: .12, what: p => `Cold snap lasts ${p}% longer, and frozen foes take that much more damage` },
  ember:   { name: 'Ember heart', v: .3, up: .12, what: p => `Fallen critters burst for ${p}% of their health` },
};
const RELIC_MAX = 5, CHEST = 350, relicVal = (k, lv) => RELICS[k].v + RELICS[k].up * (lv - 1);
const relicText = (k, lv) => RELICS[k].what(RELICS[k].n ? relicVal(k, lv) : +(relicVal(k, lv) * 100).toFixed(1));
function openChest(have) { // returns the relic found, or null when all are at the top level
  const ks = Object.keys(RELICS).filter(k => (have[k] || 0) < RELIC_MAX); if (!ks.length) return null;
  const fresh = ks.filter(k => !have[k]); return pick(fresh.length && (fresh.length > 7 || Math.random() < .65) ? fresh : ks);
}
// Lifetime goals: [target, gold] for each step
const GOALS = {
  stars: { what: n => `Earn ${n} stars`, steps: [[15, 100], [45, 300], [90, 800], [108, 1500]] },
  kills: { what: n => `Knock out ${n} foes`, steps: [[200, 80], [1500, 250], [6000, 700]] },
  merges: { what: n => `Evolve ${n} critters`, steps: [[100, 80], [800, 250], [3000, 700]] },
  fives: { what: n => n > 1 ? `Raise ${n} critters to level 5` : 'Raise a critter to level 5', steps: [[1, 100], [15, 300], [60, 700]] },
  bosses: { what: n => n > 1 ? `Defeat ${n} bosses` : 'Defeat a boss', steps: [[1, 80], [10, 250], [40, 700]] },
  combo: { what: n => `Evolve ${n} critters in one quick chain`, steps: [[3, 80], [5, 200], [7, 500]] },
  skills: { what: n => `Use hero skills ${n} times`, steps: [[10, 80], [80, 250], [300, 600]] },
  forts: { what: n => `Break ${n} forts in one endless run`, steps: [[5, 100], [12, 300], [20, 800]] },
  kinds: { what: n => `Own ${n} critter families`, steps: [[4, 60], [6, 200], [8, 500]] },
  fusions: { what: n => n > 1 ? `Evolve ${n} different heroes` : 'Evolve two heroes into one', steps: [[1, 150], [4, 400], [12, 1000]] },
  rush: { what: n => `Clear boss rush tier ${n}`, steps: [[1, 150], [4, 400], [8, 1000]] },
  relics: { what: n => `Find ${n} different relics`, steps: [[2, 60], [6, 200], [10, 600]] },
};
// Kitchenware (theirs)
const FOES = {
  pot:    { hp: 58, dmg: 10, every: .9, range: 7, speed: 5.5, gold: 2, name: 'Pot trooper' },
  whisk:  { hp: 34, dmg: 8, every: .55, range: 7, speed: 12, gold: 2, name: 'Whisk runner' },
  kettle: { hp: 42, dmg: 11, every: 1.5, range: 25, speed: 4.5, gold: 3, name: 'Kettle gunner' },
  stove:  { hp: 260, dmg: 26, every: 1.5, range: 8, speed: 3.2, gold: 8, name: 'Stove brute' },
  cube:   { hp: 95, dmg: 10, every: 1.1, range: 7, speed: 5, gold: 2, split: 'chip', name: 'Ice block' },
  chip:   { hp: 26, dmg: 6, every: .7, range: 7, speed: 8, gold: 1, name: 'Ice chip' },
  cone:   { hp: 44, dmg: 9, every: 1.4, range: 24, speed: 4.5, gold: 3, slow: 1.6, name: 'Frost scooper' },
  pepper: { hp: 40, dmg: 46, every: .3, range: 6, speed: 10, gold: 3, bomb: 10, name: 'Pepper bomber' },
  pan:    { hp: 130, dmg: 13, every: 1, range: 7, speed: 4.6, gold: 4, guard: .35, name: 'Pan guard' },
  gild:   { hp: 85, dmg: 0, every: 9, range: 0, speed: 13, gold: 35, flee: 1, name: 'Golden sugar pot' },
  boss:   { hp: 1000, dmg: 30, every: 1.8, range: 10, speed: 2.4, gold: 40, boss: 1, splash: 12, name: 'The Kettle King' },
  queen:  { hp: 950, dmg: 24, every: 2.2, range: 14, speed: 2.2, gold: 55, boss: 1, splash: 16, stun: 1, name: 'The Freezer Queen' },
  oven:   { hp: 1080, dmg: 28, every: 2.3, range: 18, speed: 2, gold: 70, boss: 1, splash: 22, name: 'The Grand Oven' },
};
// mix: foe, first stage inside the world, weight
const WORLDS = [
  { name: 'Orchard', boss: 'boss', mix: [['pot', 1, 10], ['whisk', 2, 5], ['kettle', 3, 5], ['stove', 5, 2.5]] },
  { name: 'Frozen Larder', boss: 'queen', hazard: 'snow', mix: [['pot', 1, 6], ['cube', 1, 8], ['whisk', 1, 4], ['cone', 2, 5], ['kettle', 4, 3], ['stove', 5, 2.5]] },
  { name: 'Ember Kitchen', boss: 'oven', hazard: 'steam', mix: [['pot', 1, 6], ['pepper', 1, 5], ['kettle', 1, 5], ['pan', 2, 6], ['whisk', 3, 4], ['stove', 4, 3]] },
];
const UPS = {
  slots: { name: 'Bigger burrow', what: 'critter slots in battle', step: 1, max: 8, cost: 70, each: 1 },
  might: { name: 'Fighting spirit', what: 'critter health and damage', step: .08, max: 15, cost: 50 },
  hatch: { name: 'Warm nests', what: 'hatching speed', step: .07, max: 10, cost: 60 },
  gate:  { name: 'Thicker gate', what: 'gate health', step: .15, max: 12, cost: 40 },
  magic: { name: 'Wild magic', what: 'magic recharge', step: .12, max: 10, cost: 45 },
};
const TRAIN = { step: .06, max: 10, cost: 40 };
const SPELLS = {
  rocks: { name: 'Rockslide', cost: 40, aim: true },
  honey: { name: 'Honey rain', cost: 45 },
  frost: { name: 'Cold snap', cost: 55 },
};
const upCost = (k, lv) => Math.round(UPS[k].cost * 1.38 ** lv / 5) * 5;
const trainCost = lv => Math.round(TRAIN.cost * 1.36 ** lv / 5) * 5;
const isBoss = s => s % 4 === 0;
const worldOf = s => Math.min(WORLDS.length - 1, (s - 1) / PER | 0);
const pick = a => a[Math.random() * a.length | 0];
const def = u => u.side ? FOES[u.k] : KINDS[u.k] || heroDef(u.k);
const hardOf = s => 1.115 ** (Math.min(s, PER) - 1) * 1.056 ** Math.max(0, s - PER);

// o: { ups, train, team, endless, relics: {kind: level} worn, hero, heroLv }
// Heroes also grow with the newest stage you have reached, so their numbers are the same in every battle.
const rankOf = reached => hardOf(Math.min(STAGES, reached)) ** .5;
function start(stage, o = {}) {
  const ups = o.ups || {}, b = k => 1 + UPS[k].step * (ups[k] || 0), rush = o.rush || 0, hard = o.endless ? 1.3 : rush ? hardOf(12) * 1.22 ** (rush - 1) : hardOf(stage);
  const gate = Math.round(480 * (o.endless ? 1.5 : hard ** .55) * b('gate')), fort = rush ? 1 : Math.round(o.endless ? 1500 : 1700 * hard);
  const pool = (o.team?.length ? o.team : Object.keys(KINDS).filter(k => KINDS[k].from <= stage)).slice(0, TEAM);
  const g = {
    v: 4, stage, endless: o.endless ? 1 : 0, rush, beaten: 0, gildT: Math.random() < .55 ? 14 + Math.random() * 30 : 1e9, world: o.endless || rush ? 0 : worldOf(stage), hard, might: b('might'), train: o.train || {}, hatchEvery: 2.3 / b('hatch'), regen: 2.6 * b('magic'),
    t: 0, gate, gateMax: gate, fort, fortMax: fort, magic: 30, gold: 0, kills: 0, freeze: 0, forts: 0, t0: 0,
    tray: Array(SLOTS + Math.min(UPS.slots.max, ups.slots || 0)).fill(null), hatch: 0, units: [], shots: [], nid: 1, wave: 5, boss: rush || (!o.endless && isBoss(stage)) ? 1 : 0, haz: null, hazT: 12,
    over: 0, merges: 0, deploys: 0, casts: 0, top: 1, ev: [], pool, r: {},
    fives: 0, bosses: 0, skills: 0, combo: 0, comboT: 0, comboTop: 0,
    hero: o.hero || '', rank: rankOf(o.reached || stage), heroLv: o.heroLv || 1, heroT: 0, skillT: 6, heroId: 0,
  };
  for (const [k, lv] of Object.entries(o.relics || {})) g.r[k] = relicVal(k, lv);
  g.tray[0] = { k: pool[0], lv: 1 }; g.tray[1] = { k: pool[0], lv: 1 }; g.tray[2] = { k: pool[1] || pool[0], lv: 1 };
  for (let i = 0; i < (g.r.basket || 0) && 3 + i < SLOTS; i++) g.tray[3 + i] = { k: pool[i % pool.length], lv: 1 };
  return g;
}
function stats(g, side, k, lv) {
  const hd = !side && heroDef(k); if (hd) { const q = g.might * (1 + .07 * (g.heroLv - 1)) * g.rank; return { hp: Math.round(hd.hp * q), dmg: hd.dmg * q }; }
  const d = side ? FOES[k] : KINDS[k], own = g.might * (1 + TRAIN.step * (g.train[k] || 0));
  const hp = side ? g.hard : own * 2.3 ** (lv - 1), dm = side ? g.hard : own * 2.15 ** (lv - 1);
  return { hp: Math.round(d.hp * hp), dmg: d.dmg * dm };
}
const power = d => d.parts ? (d.parts.length > 2 ? .75 : .85) : 1; // each skill of an evolved hero is a little weaker
// The numbers a player sees, with their upgrades and training counted in. o: { ups, train, heroLv, reached }
function sheet(k, lv, o) {
  const d = KINDS[k] || heroDef(k), g = { might: 1 + UPS.might.step * (o.ups?.might || 0), train: o.train || {}, heroLv: o.heroLv || 1, rank: rankOf(o.reached || 1) }, s = stats(g, 0, k, lv), n = Math.round, more = [];
  if (d.fort) more.push(`Forts take ${n(s.dmg * d.fort)} per hit`); if (d.push) more.push('Pushes foes back');
  if (d.heal) more.push(`Heals ${n(s.dmg * d.heal)} each time`); if (d.slow && KINDS[k]) more.push(`Slows foes by half for ${d.slow} seconds`); if (d.splash) more.push('Each shot hits foes close together');
  for (const x of HEROES[k] ? [k] : d.parts || []) {
    const h = HEROES[x], hit = n(s.dmg * (h.hit || 0) * power(d));
    more.push({ bear: `Roar: ${hit} damage and a ${h.stun} second stun (1.2 for bosses) in up to three lanes`, fox: `Dash: ${hit} damage to every foe in the lane`, stag: `Wild growth: heals everyone by ${n(h.mend * 100)}% and evolves your weakest critter`,
      otter: `Tidal wave: ${hit} damage, pushes the lane back and slows it for ${h.slow} seconds`, ram: `Battering charge: ${hit} damage to the lane and ${n(s.dmg * h.siege * power(d))} to the fort`, raven: `Feather storm: ${h.bolts} feathers of ${hit} damage, in any lane` }[x]);
  }
  if (d.cd) more.push(`Skill recharges in ${d.cd} seconds, returns ${REVIVE} seconds after falling`);
  return { hp: s.hp, dmg: n(s.dmg), rate: +(1 / d.every).toFixed(2), dps: n(s.dmg / d.every), range: d.range, speed: d.speed, more };
}
function spawn(g, side, k, lv, lane, x = side ? 100 : 0) {
  const s = stats(g, side, k, lv);
  const u = { id: g.nid++, side, k, lv, lane, x, hp: s.hp, max: s.hp, dmg: s.dmg, cd: .2, atk: 0, hit: 0, slow: 0, stun: 0, moving: 1, at: g.t };
  g.units.push(u); g.ev.push({ e: 'spawn', u });
  return u;
}
const same = (a, b) => a && b && a.k === b.k && a.lv === b.lv && a.lv < MAXLV;

// Evolving again within three seconds builds a chain that gives magic.
function evolved(g, lv, x) {
  g.merges++; g.top = Math.max(g.top, lv); if (lv === MAXLV) g.fives++;
  g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 3; g.comboTop = Math.max(g.comboTop, g.combo);
  if (g.combo > 1) { const m = Math.min(12, g.combo * 2); g.magic = Math.min(100, g.magic + m); g.ev.push({ e: 'combo', n: g.combo, ...x }); }
}
const heroOf = g => g.units.find(u => u.id === g.heroId && u.hp > 0);
// Sends the hero out, or moves them to another lane if they are already fighting.
function sendHero(g, lane) {
  if (g.over || !g.hero) return false; const h = heroOf(g);
  if (h) { if (h.lane === lane) return false; h.lane = lane; h.stun = 0; g.ev.push({ e: 'hop', u: h }); return true; }
  if (g.heroT > 0) return false; g.heroId = spawn(g, 0, g.hero, 1, lane).id; return true;
}
function skill(g) {
  const h = heroOf(g); if (g.over || !h || g.skillT > 0) return false;
  const d = heroDef(g.hero), dmg = h.dmg * power(d), boss = u => FOES[u.k].boss, back = (u, x) => { u.x = Math.min(100, u.x + (boss(u) ? x * .2 : x)); };
  const lane = g.units.filter(u => u.side && u.lane === h.lane), H = HEROES;
  g.skillT = d.cd; g.skills++; h.atk = .25; g.ev.push({ e: 'skill', u: h, k: g.hero, parts: d.parts || [g.hero] });
  for (const k of d.parts || [g.hero]) {
    if (k === 'bear') for (const u of g.units) { if (u.side && Math.abs(u.lane - h.lane) < 2) { u.stun = boss(u) ? 1.2 : H.bear.stun; back(u, 14); hurt(g, u, dmg * H.bear.hit); } }
    if (k === 'fox') for (const u of lane) hurt(g, u, dmg * H.fox.hit);
    if (k === 'otter') for (const u of lane) { back(u, 24); u.slow = Math.max(u.slow, H.otter.slow); hurt(g, u, dmg * H.otter.hit); }
    if (k === 'ram') { for (const u of lane) { back(u, 6); hurt(g, u, dmg * H.ram.hit); } if (!g.rush) hurtFort(g, 0, dmg * H.ram.siege); }
    if (k === 'raven') { const all = g.units.filter(u => u.side); for (let i = 0; i < H.raven.bolts && all.length; i++) { const u = pick(all.filter(u => u.hp > 0)) || pick(all); hurt(g, u, dmg * H.raven.hit); g.ev.push({ e: 'bolt', u, i }); } }
    if (k === 'stag') {
      let w = null; for (const u of g.units) if (!u.side) { u.hp = Math.min(u.max, u.hp + u.max * H.stag.mend); if (KINDS[u.k] && u.lv < MAXLV && (!w || u.lv < w.lv)) w = u; }
      if (w) grow(g, w);
    }
  }
  sweep(g); return true;
}
function grow(g, u) { u.lv++; const s = stats(g, 0, u.k, u.lv); u.hp = u.max = s.hp; u.dmg = s.dmg; u.at = g.t; evolved(g, u.lv, { u }); g.ev.push({ e: 'evolve', u }); }

// Drag tray slot i onto slot j: evolve if they match, otherwise swap.
function trayMove(g, i, j) {
  if (i === j || !g.tray[i]) return '';
  if (same(g.tray[i], g.tray[j])) {
    g.tray[j] = { k: g.tray[j].k, lv: g.tray[j].lv + 1 }; g.tray[i] = null; evolved(g, g.tray[j].lv, { slot: j });
    g.ev.push({ e: 'merge', slot: j, lv: g.tray[j].lv }); return 'merge';
  }
  [g.tray[i], g.tray[j]] = [g.tray[j], g.tray[i]]; return 'swap';
}
function deploy(g, i, lane) {
  const c = g.tray[i]; if (!c || g.over) return null;
  g.tray[i] = null; g.deploys++; return spawn(g, 0, c.k, c.lv, lane);
}
// Drop a critter on a matching one that is already fighting: it evolves and heals fully.
function evolve(g, i, id) {
  const c = g.tray[i], u = g.units.find(u => u.id === id);
  if (!u || u.side || !same(c, u)) return false;
  g.tray[i] = null; grow(g, u); return true;
}
function cast(g, k, lane) {
  if (g.over || g.magic < SPELLS[k].cost) return false;
  g.magic -= SPELLS[k].cost; g.casts++; g.ev.push({ e: k, lane });
  if (k === 'rocks') for (const u of g.units) { if (u.side && u.lane === lane) hurt(g, u, 95 * g.hard); }
  if (k === 'honey') for (const u of g.units) { if (!u.side) u.hp = Math.min(u.max, u.hp + u.max * .6); }
  if (k === 'frost') g.freeze = 4.5 * (1 + (g.r.bell || 0));
  sweep(g); return true;
}
function hurt(g, u, d) { if (u.side && g.freeze > 0) d *= 1 + (g.r.bell || 0); u.hp -= d; u.hit = .15; g.ev.push({ e: 'hit', u, d: Math.round(d) }); }
function hurtFort(g, side, d) {
  if (!side && g.rush) return; // a boss rush is won by beating the bosses
  if (!side) d *= 1 + (g.r.hammer || 0);
  if (side) g.gate = Math.max(0, g.gate - d); else g.fort = Math.max(0, g.fort - d);
  g.ev.push({ e: 'fort', side, d: Math.round(d) });
}
const near = (g, side, lane, x, r) => g.units.filter(v => v.side !== side && v.lane === lane && v.hp > 0 && Math.abs(v.x - x) <= r);
function sweep(g) {
  const born = [];
  if (g.r.ember) for (const u of g.units) if (!u.side && u.hp <= 0 && !u.burst) { u.burst = 1; g.ev.push({ e: 'boom', u }); for (const v of near(g, 0, u.lane, u.x, 10)) hurt(g, v, u.max * g.r.ember); }
  g.units = g.units.filter(u => {
    if (u.hp > 0) return true;
    if (u.gone) return false;
    if (u.side) { const d = FOES[u.k]; g.kills++; g.gold += d.gold * (1 + (g.r.acorn || 0)); if (d.boss) { g.bosses++; if (g.rush) { g.beaten++; if (g.beaten < WORLDS.length) { g.boss = 1; g.t0 = g.t; g.world = g.beaten; g.haz = null; g.hazT = 8; g.gate = Math.min(g.gateMax, g.gate + g.gateMax * .15); g.ev.push({ e: 'next', n: g.beaten }); } } } g.magic = Math.min(100, g.magic + 2.5 + (g.r.moon || 0)); if (d.split) born.push(u); }
    if (u.id === g.heroId) { g.heroId = 0; g.heroT = REVIVE; g.ev.push({ e: 'herodown', u }); }
    g.ev.push({ e: 'die', u }); return false;
  });
  for (const u of born) for (const q of [0, 4]) spawn(g, 1, FOES[u.k].split, 1, u.lane, Math.min(100, u.x + q));
}
function sendFoe(g) {
  const at = g.rush ? 8 : g.endless ? 3 + g.forts : (g.stage - 1) % PER + 1, m = WORLDS[g.world].mix.filter(x => x[1] <= at);
  let r = Math.random() * m.reduce((s, x) => s + x[2], 0), k = 'pot';
  for (const x of m) if ((r -= x[2]) < 0) { k = x[0]; break; }
  spawn(g, 1, k, 1, Math.random() * LANES | 0);
}
function sendBoss(g) { g.boss = 2; const u = spawn(g, 1, WORLDS[g.world].boss, 1, 1 + (Math.random() * 2 | 0)); g.ev.push({ e: 'boss', u }); }
// Snow slows everyone in a lane; steam burns everyone in it. Both give two seconds of warning.
function hazard(g, dt) {
  const kind = WORLDS[g.world].hazard; if (!kind) { g.haz = null; return; }
  if (!g.haz) { if ((g.hazT -= dt) <= 0) { g.haz = { kind, lane: Math.random() * LANES | 0, on: 0, t: 2.2 }; g.ev.push({ e: 'warn', lane: g.haz.lane, kind }); } return; }
  const h = g.haz; h.t -= dt;
  if (h.on && h.kind === 'snow') for (const u of g.units) if (u.lane === h.lane) u.slow = Math.max(u.slow, .2);
  if (h.t > 0) return;
  if (h.on) { g.haz = null; g.hazT = 10 + Math.random() * 7; return; }
  h.on = 1; h.t = h.kind === 'snow' ? 7 : 1.1; g.ev.push({ e: h.kind, lane: h.lane });
  if (h.kind === 'steam') for (const u of g.units) if (u.lane === h.lane) hurt(g, u, u.max * (FOES[u.k]?.boss ? .05 : .35));
}
function fortDown(g) { // endless: the next fort is stronger, your critters stay on the field
  g.forts++; g.gold += 25 + g.forts * 10; g.hard *= 1.17; g.fort = g.fortMax = Math.round(1500 * 1.17 ** g.forts); g.t0 = g.t;
  g.gate = Math.min(g.gateMax, g.gate + g.gateMax * .2); g.world = (g.forts / 3 | 0) % WORLDS.length; g.haz = null; g.hazT = 8; g.shots = [];
  for (const u of g.units) if (!u.side) u.x *= .35;
  g.boss = g.forts % 3 === 2 ? 1 : 0; g.ev.push({ e: 'fortdown', n: g.forts });
}
function step(g, dt) {
  if (g.over) return;
  const lap = g.t - g.t0, n = g.rush ? 8 : g.endless ? Math.min(12, 4 + g.forts) : Math.min(14, g.stage);
  g.t += dt; g.magic = Math.min(100, g.magic + g.regen * dt); g.freeze = Math.max(0, g.freeze - dt);
  g.comboT = Math.max(0, g.comboT - dt); g.heroT = Math.max(0, g.heroT - dt); if (heroOf(g)) g.skillT = Math.max(0, g.skillT - dt);
  const free = g.tray.indexOf(null);
  if (free >= 0 && (g.hatch += dt / g.hatchEvery) >= 1) {
    g.hatch = 0; g.tray[free] = { k: pick(g.pool), lv: Math.random() < .06 + (g.r.clover || 0) ? 2 : 1 }; g.ev.push({ e: 'hatch', slot: free });
  }
  // The longer a battle lasts, the faster they come.
  if (!g.freeze && (g.wave -= dt) <= 0) {
    g.wave = Math.max(1.5, (3.9 - n * .07) - lap * .01) * (.75 + Math.random() * .5);
    sendFoe(g); if (Math.random() < Math.min(.4, lap / 300 + n * .012)) sendFoe(g);
  }
  if ((g.gildT -= dt) <= 0) { g.gildT = 1e9; spawn(g, 1, 'gild', 1, Math.random() * LANES | 0); g.ev.push({ e: 'gild' }); }
  if (g.boss === 1 && (g.rush ? lap > 9 : lap > 45 || g.fort < g.fortMax * .6)) sendBoss(g);
  hazard(g, dt);

  for (const u of g.units) {
    if (u.hp <= 0) continue;
    const d = def(u), dir = u.side ? -1 : 1, pace = u.slow > 0 ? .5 : 1;
    u.hit = Math.max(0, u.hit - dt); u.atk = Math.max(0, u.atk - dt); u.slow = Math.max(0, u.slow - dt); u.stun = Math.max(0, u.stun - dt);
    if (!u.side && g.r.honeypot && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * g.r.honeypot * dt);
    if (d.flee && !g.freeze && !u.stun) { u.moving = 1; u.x -= d.speed * pace * dt; if (u.x <= 0) { u.hp = 0; u.gone = 1; } continue; }
    if ((u.side && g.freeze) || u.stun) { u.moving = 0; continue; }
    u.cd -= dt * pace;
    if (d.heal && u.cd <= 0) {
      let v = null; for (const w of g.units) if (w.side === u.side && w.lane === u.lane && w !== u && w.hp > 0 && w.hp < w.max * .95 && Math.abs(w.x - u.x) < 32 && (!v || w.hp / w.max < v.hp / v.max)) v = w;
      if (v) { u.cd = d.every; u.atk = .25; v.hp = Math.min(v.max, v.hp + u.dmg * d.heal); g.ev.push({ e: 'heal', u: v }); }
    }
    let foe = null, gap = 1e9;
    for (const v of g.units) if (v.side !== u.side && v.lane === u.lane && v.hp > 0) {
      const q = (v.x - u.x) * dir; if (q > -4 && q < gap) { gap = q; foe = v; }
    }
    const hits = foe && gap <= d.range, wall = u.side ? u.x : 100 - u.x, atWall = wall <= d.range && !hits;
    if (hits || atWall) {
      u.moving = 0;
      if (u.cd <= 0) {
        u.cd = d.every; u.atk = .25; g.ev.push({ e: 'swing', u });
        const group = d.boss || d.bomb;
        if (group && hits) for (const v of near(g, u.side, u.lane, d.boss ? foe.x : u.x, d.splash || d.bomb)) { hurt(g, v, u.dmg); if (d.stun) v.stun = d.stun; if (g.r.thistle && !d.bomb) hurt(g, u, u.dmg * g.r.thistle); }
        else if (d.range > 10 && !group) g.shots.push({ side: u.side, lane: u.lane, x: u.x + dir * 2, dmg: u.dmg, k: u.k, lv: u.lv, id: g.nid++ });
        else if (atWall) hurtFort(g, u.side, u.dmg * (d.fort || 1));
        else { hurt(g, foe, u.dmg); if (u.side && g.r.thistle) hurt(g, u, u.dmg * g.r.thistle); if (d.push && !FOES[foe.k]?.boss) foe.x = Math.min(100, foe.x + d.push); }
        if (d.bomb) { u.hp = 0; g.ev.push({ e: 'boom', u }); }
      }
    } else { u.moving = 1; u.x = Math.min(100, Math.max(0, u.x + dir * d.speed * (u.side ? 1 : 1 + (g.r.feather || 0)) * pace * dt)); }
  }
  g.shots = g.shots.filter(s => {
    const dir = s.side ? -1 : 1, d = def(s); s.x += dir * 55 * dt;
    const v = near(g, s.side, s.lane, s.x, 2.5)[0];
    if (v) {
      for (const w of d.splash ? near(g, s.side, s.lane, s.x, d.splash) : [v]) { hurt(g, w, s.dmg * (FOES[w.k]?.guard || 1)); if (d.slow) w.slow = Math.max(w.slow, d.slow); }
      if (d.splash) g.ev.push({ e: 'burst', x: s.x, lane: s.lane });
      return false;
    }
    if (s.x >= 100 || s.x <= 0) { hurtFort(g, s.side, s.dmg); return false; }
    return true;
  });
  sweep(g);
  if (g.gate <= 0) g.over = -1; else if (g.rush) { if (g.beaten >= WORLDS.length) g.over = 1; } else if (g.fort <= 0) { if (g.endless) fortDown(g); else g.over = 1; }
}
const score = g => g.forts * 100 + g.kills * 5;
function reward(g, best) {
  g.gold = Math.round(g.gold);
  if (g.endless) return { stars: 0, gold: g.gold };
  if (g.rush && g.over > 0) return { stars: 3, gold: g.gold + (best ? 80 : 200) + g.rush * 40 };
  if (g.over < 0) return { stars: 0, gold: Math.round(g.gold / 2) };
  const q = g.gate / g.gateMax, stars = q > .75 ? 3 : q > .35 ? 2 : 1;
  return { stars, gold: g.gold + (best ? 15 + g.stage * 4 : 50 + g.stage * 15) };
}

// ---------- daily rewards and quests (dates are the player's own, as YYYY-MM-DD) ----------
const GIFTS = [60, 80, 100, 130, 160, 200, 400];
const QUESTS = {
  merges: { what: n => `Evolve critters ${n} times`, n: 25, gold: 60 },
  kills: { what: n => `Knock out ${n} foes`, n: 50, gold: 60 },
  wins: { what: n => `Win ${n} battles`, n: 3, gold: 80 },
  casts: { what: n => `Cast ${n} spells`, n: 8, gold: 50 },
  deploys: { what: n => `Send out ${n} critters`, n: 40, gold: 50 },
  tops: { what: n => `Evolve a critter to level 4 in ${n} battles`, n: 2, gold: 90 },
  forts: { what: n => `Break ${n} forts in endless mode`, n: 3, gold: 90, endless: 1 },
};
const dayBefore = d => { const [y, m, q] = d.split('-').map(Number), x = new Date(y, m - 1, q - 1, 12); return [x.getFullYear(), x.getMonth() + 1, x.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
function quests(day, endless) { // the same three all day
  let s = 7; for (const c of day) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const ks = Object.keys(QUESTS).filter(k => endless || !QUESTS[k].endless), out = [];
  while (out.length < 3) { s = (s * 1103515245 + 12345) >>> 0; const k = ks.splice((s >>> 8) % ks.length, 1)[0]; out.push({ k, n: QUESTS[k].n, have: 0, got: 0 }); }
  return out;
}
function gift(last, streak, today) { // what today's gift is; ready is false once taken
  if (last && last >= today) return { ready: false, streak };
  const s = last === dayBefore(today) ? streak + 1 : 1; return { ready: true, streak: s, gold: GIFTS[(s - 1) % 7] };
}
globalThis.Sim = { sheet, hero: heroDef, fuseId, EVOLVE, HEROES, HERO_MAX, heroLevel, heroOf, sendHero, skill, RELICS, RELIC_MAX, CHEST, relicText, openChest, GOALS, def, LANES, SLOTS, MAXLV, STAGES, PER, TEAM, KINDS, FOES, WORLDS, UPS, TRAIN, SPELLS, GIFTS, QUESTS, upCost, trainCost, isBoss, worldOf, start, step, same, trayMove, deploy, evolve, cast, score, reward, quests, gift };
}
