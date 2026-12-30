/**
 * Zvukovi logoa i kreveta, izračunati po uzoru na ono što ih stvarno pravi:
 * telo koje odzvanja posle udarca, dušek i pod. Bez glasova i bez odjeka.
 * Ovde je samo račun; puštanje je u sounds.ts.
 */
export type SoundName = "calm" | "annoyed" | "angry" | "crying" | "in" | "out";

/** Vrednost koja se menja kroz vreme: parovi [sekunda, vrednost]. */
type Track = [number, number][];
type Mode = { hz: number; decay: number; gain: number };

const noise = () => Math.random() * 2 - 1;
const vary = (part: number) => 1 + noise() * part;

function at(track: Track, t: number) {
  if (t <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [t1, v1] = track[i];
    if (t <= t1) {
      const [t0, v0] = track[i - 1];
      const u = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * u * u * (3 - 2 * u);
    }
  }
  return track[track.length - 1][1];
}

class Mix {
  readonly data: Float32Array<ArrayBuffer>;
  constructor(readonly rate: number, seconds: number) {
    this.data = new Float32Array(Math.ceil(rate * seconds));
  }
  add(when: number, part: Float32Array, gain: number) {
    const start = Math.round(when * this.rate);
    const n = Math.min(part.length, this.data.length - start);
    for (let i = 0; i < n; i++) this.data[start + i] += part[i] * gain;
  }
}

/** Svodi najglasniji trenutak na 1, da se delovi mešaju po istoj meri. */
function level(part: Float32Array) {
  let peak = 1e-6;
  for (const v of part) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < part.length; i++) part[i] /= peak;
  return part;
}

/** Predmet koji odzvanja: svaka njegova visina utihne svojim tempom. */
function ring(rate: number, push: Float32Array, modes: Mode[], seconds: number) {
  const out = new Float32Array(Math.ceil(rate * seconds));
  for (const { hz, decay, gain } of modes) {
    const r = Math.exp(-1 / (decay * rate));
    const w = (2 * Math.PI * hz) / rate;
    const a = 2 * r * Math.cos(w);
    const b = r * r;
    const k = Math.sin(w) * gain;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const y = (i < push.length ? push[i] * k : 0) + a * y1 - b * y2;
      y2 = y1;
      y1 = y;
      out[i] += y;
    }
  }
  return level(out);
}

/** Dodir dve stvari: što je duži, to je mekši. */
function contact(rate: number, ms: number, rough: number) {
  const out = new Float32Array(Math.ceil((rate * ms) / 1000));
  for (let i = 0; i < out.length; i++) {
    const s = Math.sin((Math.PI * i) / out.length);
    out[i] = s * s * (1 - rough + rough * noise());
  }
  return out;
}

/** Vazduh ili tkanina: šum u zadatom opsegu, sa sitnim naborima kad je `grain` veći. */
function air(rate: number, seconds: number, low: Track, high: Track, loud: Track, grain = 0) {
  const out = new Float32Array(Math.ceil(rate * seconds));
  let l1 = 0, l2 = 0, h1 = 0, h2 = 0, fold = 0.5, goal = 0.5, a = 0, b = 0, v = 0;
  for (let i = 0; i < out.length; i++) {
    if (i % 32 === 0) {
      const t = i / rate;
      a = 1 - Math.exp((-2 * Math.PI * at(high, t)) / rate);
      b = 1 - Math.exp((-2 * Math.PI * at(low, t)) / rate);
      v = at(loud, t);
      if (Math.random() < 0.09) goal = Math.random() ** 2 * 1.8;
    }
    fold += (goal - fold) * 0.006;
    l1 += (noise() - l1) * a;
    l2 += (l1 - l2) * a;
    h1 += (l2 - h1) * b;
    h2 += (l2 - h1 - h2) * b;
    out[i] = (l2 - h1 - h2) * v * (1 - grain + grain * fold);
  }
  return level(out);
}

/** Kratak dodir površina; bez njega se udarac na telefonu jedva čuje. */
function tap(rate: number, body: Float32Array, bright: number, gain: number) {
  const top = air(rate, 0.045, [[0, 380]], [[0, bright], [0.03, bright * 0.4]], [[0, 0.6], [0.002, 1], [0.012, 0.3], [0.045, 0]]);
  for (let i = 0; i < top.length; i++) body[i] += top[i] * gain;
  return level(body);
}

