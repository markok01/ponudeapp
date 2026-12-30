"use client";

/* eslint-disable react-hooks/refs -- izvorni kod: vrednosti se čitaju u petlji crtanja, bez novog rendera */

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { createPortal } from "react-dom";
import { playSound, wakeSound } from "@/lib/sounds";

/* ══ Eye tracker ═══════════════════════════════════════════
   A ball with two eyes that watches your cursor, wherever it is
   on the page.

   ── THE EYES ARE ON THE BALL, NOT IN FRONT OF IT ───────────
   The easy version slides two shapes toward the pointer, and it
   reads as stickers on a disc. Here each eye is a point on the
   sphere's surface: looking left turns the ball, so an eye
   travels along the curve, and the one heading for the rim
   moves less and narrows as it turns away from you while the
   other swings wide. That foreshortening is the whole trick —
   it is what makes a flat circle read as something round.

   One turn (yaw and pitch) is the state, sprung toward where
   the pointer is; both eyes are read off it, so they can never
   disagree. It relaxes back to facing you when the pointer
   leaves the window, and it blinks on its own now and then.

   Written straight to the DOM every frame, never through state:
   a pointer move is not a render. */

/* ── inlined from lab/spring ──────────────────────── */
/* ── one spring, for everything that settles ───────────────
   The maths was already on this bench twice, copied by hand:
   Humidity's wheel and Brightness's column both accumulate
   velocity toward a target, damp it, and snap when both the
   delta and the velocity fall under 0.02. Two copies is a
   coincidence; five would be a policy, so it comes out here
   before the elastic blocks are written against it.

   The two shipped copies are deliberately NOT refactored onto
   this. They work, they are tuned, and rewriting the innards
   of two live components to prove a point about duplication
   is how a good afternoon becomes a bad one. This is the one
   new code uses.

   Frames, not milliseconds. `dt` is expressed in sixtieths of
   a second and the damping is RAISED to it rather than
   multiplied by it, so a dropped frame decays the same amount
   of energy as the two frames it replaced. Multiplying is the
   version that makes a spring behave differently on a busy
   page, which is the hardest kind of bug to see.

   The loop parks itself the moment the value has settled.
   CLAUDE.md is not complimentary about the one permanent
   requestAnimationFrame already on this bench and there is no
   case for five more. */

/* Read once, the way the wheel and the pill nav do. A
   preference, not a live input. */
const stillness = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const R = 50; /* the ball's radius, in the 100-unit viewBox */

/* ── the eyes: a style, and where they rest ─────────────────
   Every style is two rounded rectangles, the same size as each
   other — the difference between styles is only their width,
   height and corner — so they all ride the same sphere and
   blink the same way. Any difference in SIZE between the two is
   depth, worked out from the turn, never drawn in.

   The face goes where you are: straight on, centred and level
   when you are on top of it, and it comes back to centre when
   the pointer leaves the window. */
type Eye = { w: number; h: number; r: number };

const STYLES: Record<string, Eye> = {
  Slant: { w: 9, h: 15, r: 4.5 },
  Dots: { w: 11, h: 11, r: 5.5 },
  Squares: { w: 12, h: 12, r: 3.5 },
};
/* half the gap between the eyes, as a fraction of the radius */
const GAP = 0.19;
/* how far a look to a corner tilts the pair, in degrees at the
   rim — a glance up and right leans them back, like the logo */
const TILT = 64;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/* ── it talks back when you poke it ─────────────────────────
   A press on the toy (never on the mark) opens a little chat
   bubble beside it, types one short line into it a letter at a
   time, holds it to be read, and folds it away. Never the same
   line twice running.

   The bubble is drawn on the page, not inside the ball's box: the
   menu clips whatever leaves it, and folded it is narrower than
   any line. It wears the face's own colour, so it reads as its
   voice, whatever the mood. */
