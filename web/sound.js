// All sound. Instruments and effects are computed once into short recordings, then played back;
// the music is a score below, played a little ahead of time by tick(). No audio files.
{
const SR = 32000, TAU = Math.PI * 2, C5 = 523.25;
const make = (len, f) => { const a = new Float32Array(len * SR | 0); let peak = 0; for (let i = 0; i < a.length; i++) { a[i] = f(i / SR, i); peak = Math.max(peak, Math.abs(a[i])); } const fade = Math.min(a.length, SR * .012 | 0); for (let i = 0; i < fade; i++) a[a.length - 1 - i] *= i / fade; if (peak) for (let i = 0; i < a.length; i++) a[i] /= peak; return a; };
const noise = () => Math.random() * 2 - 1, env = (t, a, d) => Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d), sin = (f, t) => Math.sin(TAU * f * t);
const low = () => { let y = 0; return (x, hz) => y += (x - y) * (1 - Math.exp(-TAU * hz / SR)); };
const band = () => { let l = 0, b = 0; return (x, hz, q = .3) => { const f = 2 * Math.sin(Math.PI * Math.min(hz, SR / 6.5) / SR); l += f * b; b += f * (x - l - q * b); return b; }; };
const glide = (f0, f1, t, len) => f0 * len / Math.log(f1 / f0) * (Math.exp(Math.log(f1 / f0) * Math.min(t, len) / len) - 1) + f1 * Math.max(0, t - len); // phase of a sliding tone, in cycles
const mix = (len, parts) => { const out = new Float32Array(len * SR | 0); for (const [a, at, vol, rate = 1] of parts) { const s = at * SR | 0; for (let i = 0; s + i < out.length; i++) { const p = i * rate, k = p | 0; if (k + 1 >= a.length) break; out[s + i] += (a[k] + (a[k + 1] - a[k]) * (p - k)) * vol; } } let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); return out.map(v => v / (m || 1)); };
const semi = n => 2 ** (n / 12);

