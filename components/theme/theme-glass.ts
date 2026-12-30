import { drawDom } from "@/components/liquid-glass/dom-snapshot";
import { surfaceColorOf } from "@/components/liquid-glass/engine";
import { paintTheme, type Theme } from "@/components/theme/theme-wave";

/**
 * Promena teme kroz staklo: iz prekidača se širi staklena ivica koja savija obe strane, staru
 * ispred sebe i novu iza sebe. Savijanje, razlaganje boja i sjajne linije su iz komponente
 * LiquidDrag (reactbits.dev), samo što ivica ovde ide u krug umesto s desna na levo.
 *
 * Pregledač drži sliku stare strane preko nove i otkriva je do ivice; platno crta samo pojas
 * oko ivice, jer sliku koju drži pregledač nije moguće saviti.
 */

const DURATION = 1250;
/** Najviše tačaka po slici strane; pojas je u pokretu, pa veća oštrina ne bi donela ništa. */
const MOST_PIXELS = 3_600_000;
/** Dokle pojas seže od ivice, u delovima `unit`. */
const BAND = 0.34;

const VERTEX = `#version 300 es
void main() {
  gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uOld, uNew;
uniform vec2 uView, uFrom;
uniform float uScale, uUnit, uRadius, uProgress, uSpeed, uAim, uAmount;
out vec4 fragColor;

float bell(float x) { return exp(-x * x); }

vec3 page(sampler2D tex, vec2 p, vec2 split) {
  return vec3(
    texture(tex, (p - split) / uView).r,
    texture(tex, p / uView).g,
    texture(tex, (p + split) / uView).b
  );
}

void main() {
  vec2 at = vec2(gl_FragCoord.x / uScale, uView.y - gl_FragCoord.y / uScale);
  vec2 away = at - uFrom;
  float dist = max(length(away), 0.001);
  vec2 dir = away / dist;
  float turn = atan(away.y, away.x);

  // Četvrtina kruga je ovde što je u LiquidDrag visina slike; množioci su celi da krug nema šav.
  float y = atan(sin(turn - uAim), cos(turn - uAim)) * 0.6366;
  float bow = bell(y * 3.45);
  float curl = cos(turn * 4.0 - 0.45) * 0.017;
  float ahead = uAmount * (0.185 * tanh(uSpeed * 0.62) * bow - curl - 0.035 * uSpeed);
  float d = (uRadius - dist) / uUnit + ahead;
  float x = d / (1.0 + 0.08 * sin(turn * 3.0 - uProgress * 4.0) - 0.16 * bow);
  float far = abs(x);
  if (far > ${BAND}) discard;

  float lens = bell(x * (14.0 + 2.0 * bow));
  float band = bell(x * 6.2);
  // Do kraja pojasa savijanje potpuno nestane, da se slika uklopi u pravu stranu.
  float hold = uAmount * (1.0 - smoothstep(0.18, ${BAND - 0.03}, far));
  vec2 bend = vec2(
    x * 1.22 * lens - 0.004 * sin(x * 48.0) * band + 0.012 * uSpeed * band,
    y * 0.023 * lens + 0.013 * sin(turn * 5.0 + x * 21.0) * band
  ) * hold * uUnit;
  vec2 p = at - dir * bend.x + vec2(-dir.y, dir.x) * bend.y;
  // Tekst na strani je sitniji od naslova u LiquidDrag, pa se i boje razilaze manje.
  vec2 split = dir * (0.0026 * lens + 0.0007 * band) * hold * uUnit;

  float inside = smoothstep(-0.007, 0.007, d);
  vec3 color = vec3(0.0);
  if (inside < 1.0) color = page(uOld, p, split);
  if (inside > 0.0) color = mix(color, page(uNew, p, split), inside);

  float ridge = x + 0.023 * cos(turn * 4.0) + 0.008 + 0.008 * sin(turn * 9.0);
  float glint = smoothstep(-1.25, 1.25, uSpeed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);
  color += hold * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color));

  float alpha = 1.0 - smoothstep(${BAND - 0.05}, ${BAND}, far);
  fragColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha);
}`;

const UNIFORMS = [
  "uView",
  "uFrom",
  "uScale",
  "uUnit",
  "uRadius",
  "uProgress",
  "uSpeed",
  "uAim",
  "uAmount",
] as const;

type Kit = {
  canvas: HTMLCanvasElement;
  picture: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  textures: [WebGLTexture, WebGLTexture];
};

let kit: Kit | null | undefined;

function makeKit(): Kit | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  canvas.className = "theme-glass";
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, "uOld"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uNew"), 1);
  const at = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Kit["at"];

  const textures = [0, 1].map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return texture;
  }) as Kit["textures"];

  // Tekst nacrtan na platnu van strane bude deblji nego na strani, zato slika stoji u njoj, nevidljiva.
  const picture = document.createElement("canvas");
  picture.className = "theme-glass-picture";
  for (const element of [canvas, picture]) {
    element.setAttribute("aria-hidden", "true");
    element.setAttribute("data-glass-skip", "");
  }
  canvas.addEventListener("webglcontextlost", () => (kit = undefined));
  const made = { canvas, picture, gl, at, textures };
  rest(made);
  // Prvo crtanje prevodi program do kraja; bolje sad nego usred promene teme.
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return made;
}