const LINES = [
  "Hey, I see you.",
  "Boop.",
  "That tickles.",
  "Hi there!",
  "Stop poking me.",
  "I'm watching you.",
  "Again? Okay.",
  "You found me.",
];
/* ── and it has a temper ────────────────────────────────────
   Keep poking and it goes from calm to annoyed to angry, and
   then it cries. Leave it alone for a moment and it calms down;
   if it had been crying, it says it forgives you.

   A mood is read off two lids, drawn in the body's own colour
   over the top of each eye: how far they come down, and how they
   slope. Sloping in is a frown, sloping out is sorrow. */
export type Mood = "calm" | "annoyed" | "angry" | "crying";
type Voice = Mood | "forgiving";
export type MoodLines = Record<"annoyed" | "angry" | "crying" | "forgiving", string[]>;

const moodAt = (pokes: number): Mood =>
  pokes >= 10 ? "crying" : pokes >= 7 ? "angry" : pokes >= 4 ? "annoyed" : "calm";
/* drop: the share of the eye that is covered; slope: degrees */
const LIDS: Record<Mood, { drop: number; slope: number }> = {
  calm: { drop: -0.25, slope: 0 },
  annoyed: { drop: 0.45, slope: 0 },
  angry: { drop: 0.36, slope: 27 },
  crying: { drop: 0.2, slope: -27 },
};
const MOOD_LINES: MoodLines = {
  annoyed: ["Okay, enough.", "Could you not?"],
  angry: ["STOP IT!", "I mean it!"],
  crying: ["Why are you like this...", "I just wanted to help..."],
  forgiving: ["Fine, I forgive you."],
};
/* how hard a poke lands, by mood */
const FORCE: Record<Mood, number> = { calm: 1, annoyed: 1.25, angry: 1.6, crying: 0.85 };
/* after a hit the eyes squeeze shut, then open wide for a moment */
const WINCE_MS = 190;
const STARE_MS = 460;
const COOL_MS = 4500;
const KEY_MS = 38;
const HOLD_MS = 1500;

/* ── the body, in three shapes ──────────────────────────────
   The eyes are worked out on a sphere whatever the body is, so
   the turn reads the same on all three; the body is only the
   outline they are clipped to. The cube is a soft square, the
   pill lies on its side — both keep the eyes' resting spot
   inside them. */
const SHAPES: Record<string, string> = {
  Ball: "M50 0 A50 50 0 1 1 49.99 0 Z",
  /* a smaller circle, the same area as the hexagon, for the mark
     that changes between the two */
  Circle: "M50 7 A43 43 0 1 1 49.99 7 Z",
  Cube: "M30 6 H70 A24 24 0 0 1 94 30 V70 A24 24 0 0 1 70 94 H30 A24 24 0 0 1 6 70 V30 A24 24 0 0 1 30 6 Z",
  Pill: "M34 17 H66 A33 33 0 0 1 66 83 H34 A33 33 0 0 1 34 17 Z",
  /* six sides with softened corners: stood on a point, and lying
     on a flat side */
  Hexagon: "M59.53 8.50 L81.18 21.00 Q90.70 26.50 90.70 37.50 L90.70 62.50 Q90.70 73.50 81.18 79.00 L59.53 91.50 Q50.00 97.00 40.47 91.50 L18.82 79.00 Q9.30 73.50 9.30 62.50 L9.30 37.50 Q9.30 26.50 18.82 21.00 L40.47 8.50 Q50.00 3.00 59.53 8.50 Z",
  "Hex flat": "M91.50 59.53 L79.00 81.18 Q73.50 90.70 62.50 90.70 L37.50 90.70 Q26.50 90.70 21.00 81.18 L8.50 59.53 Q3.00 50.00 8.50 40.47 L21.00 18.82 Q26.50 9.30 37.50 9.30 L62.50 9.30 Q73.50 9.30 79.00 18.82 L91.50 40.47 Q97.00 50.00 91.50 59.53 Z",
};

/* ── morphing between shapes ────────────────────────────────
   The shapes are written as different kinds of path — arcs for
   the ball and the pill, lines and curves for the hexagon — so
   they cannot be tweened as they are. Each is read instead as
   its distance from the centre at a set of evenly spaced angles
   (they are all star-shaped about the centre, so a ray from the
   middle crosses each edge once), and a morph is those distances
   eased from one set to the other and drawn back out as a path.
   Measured once per shape, off the browser's own hit-testing,
   and kept. */
