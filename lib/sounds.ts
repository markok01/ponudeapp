import { modelSound, type SoundName } from "@/lib/sound-model";

/** Pušta zvukove iz sound-model.ts; nema fajlova za preuzimanje. Kreću samo posle klika. */
let ctx: AudioContext | undefined;
let bus: AudioNode | undefined;
let resting: ReturnType<typeof setTimeout> | undefined;
/** Krevet je duži zvuk, pa se računa jednom. */
const kept = new Map<SoundName, AudioBuffer>();

function connect(context: AudioContext) {
  const volume = context.createGain();
  volume.gain.value = 0.36;
  /* Više brzih udaraca zajedno ne sme da krči. */
  const limit = context.createWaveShaper();
  limit.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.6) * 0.9);
  volume.connect(limit).connect(context.destination);
  return volume;
}

function bufferFor(context: AudioContext, name: SoundName) {
  const ready = kept.get(name);
  if (ready) return ready;
  const data = modelSound(name, context.sampleRate);
  const buffer = context.createBuffer(1, data.length, context.sampleRate);
  buffer.copyToChannel(data, 0);
  if (name === "in" || name === "out") kept.set(name, buffer);
  return buffer;
}

/** Mora iz samog klika, jer pregledač (naročito iPhone) inače ne pušta zvuk. */
export function wakeSound(next: SoundName) {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      bus = connect(ctx);
    }
    ctx.resume().catch(() => undefined);
    if (next === "in" || next === "out") bufferFor(ctx, next);
    /* Kad nema zvuka, uređaj za zvuk se odmara. */
    clearTimeout(resting);
    resting = setTimeout(() => void ctx?.suspend().catch(() => undefined), 5000);
  } catch {
    /* Bez zvuka sve ostalo radi isto. */
  }
}

export function playSound(name: SoundName) {
  if (!ctx || !bus) return;
  try {
    const source = ctx.createBufferSource();
    source.buffer = bufferFor(ctx, name);
    source.connect(bus);
    source.start();
  } catch {
    /* Bez zvuka sve ostalo radi isto. */
  }
}