// ---------- instruments, all recorded at C5 ----------
const INST = {
  marimba: () => make(.8, t => sin(C5, t) * Math.exp(-t / .2) + .3 * sin(C5 * 3.98, t) * Math.exp(-t / .05) + .08 * sin(C5 * 9.2, t) * Math.exp(-t / .015)),
  harp: () => { const n = Math.round(SR / C5), b = Array.from({ length: n }, noise), s = low(); for (let i = 0; i < n * 2; i++) b[i % n] = s(b[i % n], 3400); return mix(1.35, [[make(1.4, (t, i) => { const k = i % n, v = b[k]; b[k] = (v * .5 + b[(k + 1) % n] * .5) * .997; return v * Math.min(1, t / .002); }), 0, 1, semi(-.18)]]); }, // the string model comes out a little sharp
  flute: () => { const n = low(); return make(1.6, t => { const v = t + .0009 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2.5) * .55, e = Math.min(1, t / .045) * Math.exp(-t / 1.1); return e * (sin(C5, v) + .28 * sin(C5 * 2, v) + .1 * sin(C5 * 3, v) + n(noise(), 2600) * .06); }); },
  bell: () => make(1.8, t => sin(C5, t) * Math.exp(-t / .6) + .45 * sin(C5 * 2.76, t) * Math.exp(-t / .25) + .2 * sin(C5 * 5.4, t) * Math.exp(-t / .1)),
  horn: () => make(1.3, t => { const e = Math.min(1, t / .06) * Math.exp(-t / .8); let v = 0; for (let k = 1; k < 9; k++) v += Math.sin(TAU * C5 * k * t) / k * Math.min(1, Math.exp(-(k - 2) * .45) * Math.min(1, t / (.02 * k))); return e * v; }),
  bass: () => make(1, t => env(t, .008, .38) * (sin(C5, t) + .6 * sin(C5 * 2, t) * Math.exp(-t / .22) + .35 * sin(C5 * 3, t) * Math.exp(-t / .14) + .15 * sin(C5 * 4, t) * Math.exp(-t / .08))),
  pad: () => make(3.2, t => { let v = 0; for (const d of [.997, 1, 1.0035]) for (let k = 1; k < 6; k++) v += Math.sin(TAU * C5 * d * k * t + k * d * 9) / k ** 1.9; return v * Math.min(1, t / .5) * Math.min(1, (3.2 - t) / 1.1); }),
  kick: () => make(.3, t => Math.sin(TAU * glide(130, 48, t, .09)) * Math.exp(-t / .1)),
  shaker: () => { const b = band(); return make(.09, t => b(noise(), 4600, .7) * Math.min(1, t / .015) * Math.exp(-t / .022)); },
  brush: () => { const b = band(); return make(.22, t => b(noise(), 1900, .9) * env(t, .002, .055) + .5 * sin(190, t) * Math.exp(-t / .04)); },
  tom: () => make(.45, t => Math.sin(TAU * glide(170, 82, t, .16)) * Math.exp(-t / .15)),
};
// ---------- effects ----------
const knock = (hz, d, bite) => { const b = band(); return make(d * 5, t => Math.sin(TAU * glide(hz * 1.7, hz, t, .03)) * Math.exp(-t / d) + bite * b(noise(), hz * 7, .8) * Math.exp(-t / (d * .3))); };
const clank = (hz, d) => make(d * 5, t => [[1, 1], [2.31, .6], [3.87, .35], [5.12, .2]].reduce((s, [r, v]) => s + v * sin(hz * r, t) * Math.exp(-t * r / (d * 1.8)), 0) + noise() * .5 * Math.exp(-t / .004));
const whoosh = (len, a, b) => { const f = band(); return make(len, t => f(noise(), a * (b / a) ** (t / len), .5) * Math.sin(Math.PI * Math.min(1, t / len)) ** 1.5); };
const pop = (a, b, len) => make(len, t => Math.sin(TAU * glide(a, b, t, len)) * Math.min(1, t / .004) * Math.exp(-t / (len * .45)));
const run = (inst, notes, gap, len) => mix(len, notes.map((n, i) => [I(inst), i * gap, 1 - i * .04, semi(n)]));
const FX = {
  tap: () => knock(620, .016, .15),
  pick: () => pop(420, 640, .07),
  swap: () => knock(420, .02, .2),
  no: () => mix(.4, [[knock(190, .05, .1), 0, 1], [knock(150, .06, .1), .11, 1]]),
  bite: () => mix(.25, [[knock(170, .04, .5), 0, 1], [whoosh(.09, 2400, 900), 0, .35]]),
  hitFoe: () => mix(.35, [[clank(610, .045), 0, .55], [knock(210, .035, .3), 0, .8]]),
  hitFoe2: () => mix(.35, [[clank(790, .04), 0, .5], [knock(240, .03, .3), 0, .8]]),
  hitPal: () => knock(150, .045, .35),
  fort: () => mix(.6, [[knock(85, .09, .5), 0, 1], [knock(240, .03, .6), .012, .35]]),
  shoot: () => pop(520, 210, .11),
  spawn: () => mix(.3, [[pop(240, 560, .12), 0, 1], [pop(420, 760, .08), .07, .5]]),
  foeDie: () => mix(.7, [[clank(520, .06), 0, .8], [clank(690, .05), .075, .5], [clank(440, .07), .16, .35], [knock(120, .06, .3), 0, .7]]),
  palDie: () => mix(.5, [[pop(620, 230, .26), 0, .7], [whoosh(.28, 900, 300), .04, .6]]),
  coin: () => mix(.7, [[I('bell'), 0, .8, semi(16)], [I('bell'), .07, 1, semi(21)]]),
  merge: () => run('marimba', [0, 4, 7, 12], .05, .9),
  evolve: () => mix(1.5, [[run('marimba', [0, 4, 7, 12, 16], .055, 1.2), 0, 1], [I('bell'), .24, .4, semi(24)]]),
  hop: () => mix(.35, [[pop(260, 520, .14), 0, .8], [knock(130, .05, .3), .16, .8]]),
  heal: () => mix(.6, [[I('bell'), 0, .7, semi(7)], [I('bell'), .06, .6, semi(12)]]),
  boom: () => { const l = low(); return mix(1, [[make(.9, t => l(noise(), 2400 * Math.exp(-t / .12) + 120) * env(t, .003, .2)), 0, 1], [make(.7, t => Math.sin(TAU * glide(95, 34, t, .25)) * Math.exp(-t / .2)), 0, .9]]); },
  rocks: () => { const l = low(); return mix(1.7, [[make(1.6, t => l(noise(), 260) * Math.sin(Math.PI * Math.min(1, t / 1.6)) ** .7), 0, .7], ...Array.from({ length: 9 }, (_, i) => [knock(70 + i * 17 % 60, .08, .7), .08 + i * .13, .75 - i * .05])]); },
  honey: () => run('harp', [0, 2, 4, 7, 9, 12, 14, 16, 19, 24], .055, 1.9),
  frost: () => mix(2, [[whoosh(.7, 5000, 1500), 0, .3], ...[24, 19, 23, 16, 12, 28].map((n, i) => [I('bell'), i * .07, .6, semi(n)])]),
  warn: () => mix(.7, [[I('marimba'), 0, 1, semi(7)], [I('marimba'), .16, 1, semi(2)], [I('marimba'), .32, 1, semi(7)]]),
  snow: () => whoosh(1.3, 500, 1500),
  steam: () => { const b = band(); return make(1.1, t => b(noise(), 3000 - t * 1200, .9) * env(t, .04, .35)); },
  boss: () => mix(2.4, [[I('tom'), 0, 1, .6], [I('tom'), .22, .9, .6], [I('horn'), .44, .7, semi(-17)], [I('horn'), .44, .6, semi(-10)], [I('horn'), .95, .8, semi(-16)], [I('horn'), .95, .6, semi(-9)], [I('tom'), .95, 1, .5]]),
  roar: () => { const a = band(), b = band(), n = low(); return make(1.25, t => { const f = 88 * (1 + .35 * Math.sin(Math.PI * Math.min(1, t / .9))) * (1 + .03 * Math.sin(TAU * 27 * t)); roarP = (t ? roarP : 0) + f / SR; const src = (roarP % 1) * 2 - 1 + n(noise(), 1800) * 1.4; return (a(src, 420 + 260 * Math.sin(Math.PI * t / 1.25), .35) + .6 * b(src, 1050, .4)) * Math.min(1, t / .07) * Math.min(1, (1.25 - t) / .5); }); },
  dash: () => mix(.8, [[whoosh(.3, 700, 4200), 0, 1], [whoosh(.25, 900, 4800), .1, .7], [clank(1450, .09), .16, .22], [clank(1720, .08), .24, .18]]),
  growth: () => mix(2.2, [[run('harp', [0, 4, 7, 12, 16, 19], .08, 1.8), 0, 1], [I('flute'), .1, .35, semi(12)], [I('bell'), .5, .35, semi(24)]]),
  chain: () => mix(.5, [[I('bell'), 0, 1, semi(12)], [I('marimba'), 0, .8, semi(12)]]),
  win: () => mix(3.2, [[0, 0], [.16, 0], [.32, 0], [.48, 5], [.8, 3.99], [1.12, 7]].flatMap(([at, n], i) => [0, 4, 7].map(q => [I('horn'), at, .42, semi((n | 0) + q - 5)]).concat([[I('marimba'), at, .5, semi((n | 0) + 7)], [I('tom'), at, i > 2 ? .6 : .35, .8]])).concat([[I('bell'), 1.12, .4, semi(19)], [I('bell'), 1.26, .35, semi(24)]])),
  lose: () => mix(2.4, [[7, 0], [5, .28], [3, .56], [0, .9]].flatMap(([n, at]) => [[I('flute'), at, .8, semi(n - 5)], [I('harp'), at, .6, semi(n - 17)]])),
  chest: () => mix(2.4, [[knock(160, .06, .6), 0, .8], [run('harp', [0, 4, 7, 11, 12, 16, 19, 24], .07, 2), .14, .9], [I('bell'), .72, .5, semi(24)]]),
  buy: () => mix(.8, [[I('marimba'), 0, .8, semi(7)], [I('marimba'), .08, .9, semi(12)], [I('bell'), .08, .3, semi(24)]]),
};
let roarP = 0;
const raw = {}, I = k => raw[k] ||= (INST[k] || FX[k])();
// how loud each effect sits in the mix, and how often it may repeat (seconds)
const VOL = { tap: .3, pick: .25, swap: .3, no: .4, bite: .16, hitFoe: .2, hitFoe2: .2, hitPal: .2, fort: .32, shoot: .13, spawn: .34, foeDie: .3, palDie: .32, coin: .1, merge: .5, evolve: .5, hop: .4, heal: .13, boom: .55, rocks: .75, honey: .5, frost: .45, warn: .42, snow: .35, steam: .4, boss: .65, roar: .75, dash: .55, growth: .55, chain: .3, win: .6, lose: .5, chest: .6, buy: .45 };
const GAP = { hitFoe: .07, hitPal: .1, bite: .09, fort: .13, shoot: .08, foeDie: .08, palDie: .1, coin: .12, heal: .35, boom: .1 };
const WET = new Set(['evolve', 'honey', 'frost', 'boom', 'rocks', 'boss', 'roar', 'dash', 'growth', 'win', 'lose', 'chest', 'chain']);