const RAYS = 120;
const radii = new Map<string, number[]>();

function measure(shape: string): number[] {
  const hit = radii.get(shape);
  if (hit) return hit;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", SHAPES[shape] ?? SHAPES.Ball);
  svg.appendChild(path);
  document.body.appendChild(svg);
  const pt = svg.createSVGPoint();
  const out: number[] = [];
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2 - Math.PI / 2;
    let lo = 0, hi = 60;
    for (let k = 0; k < 16; k++) {
      const mid = (lo + hi) / 2;
      pt.x = 50 + Math.cos(a) * mid;
      pt.y = 50 + Math.sin(a) * mid;
      if (path.isPointInFill(pt)) lo = mid; else hi = mid;
    }
    out.push(lo);
  }
  svg.remove();
  radii.set(shape, out);
  return out;
}

function outline(r: number[]): string {
  let d = "";
  r.forEach((v, i) => {
    const a = (i / r.length) * Math.PI * 2 - Math.PI / 2;
    d += `${i ? "L" : "M"}${(50 + Math.cos(a) * v).toFixed(2)} ${(50 + Math.sin(a) * v).toFixed(2)}`;
  });
  return d + "Z";
}

export function EyeTracker({
  /* how far the ball turns toward the pointer, 0..100 */
  follow = 60,
  /* how much the turn overshoots and settles, 0..100 */
  bounce = 30,
  size = 100,
  shape = "Cube",
  eyes: look = "Slant",
  /* the eyes' size against the body; a small mark wants them
     bigger than a big one does to read at all */
  eyeScale = 1,
  /* the eyes' width on its own, for a thinner or fuller stroke */
  eyeWidth = 1,
  /* how round the eyes' corners are, 1 fully round; below 1 they
     start to square off */
  eyeRound = 1,
  /* the eyes' height on its own */
  eyeHeight = 1,
  /* a mark rather than a toy: it ignores the pointer, looks
     straight ahead, glances somewhere every five seconds and
     blinks every two */
  idle = false,
  /* the box it watches inside, as a selector; left unset it is the
     card, stage or board it sits in */
  within,
  /* what it says when poked, and its name for a screen reader:
     passed in so the app can translate them */
  lines = LINES,
  moodLines = MOOD_LINES,
  label = "A ball with two eyes that follows the cursor",
}: {
  follow?: number;
  bounce?: number;
  size?: number;
  shape?: string;
  eyes?: string;
  eyeScale?: number;
  eyeWidth?: number;
  eyeRound?: number;
  eyeHeight?: number;
  idle?: boolean;
  within?: string;
  lines?: string[];
  moodLines?: MoodLines;
  label?: string;
} = {}) {
  const still = stillness();
  const box = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  /* the whole line at once, for a screen reader */
  const [spoken, setSpoken] = useState("");
  const [talking, setTalking] = useState(false);
  const [voice, setVoice] = useState<Voice>("calm");
  /* where the bubble hangs: beside the ball, level with its middle */
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const turn = useRef(0);
  const lastLine = useRef("");
  const speaking = useRef(false);
  const [mood, setMood] = useState<Mood>("calm");
  const [jolt, setJolt] = useState(0);
  const moodNow = useRef<Mood>("calm");
  const pokes = useRef(0);
  const cooling = useRef(0);
  useEffect(() => () => { turn.current++; window.clearTimeout(cooling.current); }, []);
  /* one line, typed out, held and folded away */
  const say = async (pool: string[], tone: Voice) => {
    const mine = ++turn.current;
    const fresh = pool.map((_, i) => i).filter((i) => pool.length < 2 || pool[i] !== lastLine.current);
    const line = pool[fresh[Math.floor(Math.random() * fresh.length)]];
    lastLine.current = line;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const at = box.current?.getBoundingClientRect();
    if (at) setSpot({ left: at.right + 13, top: at.top + at.height / 2 });
    setVoice(tone);
    setTyped("");
    setSpoken(line);
    setTalking(true);
    speaking.current = true;
    for (let k = 1; k <= line.length; k++) {
      await wait(KEY_MS + Math.random() * 30);
      if (mine !== turn.current) return;
      setTyped(line.slice(0, k));
    }
    await wait(HOLD_MS);
    if (mine !== turn.current) return;
    speaking.current = false;
    setTalking(false);
  };
  /* ── a poke is a hit ──────────────────────────────────────
     It is knocked away from the finger, flattened along the blow,
     and swings back past its place before it settles. A few short
     strokes fly off the spot that was hit. */
  const ball = useRef<SVGSVGElement>(null);
  const burst = useRef<SVGPathElement>(null);
  const hitAt = useRef(-1e4);
  const shove = useRef<{ x: number; y: number } | null>(null);
  const hit = (event: MouseEvent, force: number) => {
    const el = ball.current;
    const at = box.current?.getBoundingClientRect();
    if (still || !el || !at) return;
    let dx = at.left + at.width / 2 - event.clientX;
    let dy = at.top + at.height / 2 - event.clientY;
    /* dead centre has no side, so it picks one */
    if (Math.hypot(dx, dy) < 2) {
      const a = Math.random() * Math.PI * 2;
      dx = Math.cos(a);
      dy = Math.sin(a);
    }
    const d = Math.hypot(dx, dy);
    const x = dx / d;
    const y = dy / d;
    const angle = (Math.atan2(y, x) * 180) / Math.PI;
    const far = at.width * 0.15 * force;
    const lean = (x || 1) * 11 * force;
    const pose = (go: number, turned: number, along: number, across: number) =>
      `translate(${(x * far * go).toFixed(2)}px, ${(y * far * go).toFixed(2)}px) rotate(${(lean * turned).toFixed(2)}deg) ` +
      `rotate(${angle.toFixed(2)}deg) scale(${along}, ${across}) rotate(${(-angle).toFixed(2)}deg)`;
    el.animate(
      [
        { transform: pose(0, 0, 1, 1), easing: "ease-out" },
        { transform: pose(1, 1, 0.74, 1.14), offset: 0.14, easing: "ease-in-out" },
        { transform: pose(-0.5, -0.7, 1.1, 0.93), offset: 0.4, easing: "ease-in-out" },
        { transform: pose(0.22, 0.35, 0.97, 1.03), offset: 0.64, easing: "ease-in-out" },
        { transform: pose(-0.08, -0.12, 1.01, 0.99), offset: 0.83, easing: "ease-in-out" },
        { transform: pose(0, 0, 1, 1) },
      ],
      { duration: 520 },
    );
    hitAt.current = performance.now();
    shove.current = { x: x * 0.09 * force, y: y * 0.09 * force };

    const marks = burst.current;
    if (!marks) return;
    const back = Math.atan2(-y, -x);
    let path = "";
    for (const spread of [-0.75, -0.25, 0.25, 0.75]) {
      const c = Math.cos(back + spread);
      const s = Math.sin(back + spread);
      const end = 64 + 7 * force;
      path += `M${(50 + c * 56).toFixed(1)} ${(50 + s * 56).toFixed(1)}L${(50 + c * end).toFixed(1)} ${(50 + s * end).toFixed(1)}`;
    }
    marks.setAttribute("d", path);
    marks.animate(
      [
        { opacity: 1, transform: "scale(0.82)" },
        { opacity: 1, transform: "scale(1.02)", offset: 0.45 },
        { opacity: 0, transform: "scale(1.12)" },
      ],
      { duration: 300, easing: "ease-out" },
    );
  };
  const poke = (event: MouseEvent) => {
    if (idle) return;
    const next = moodAt(++pokes.current);
    const changed = next !== moodNow.current;
    moodNow.current = next;
    setMood(next);
    setJolt((n) => n + 1);
    hit(event, FORCE[next]);
    wakeSound(next);
    playSound(next);

    window.clearTimeout(cooling.current);
    cooling.current = window.setTimeout(() => {
      const cried = moodNow.current === "crying";
      pokes.current = 0;
      moodNow.current = "calm";
      setMood("calm");
      if (cried) void say(moodLines.forgiving, "forgiving");
    }, COOL_MS);

    /* fast pokes must not cut a mood's line off before it can be
       read; only a calm one, or a change of mood, starts over */
    if (next === "calm") void say(lines, "calm");
    else if (changed || !speaking.current) void say(moodLines[next], next);
  };
  const eyes = useRef<(SVGGElement | null)[]>([]);
  const knobs = useRef({ follow, bounce, eyeScale });
  knobs.current = { follow, bounce, eyeScale };
  const base = STYLES[look] ?? STYLES.Slant;
  const eye = {
    w: base.w * eyeScale * eyeWidth,
    h: base.h * eyeScale * eyeHeight,
    r: base.r * eyeScale * eyeWidth * eyeRound,
  };
  const eyeNow = useRef(eye);
  eyeNow.current = eye;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    /* where the face is on the ball (fractions of the radius),
       its speed, and where it is heading — one spring on a point,
       read as a turn when the eyes are drawn */
    const t = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    let raf = 0;
    let prev = 0;
    let blink = 0;
    let nextBlink = performance.now() + 2200;
    const lids = { ...LIDS.calm };

    const draw = (now: number) => {
      /* a blink is 160ms down and up, as a squash on each eye */
      let lid = 1;
      if (now > nextBlink) {
        blink = now;
        nextBlink = now + (idle ? 2000 : 2600 + Math.random() * 3200);
      }
      const since = now - blink;
      if (since < 160) lid = 1 - 0.9 * Math.sin((since / 160) * Math.PI);
      const struck = now - hitAt.current;
      if (struck < WINCE_MS) lid = 0.14;
      else if (struck < STARE_MS) lid = 1.16;

      /* the turn that brings the front of the ball to the face's
         spot: yaw about the vertical, pitch about the horizontal */
      const as = (v: number) => Math.asin(clamp(v, -0.92, 0.92));
      const yaw = as(t.x);
      const pitch = -as(t.y);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      /* the pair leans with a diagonal look and stands level on
         the axes: up-right and down-left lean one way, the other
         two the other, nothing straight on */
      const tilt = TILT * t.x * t.y;
      /* bigger eyes stand a little further apart */
      const g0 = GAP * Math.max(1, knobs.current.eyeScale * 0.8);

      [-g0, g0].forEach((x0, i) => {
        const g = eyes.current[i];
        if (!g) return;
        /* the eye as a point on the unit sphere, either side of
           the front, turned with the ball */
        const z0 = Math.sqrt(1 - x0 * x0);
        const x1 = x0 * cy + z0 * sy;
        const z1 = -x0 * sy + z0 * cy;
        const y2 = -z1 * sp;
        const z2 = z1 * cp;
        /* depth: the eye nearer the rim is further from you, so it
           is smaller all over and narrower still across the turn */
        const near = clamp(z2, 0, 1);
        const k = 0.45 + 0.55 * near;
        const sx = k * (0.7 + 0.3 * near);
        /* ── the size is written as a size, never as a scale ──
           A scale stretches the corner with the shape: an eye
           narrowed for depth or squashed by a blink had elliptical
           corners, rounder on one side than the other. Writing the
           width and height directly keeps every corner the same
           radius, clamped so it never exceeds half a side. */
        const e0 = eyeNow.current;
        const w = e0.w * sx;
        const h = Math.max(0.6, e0.h * k * lid);
        const rect = g.firstElementChild as SVGRectElement | null;
        if (rect) {
          rect.setAttribute("x", (-w / 2).toFixed(2));
          rect.setAttribute("y", (-h / 2).toFixed(2));
          rect.setAttribute("width", w.toFixed(2));
          rect.setAttribute("height", h.toFixed(2));
          rect.setAttribute("rx", Math.min(e0.r, w / 2, h / 2).toFixed(2));
        }
        /* the lid hangs from above the eye down to its edge */
        const lidEl = rect?.nextElementSibling;
        if (lidEl) {
          const edge = -h / 2 + lids.drop * h;
          lidEl.setAttribute("x", (-w).toFixed(2));
          lidEl.setAttribute("y", (edge - 14).toFixed(2));
          lidEl.setAttribute("width", (w * 2).toFixed(2));
          lidEl.setAttribute(
            "transform",
            `rotate(${(lids.slope * (i ? -1 : 1)).toFixed(1)} 0 ${edge.toFixed(2)})`,
          );
        }
        g.setAttribute(
          "transform",
          `translate(${(50 + x1 * R).toFixed(2)} ${(50 + y2 * R).toFixed(2)}) rotate(${tilt.toFixed(2)})`,
        );
        g.style.opacity = z2 < 0.05 ? "0" : "1";
      });
    };

    /* ── it only runs while it can be seen ───────────────────
       Off screen or in a background tab the loop stops; it starts
       again the moment the ball comes back into view */
    let seen = true;
    const tick = (now: number) => {
      if (!seen || document.hidden) { raf = 0; prev = 0; return; }
      const dt = prev ? Math.min(2.5, (now - prev) / 16.67) : 1;
      prev = now;
      const goal = LIDS[moodNow.current];
      const ease = still ? 1 : 1 - Math.pow(0.8, dt);
      lids.drop += (goal.drop - lids.drop) * ease;
      lids.slope += (goal.slope - lids.slope) * ease;
      /* in tears it looks at the floor, not at you */
      const sad = moodNow.current === "crying";
      const gx = sad ? 0 : t.tx;
      const gy = sad ? 0.12 : t.ty;
      if (shove.current) {
        /* the blow turns the ball too, and the spring brings it back */
        t.vx += shove.current.x;
        t.vy += shove.current.y;
        shove.current = null;
      }
      if (still) {
        t.x = gx;
        t.y = gy;
      } else {
        /* one spring for both axes; Bounce loosens the damping */
        const k = 0.06;
        const d = 0.34 - (clamp(knobs.current.bounce, 0, 100) / 100) * 0.22;
        t.vx += ((gx - t.x) * k - t.vx * d) * dt;
        t.vy += ((gy - t.y) * k - t.vy * d) * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
      }
      draw(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const resume = () => { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; resume(); });
    io.observe(el);
    document.addEventListener("visibilitychange", resume);
    const unwatch = () => { io.disconnect(); document.removeEventListener("visibilitychange", resume); };

    /* ── the face goes where you are ──────────────────────────
       A spot out along the pointer's direction, further the
       further away you are — so on top of it the face is dead
       centre, and off in a corner it is out by that corner's
       rim, turned, one eye smaller and the pair leaning. */
    /* ── only while you are in its card ─────────────────────
       It watches the pointer while the pointer is inside the
       card, stage or board it sits in, and faces front again the
       moment you leave — a wall of these all turning after a
       cursor crossing the page read as noise. The reach is
       measured against that card, so the eyes arrive at the rim
       as you arrive at its edge. */
    const frame = el.closest<HTMLElement>(within ?? ".bench-card, .dtl-block, .board, .sf-thumb") ?? el;
    const aim = (e: PointerEvent) => {
      const f = frame.getBoundingClientRect();
      if (e.clientX < f.left || e.clientX > f.right || e.clientY < f.top || e.clientY > f.bottom) {
        t.tx = 0;
        t.ty = 0;
        return;
      }
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.max(60, Math.min(f.width, f.height) * 0.28);
      const far = Math.min(0.85, Math.tanh(d / reach) * (clamp(knobs.current.follow, 0, 100) / 100) * 1.5);
      t.tx = (dx / d) * far;
      t.ty = (dy / d) * far;
    };
    const rest = () => { t.tx = 0; t.ty = 0; };

    /* ── idle: straight ahead, and now and then a glance ──────
       Every 5 seconds it looks off in a random direction,
       holds it for a moment, and comes back to centre. */
    if (idle) {
      let glance = 0;
      const look = () => {
        const a = Math.random() * Math.PI * 2;
        const far = 0.45 + Math.random() * 0.25;
        t.tx = Math.cos(a) * far;
        t.ty = Math.sin(a) * far;
        glance = window.setTimeout(() => {
          rest();
          glance = window.setTimeout(look, 5000 - 900);
        }, 900);
      };
      glance = window.setTimeout(look, 5000);
      return () => {
        cancelAnimationFrame(raf);
        unwatch();
        window.clearTimeout(glance);
      };
    }

    window.addEventListener("pointermove", aim, { passive: true });
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      window.removeEventListener("pointermove", aim);
      document.documentElement.removeEventListener("pointerleave", rest);
    };
  }, [still, idle, within]);

  const s = clamp(size, 16, 180);
  const body = SHAPES[shape] ?? SHAPES.Ball;
  const clip = `eyt-clip-${useId().replace(/:/g, "")}`;

  /* ── a change of shape is a morph, not a swap ─────────────
     The first shape is drawn from its own path; every change
     after that eases the outline across in about half a second,
     with a little overshoot so it lands. Both the body and the
     clip the eyes sit in are written each frame. */
  const bodyEl = useRef<SVGPathElement>(null);
  const clipEl = useRef<SVGPathElement>(null);
  const shown = useRef<number[] | null>(null);
  const from = useRef(shape);
  useLayoutEffect(() => {
    if (from.current === shape) return;
    const start = shown.current ?? measure(from.current);
    const end = measure(shape);
    from.current = shape;
    if (still) {
      shown.current = end;
      const d = outline(end);
      bodyEl.current?.setAttribute("d", d);
      clipEl.current?.setAttribute("d", d);
      return;
    }
    const t0 = performance.now();
    const ms = 520;
    let raf = 0;
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / ms);
      /* ease out with a touch of overshoot */
      const c = 1.3;
      const e = 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
      const r = start.map((a, i) => a + (end[i] - a) * e);
      shown.current = r;
      const d = outline(r);
      bodyEl.current?.setAttribute("d", d);
      clipEl.current?.setAttribute("d", d);
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shape, still]);
  return (
    <div
      className="eyt"
      ref={box}
      data-mood={mood}
      style={{ "--eyt-size": `${s}px` } as CSSProperties}
      role="img"
      aria-label={label}
    >
      <svg
        ref={ball}
        className="eyt-ball"
        viewBox="0 0 100 100"
        data-poke={idle ? undefined : true}
        data-jolt={jolt ? jolt % 2 : undefined}
        onClick={poke}
      >
        <defs>
          <clipPath id={clip}>
            <path ref={clipEl} d={shown.current ? outline(shown.current) : body} />
          </clipPath>
        </defs>
        <path ref={bodyEl} className="eyt-body" d={shown.current ? outline(shown.current) : body} />
        <g clipPath={`url(#${clip})`}>
        {[0, 1].map((i) => (
          <g key={i} ref={(n) => { eyes.current[i] = n; }}>
            <rect
              className="eyt-eye"
              x={-eye.w / 2}
              y={-eye.h / 2}
              width={eye.w}
              height={eye.h}
              rx={eye.r}
            />
            <rect className="eyt-lid" height={14} />
          </g>
        ))}
        </g>
        <path ref={burst} className="eyt-burst" />
        {/* outside the clip, so they can roll off the face */}
        {mood === "crying"
          ? [34, 66].map((x, i) => (
              <g key={x} transform={`translate(${x} 60)`}>
                {[0, 1].map((n) => (
                  <path
                    key={n}
                    className="eyt-tear"
                    style={{ animationDelay: `${n * 0.55 + i * 0.25}s` }}
                    d="M0 -8 C3 -3 5 0 5 3 A5 5 0 0 1 -5 3 C-5 0 -3 -3 0 -8 Z"
                  />
                ))}
              </g>
            ))
          : null}
      </svg>
      {spot
        ? createPortal(
            <span className="eyt-say" data-on={talking || undefined} data-voice={voice} style={spot}>
              <span className="sr-only" aria-live="polite">
                {talking ? spoken : ""}
              </span>
              <span aria-hidden>
                {[...typed].map((letter, i) => (
                  <span key={i} className="eyt-letter">
                    {letter}
                  </span>
                ))}
              </span>
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}