/** Udarac prsta u malo, puno telo. */
function thump(rate: number, hard: number) {
  const p = vary(0.05);
  const body = ring(
    rate,
    contact(rate, 7 - hard * 4, 0.25 + hard * 0.4),
    [
      { hz: 92 * p, decay: 0.026, gain: 1 },
      { hz: 168 * p, decay: 0.021, gain: 0.8 },
      { hz: 287 * p, decay: 0.015, gain: 0.5 },
      { hz: 455 * p, decay: 0.015, gain: 0.35 + hard * 0.2 },
      { hz: 830 * p, decay: 0.009, gain: 0.2 + hard * 0.35 },
      { hz: 1720 * p, decay: 0.005, gain: 0.08 + hard * 0.4 },
    ],
    0.3,
  );
  return tap(rate, body, 1100 + hard * 1400, 0.22 + hard * 0.2);
}

/** Pljesak dlana: dva sasvim bliska dodira i kratak rep. */
function slap(rate: number) {
  const gap = 0.007 * vary(0.2);
  return air(
    rate,
    0.12,
    [[0, 700]],
    [[0, 5200], [0.05, 2200]],
    [[0, 1], [0.003, 0.25], [gap, 0.9], [gap + 0.006, 0.4], [0.035, 0.1], [0.1, 0]],
  );
}

/** Telo upada u dušek: duboko i meko, uz izduvan vazduh. */
function mattress(rate: number) {
  return ring(
    rate,
    contact(rate, 24, 0.35),
    [
      { hz: 74, decay: 0.036, gain: 1 },
      { hz: 118, decay: 0.03, gain: 0.7 },
      { hz: 176, decay: 0.022, gain: 0.35 },
      { hz: 240, decay: 0.018, gain: 0.2 },
    ],
    0.45,
  );
}

/** Mali doskok na drveni pod. */
function floor(rate: number) {
  const p = vary(0.04);
  const body = ring(
    rate,
    contact(rate, 4, 0.4),
    [
      { hz: 118 * p, decay: 0.026, gain: 1 },
      { hz: 206 * p, decay: 0.02, gain: 0.8 },
      { hz: 347 * p, decay: 0.014, gain: 0.55 },
      { hz: 588 * p, decay: 0.018, gain: 0.4 },
      { hz: 1140 * p, decay: 0.01, gain: 0.3 },
      { hz: 2350 * p, decay: 0.005, gain: 0.15 },
    ],
    0.3,
  );
  return tap(rate, body, 1500, 0.24);
}

/** Samo udarac: od tapkanja prstom do blagog šamara. */
function poke(rate: number, mood: "calm" | "annoyed" | "angry" | "crying") {
  const mix = new Mix(rate, 0.35);
  if (mood === "calm") {
    mix.add(0, thump(rate, 0.1), 0.85);
  } else if (mood === "annoyed") {
    mix.add(0, thump(rate, 0.35), 0.95);
    mix.add(0, slap(rate), 0.06);
  } else if (mood === "angry") {
    mix.add(0, slap(rate), 0.22);
    mix.add(0.002, thump(rate, 0.6), 1.1);
  } else {
    /* Kad plače, udarac je mekši. */
    mix.add(0, thump(rate, 0), 0.7);
  }
  return mix.data;
}

/** Vremena prate skok u theme-toggle.css: odraz na 18–20 %, doskok na 60–64 % od 0,95 s. */
function bed(rate: number, jump: "in" | "out") {
  const mix = new Mix(rate, 1.15);
  /** Mek pritisak nogu pri odrazu. */
  const push = (when: number) =>
    mix.add(when, air(rate, 0.09, [[0, 160]], [[0, 900], [0.09, 500]], [[0, 0], [0.025, 1], [0.09, 0]]), 0.16);
  if (jump === "in") {
    push(0.15);
    mix.add(0.17, floor(rate), 0.22);
    /* Mek doskok na dušek i jedan manji odskok. */
    mix.add(0.57, mattress(rate), 0.85);
    mix.add(0.572, air(rate, 0.13, [[0, 180]], [[0, 1700], [0.13, 600]], [[0, 0], [0.008, 1], [0.05, 0.3], [0.13, 0]]), 0.2);
    mix.add(0.83, mattress(rate), 0.28);
    return mix.data;
  }
  push(0.15);
  mix.add(0.17, mattress(rate), 0.32);
  /* Doskok na pod i jedan manji odskok. */
  mix.add(0.61, floor(rate), 0.7);
  mix.add(0.86, floor(rate), 0.22);
  return mix.data;
}

/** Zvuk za puštanje: jedan kanal, vrhovi blago zaobljeni da nikad ne krči. */
export function modelSound(name: SoundName, rate: number) {
  const data = name === "in" || name === "out" ? bed(rate, name) : poke(rate, name);
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i]);
  return data;
}