// ---------- the score: eight steps to a bar, '-' holds, '.' rests ----------
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + (s.at(-1) - 5) * 12;
const CH = { C: [0, 4, 7], G: [7, 11, 14], Am: [9, 12, 16], F: [5, 9, 12], E: [4, 8, 11], Dm: [2, 5, 9], Bb: [10, 14, 17], Gm: [7, 10, 14], A: [9, 13, 16] };
const read = s => { const a = s.trim().split(/\s+/), o = []; a.forEach((x, i) => { if (x === '.' || x === '-') return; let n = 1; while (a[i + n] === '-') n++; o[i] = [note(x), n]; }); return o; };
const SONGS = [
  { bpm: 112, lead: ['marimba', 'flute'], soft: 'harp', A: ['C Am F G C Am F C', `E5 . G5 . A5 G5 E5 . C5 . E5 . A5 . G5 . F5 . A5 . G5 F5 E5 . D5 - - . G4 . A4 B4 C5 . E5 . G5 E5 C5 . A4 . C5 . E5 . D5 C5 F5 E5 D5 . G5 F5 D5 . C5 - - - . . . .`],
    B: ['F C G Am F C G G', `A5 - G5 F5 . F5 A5 . G5 - E5 C5 . E5 G5 . F5 - D5 B4 . D5 G5 . E5 - - . A4 . B4 . C5 . F5 . A5 . F5 . E5 . G5 . C6 - . . B5 . A5 . G5 . F5 . D5 . E5 . G5 - . .`] },
  { bpm: 92, lead: ['bell', 'flute'], soft: 'harp', A: ['Am F C G Am F E Am', `E5 . . A5 . . G5 E5 F5 . . C5 . . D5 F5 E5 . . G5 . . E5 C5 D5 - - . B4 . D5 . C5 . . E5 . . A5 B5 C6 . . A5 . . F5 . E5 . G#5 . B5 . G#5 . A5 - - - . . . .`],
    B: ['F C G C F Am E E', `C6 - B5 A5 . A5 . . G5 - E5 C5 . E5 . . D5 . F5 . B5 . A5 . G5 - E5 - . . . . F5 . A5 . C6 . A5 . E5 . A5 . C6 - . . B5 . A5 . G#5 . F5 . E5 - - - . . B4 .`] },
  { bpm: 126, lead: ['horn', 'marimba'], soft: 'marimba', A: ['Dm Dm Bb C Dm Gm A Dm', `D5 . D5 F5 . E5 D5 . A4 . D5 . F5 . E5 D5 D5 . Bb4 . D5 . F5 . E5 - C5 . G4 . C5 . D5 . D5 F5 . G5 A5 . Bb5 . A5 G5 . F5 G5 . A5 . G5 . E5 . C#5 . D5 - - . . . . .`],
    B: ['Gm Dm A Dm Bb F Gm A', `G5 - Bb5 . A5 G5 . . F5 - A5 . G5 F5 . . E5 . C#5 . E5 . G5 . F5 - D5 - . . . . D5 . F5 . Bb5 . A5 . C6 - A5 . F5 . . . Bb5 . A5 . G5 . E5 . A5 - - - C#5 . E5 .`] },
];
for (const s of SONGS) for (const p of ['A', 'B']) s[p] = { ch: s[p][0].split(' ').map(c => CH[c]), mel: read(s[p][1]) };
const LV = { marimba: .46, flute: .27, bell: .27, horn: .2, harp: .2 };
const PAN = { marimba: -.15, harp: .35, flute: .15, bell: -.2, horn: 0, shaker: .3 };