/** Slike su velike koliko i ekran, pa se između dve promene ne čuvaju. */
function rest({ canvas, picture, gl }: Kit) {
  canvas.remove();
  picture.remove();
  canvas.width = canvas.height = picture.width = picture.height = 1;
  for (const unit of [gl.TEXTURE0, gl.TEXTURE1]) {
    gl.activeTexture(unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
}

/** Priprema unapred, dok strana miruje. */
export function warmThemeGlass() {
  if (kit === undefined) kit = makeKit();
}

const skipped = (element: Element) => element.hasAttribute("data-glass-skip");

/** Crta ono što se sada vidi. `onStale` javi kad stigne nešto čega na slici još nema (ikonice). */
function drawPage(ctx: CanvasRenderingContext2D, except: Element, onStale?: () => void) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = surfaceColorOf(document.body);
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  drawDom(ctx, document.body, {
    origin: { left: 0, top: 0 },
    region: { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
    // Prekidač je sloj za sebe, živ iznad stakla.
    skip: (element) => element === except || skipped(element),
    onStale,
  });
}

/** Ikonice se za sliku učitavaju sa zakašnjenjem, pa se zatraže čim prst ili miš pritisne prekidač. */
export function loadIcons(except: Element) {
  const ctx = kit?.picture.getContext("2d");
  if (ctx && !stopRunning) drawPage(ctx, except);
}

const ease = (t: number) => t * t * (3 - 2 * t);
const smooth = (from: number, to: number, value: number) =>
  ease(Math.min(1, Math.max(0, (value - from) / (to - from))));

let stopRunning: (() => void) | null = null;

/** Vraća `false` kad stakleni prelaz ovde ne može da radi; tada ide običan talas. */
export function glassTheme(from: HTMLElement, theme: Theme, apply: () => void): boolean {
  if (
    typeof document.startViewTransition !== "function" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return false;
  stopRunning?.();
  warmThemeGlass();
  if (!kit) return false;

  const made = kit;
  const { canvas, picture, gl, at } = made;
  const root = document.documentElement;
  const width = innerWidth;
  const height = innerHeight;
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (width * height)));
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const corner = { x: x < width / 2 ? width : 0, y: y < height / 2 ? height : 0 };
  const unit = Math.min(1500, Math.max(640, Math.hypot(width, height) * 0.8));
  const reach = Math.hypot(corner.x - x, corner.y - y) + unit * 0.3;

  picture.width = canvas.width = Math.round(width * scale);
  picture.height = canvas.height = Math.round(height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  document.body.append(picture);

  /** Na slici nove strane fali ikonica koja je u međuvremenu stigla. */
  let stale = false;
  const takePicture = (index: 0 | 1) => {
    const ctx = picture.getContext("2d");
    if (!ctx) return;
    stale = false;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawPage(ctx, from, index === 1 ? () => (stale = true) : undefined);
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  };

  const loadPicture = () => {
    const ctx = picture.getContext("2d");
    if (ctx) drawPage(ctx, from);
  };

  const draw = (t: number) => {
    const progress = ease(t);
    gl.uniform1f(at.uRadius, reach * progress);
    gl.uniform1f(at.uProgress, progress);
    gl.uniform1f(at.uSpeed, (6 * t * (1 - t) * 1000) / DURATION);
    gl.uniform1f(at.uAmount, smooth(0, 0.18, progress) * (1 - smooth(0.9, 1, progress)));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return `circle(${(reach * progress).toFixed(1)}px at ${x}px ${y}px)`;
  };

  takePicture(0);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(at.uView, width, height);
  gl.uniform2f(at.uFrom, x, y);
  gl.uniform1f(at.uScale, canvas.width / width);
  gl.uniform1f(at.uUnit, unit);
  gl.uniform1f(at.uAim, Math.atan2(corner.y - y, corner.x - x));

  from.style.setProperty("view-transition-name", "theme-toggle");
  const transition = document.startViewTransition(() => {
    paintTheme(theme, "glass", apply);
    document.body.append(canvas);
    // Staklo odmah čita nove boje, a ikonice nove boje dotle stignu za sliku.
    for (const host of document.querySelectorAll("[data-glass-host]"))
      host.dispatchEvent(new Event("glass-measure"));
    loadPicture();
  });

  let frame = 0;
  let over = false;
  const stop = () => {
    if (over) return;
    over = true;
    if (stopRunning === stop) stopRunning = null;
    cancelAnimationFrame(frame);
    transition.skipTransition();
    from.style.removeProperty("view-transition-name");
    root.removeAttribute("data-theme-wave");
    rest(made);
  };
  stopRunning = stop;
  transition.finished.catch(() => undefined).then(stop);

  transition.ready
    .then(() => {
      if (over) return;
      // Otkriva novu stranu do ivice; stoji na pauzi i pomera se zajedno sa platnom.
      const reveal = root.animate(
        { clipPath: ["circle(0px at 0px 0px)", "circle(0px at 0px 0px)"] },
        { duration: DURATION, fill: "both", pseudoElement: "::view-transition-new(root)" },
      );
      reveal.pause();
      const effect = reveal.effect as KeyframeEffect;
      let start = 0;
      let waiting = 2;
      const step = (now: number) => {
        // Staklo se u novoj temi iscrta tek u sledećem kadru, pa se tek onda slika nova strana.
        if (waiting > 0) {
          if (--waiting === 0) takePicture(1);
          frame = requestAnimationFrame(step);
          return;
        }
        if (stale) takePicture(1);
        start ||= now;
        const t = Math.min(1, (now - start) / DURATION);
        const clip = draw(t);
        effect.setKeyframes({ clipPath: [clip, clip] });
        if (t < 1) frame = requestAnimationFrame(step);
        else stop();
      };
      frame = requestAnimationFrame(step);
    })
    .catch(stop);
  return true;
}