class Player {
  constructor(ctx) {
    this.ctx = ctx; this.buf = {}; this.last = {}; this.voices = 0; this.step = 0; this.at = 0; this.song = '';
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; }, lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = .004; lim.release.value = .16; lim.connect(ctx.destination);
    this.mus = g(.6); this.fx = g(.8); this.wet = g(.32); this.mus.connect(lim); this.fx.connect(lim);
    const c = ctx.createConvolver(), l = ctx.sampleRate * 1.3 | 0, b = ctx.createBuffer(2, l, ctx.sampleRate); // a small wooden hall
    for (const ch of [0, 1]) { const d = b.getChannelData(ch), f = low(); for (let i = 0; i < l; i++) d[i] = f(noise(), 5200 * Math.exp(-i / l * 2) + 500) * Math.exp(-i / l * 5.5); }
    c.buffer = b; this.send = g(1); this.send.connect(c); c.connect(this.wet); this.wet.connect(lim); this.musSend = g(.35); this.mus.connect(this.musSend); this.musSend.connect(c); this.fxSend = g(1); this.fxSend.connect(this.send);
  }
  // Prepares the recordings a few at a time so nothing stutters.
  warm() { const ks = [...Object.keys(INST), ...Object.keys(FX)].filter(k => !raw[k]), go = () => { const t = Date.now(); while (ks.length && Date.now() - t < 9) I(ks.shift()); if (ks.length) setTimeout(go, 12); }; go(); }
  volume(m, f) { const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime(m * m * 1.5, t, .03); this.fx.gain.setTargetAtTime(f * f * 1.25, t, .03); this.fxSend.gain.setTargetAtTime(f * f * 1.25, t, .03); }
  hit(k, when, vol, rate, out, pan = 0, len = 0) {
    const c = this.ctx; if (!this.buf[k]) { const a = I(k); (this.buf[k] = c.createBuffer(1, a.length, SR)).copyToChannel(a, 0); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.setValueAtTime(vol, when);
    if (len) { g.gain.setValueAtTime(vol, when + len); g.gain.exponentialRampToValueAtTime(.0008, when + len + .18); }
    s.connect(g); let e = g; if (pan && c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } for (const o of out) e.connect(o);
    s.start(when); if (len) s.stop(when + len + .2); this.voices++; s.onended = () => { this.voices--; g.disconnect(); if (e !== g) e.disconnect(); };
  }
  // o: { rate, vol, pan }. Small random changes keep repeated hits from sounding like a machine.
  play(k, o = {}) {
    const t = this.ctx.currentTime; if (this.voices > 40 || t - (this.last[k] ?? -9) < (GAP[k] || .03)) return; this.last[k] = t;
    if (k === 'hitFoe' && Math.random() < .5) k = 'hitFoe2'; const loose = GAP[k] || k === 'hitFoe2' ? .12 : 0;
    this.hit(k, t, VOL[k] * (o.vol || 1) * (1 - Math.random() * loose), (o.rate || 1) * (1 + (Math.random() - .5) * loose), WET.has(k) ? [this.fx, this.fxSend] : [this.fx], o.pan || 0);
  }
  // Call often. scene: { world, battle, boss }
  tick({ world = 0, battle = false, boss = false }) {
    const c = this.ctx, S = SONGS[world] || SONGS[0], key = world + (battle ? 'b' : 'm'); if (key !== this.song) { this.song = key; this.step = 0; this.at = c.currentTime + .25; }
    if (this.at < c.currentTime - .3) this.at = c.currentTime + .05;
    const beat = 30 / (S.bpm * (battle ? 1 : .8)); while (this.at < c.currentTime + .3) { this.bar(S, this.step++, this.at, beat, battle, boss); this.at += beat; }
  }
  bar(S, n, t, d, battle, boss) {
    const form = ['A', 'A', 'B', 'A', 'B', 'A'], part = (n >> 6) % 6, P = S[form[part]], i = n & 63, e = i & 7, ch = P.ch[i >> 3], m = [this.mus], swing = e & 1 ? d * .1 : 0; t += swing;
    const lead = battle ? S.lead[part === 1 || part === 4 ? 1 : 0] : S.lead[part & 1 ? 1 : 0] === 'horn' ? 'flute' : S.lead[part & 1], mel = P.mel[i];
    if (mel) { const v = LV[lead] * (e ? .88 : 1); this.hit(lead, t, v, semi(mel[0] + (lead === 'horn' ? -12 : 0)), m, PAN[lead], Math.max(.16, mel[1] * d * .95)); if (part > 2 && battle) this.hit(S.soft, t, .07, semi(mel[0] - 12), m, -.4); }
    if (e === 0) for (const q of ch) this.hit('pad', t, battle ? .03 : .05, semi((q % 12) - 12), m, 0, d * 7);
    const low1 = (ch[0] % 12) - (ch[0] % 12 > 6 ? 36 : 24), fifth = low1 + 7 - (low1 > -22 ? 12 : 0);
    if (e === 0) this.hit('bass', t, .24, semi(low1), m, 0, d * 2.6); if (e === 4) this.hit('bass', t, .19, semi(fifth), m, 0, d * 1.6); if (battle && e === 3 && (i >> 3) & 1) this.hit('bass', t, .18, semi(low1), m, 0, d * .8);
    const arp = battle ? [-1, 0, 2, 1, -1, 2, 1, 2][e] : [0, -1, 1, -1, 2, -1, 1, -1][e]; if (arp >= 0) this.hit(S.soft, t, LV[S.soft] * (battle ? .42 : .6), semi((ch[arp] % 12) - (battle ? 0 : 12)), m, PAN[S.soft]);
    if (!battle) return;
    if (e === 0 || e === 4 || (boss && e === 3)) this.hit('kick', t, .34, 1, m); if (e === 2 || e === 6) this.hit('brush', t, .13, 1, m, -.1);
    this.hit('shaker', t, e & 1 ? .035 : .06, 1, m, PAN.shaker); if (boss && (e === 6 || e === 7 || e === 1)) this.hit('tom', t, .3, e === 7 ? 1.2 : .9, m, .25); if (i > 60) this.hit('tom', t, .22, 1.5 - (i - 60) * .15, m, -.25);
  }
}
globalThis.Sound = { SONGS, Player, names: Object.keys(FX), INST, FX, I, SR };
}
