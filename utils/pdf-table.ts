/**
 * Čita tabele iz PDF-a direktno u aplikaciji (bez posebnog servera).
 *
 * Tabela iz Excela je u PDF-u nacrtana linijama, a svako slovo ima svoje mesto.
 * Linije daju redove i kolone, a tekst se rasporedi u ćeliju u kojoj stoji.
 * Skeniran PDF nema tekst, pa se ovde ne može pročitati.
 */

export type PdfAlign = "left" | "center" | "right";

export interface PdfCell {
  text: string;
  /** Prva kolona i broj kolona koje ćelija zauzima (0-based). */
  col: number;
  span: number;
  /** Boja pozadine, npr. "B1A0C7"; prazno kad je bela. */
  fill?: string;
  align: PdfAlign;
  fontSize: number;
}

export interface PdfRow {
  cells: PdfCell[];
  /** Tekst po kolonama; spojena ćelija piše u svojoj prvoj koloni. */
  texts: string[];
  height: number;
  /** false za tekst van tabele (naslov, napomena). */
  inTable: boolean;
}

export interface PdfPageTable {
  page: number;
  rows: PdfRow[];
  /** Širine kolona u tačkama (1/72 inča). */
  widths: number[];
  /** Da li su kolone nađene po linijama ili po razmacima u tekstu. */
  source: "lines" | "text";
}

export interface PdfDocumentTables {
  pages: PdfPageTable[];
  pageCount: number;
  hasText: boolean;
}

type Matrix = [number, number, number, number, number, number];
type Glyphs = { text: string; x: number; y: number; w: number; h: number };
type Box = { x0: number; x1: number; y0: number; y1: number };
/** [mesto, početak, kraj] */
type Line = [number, number, number];

interface PdfJs {
  OPS: Record<string, number>;
  getDocument(source: Record<string, unknown>): {
    promise: Promise<{
      numPages: number;
      getPage(n: number): Promise<PdfJsPage>;
      destroy(): Promise<void>;
    }>;
  };
}

interface PdfJsPage {
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>;
  getTextContent(options: Record<string, unknown>): Promise<{
    items: { str: string; transform: number[]; width: number; height: number }[];
  }>;
}

const TOLERANCE = 2;

async function loadPdfJs(): Promise<PdfJs> {
  // @ts-expect-error — paket nema tipove za ovu putanju
  const loaded = await import("pdf-parse/lib/pdf.js/v2.0.550/build/pdf.js");
  return (loaded.default ?? loaded) as PdfJs;
}

function multiply(a: Matrix, b: number[]): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

/** Blizu jedna drugoj stoje dve ivice iste linije; ostaje jedna. */
function mergeClose(values: number[], tolerance = TOLERANCE): number[] {
  const out: number[] = [];
  for (const value of [...values].sort((a, b) => a - b)) {
    if (!out.length || value - out[out.length - 1] > tolerance) out.push(value);
  }
  return out;
}

function toHex(args: ArrayLike<number>): string {
  return Array.from(args)
    .slice(0, 3)
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** Linije i obojene površine sa jedne strane. */
function readDrawing(ops: { fnArray: number[]; argsArray: unknown[] }, OPS: Record<string, number>) {
  const vertical: Line[] = [];
  const horizontal: Line[] = [];
  const fills: (Box & { color: string })[] = [];

  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  let color = "000000";
  const stack: { matrix: Matrix; color: string }[] = [];
  let pending: Box[] = [];

  const toBox = (x: number, y: number, w: number, h: number): Box => {
    const xs = [x, x + w].flatMap((px) => [y, y + h].map((py) => matrix[0] * px + matrix[2] * py + matrix[4]));
    const ys = [x, x + w].flatMap((px) => [y, y + h].map((py) => matrix[1] * px + matrix[3] * py + matrix[5]));
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const addLine = (box: Box) => {
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    if (w < TOLERANCE && h > 3) vertical.push([(box.x0 + box.x1) / 2, box.y0, box.y1]);
    else if (h < TOLERANCE && w > 3) horizontal.push([(box.y0 + box.y1) / 2, box.x0, box.x1]);
  };

  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as never;
    if (fn === OPS.save) {
      stack.push({ matrix, color });
    } else if (fn === OPS.restore) {
      const last = stack.pop();
      if (last) ({ matrix, color } = last);
    } else if (fn === OPS.transform) {
      matrix = multiply(matrix, args);
    } else if (fn === OPS.setFillRGBColor) {
      color = toHex(args);
    } else if (fn === OPS.constructPath) {
      const [kinds, coords] = args as [number[], number[]];
      let k = 0;
      let at = [0, 0];
      for (const kind of kinds) {
        if (kind === OPS.rectangle) {
          const box = toBox(coords[k], coords[k + 1], coords[k + 2], coords[k + 3]);
          addLine(box);
          pending.push(box);
          k += 4;
        } else if (kind === OPS.moveTo) {
          at = [coords[k], coords[k + 1]];
          k += 2;
        } else if (kind === OPS.lineTo) {
          addLine(toBox(at[0], at[1], coords[k] - at[0], coords[k + 1] - at[1]));
          at = [coords[k], coords[k + 1]];
          k += 2;
        } else if (kind === OPS.curveTo) {
          k += 6;
        } else if (kind === OPS.curveTo2 || kind === OPS.curveTo3) {
          k += 4;
        }
      }
    } else if (fn === OPS.fill || fn === OPS.eoFill || fn === OPS.fillStroke || fn === OPS.eoFillStroke) {
      for (const box of pending) {
        if (box.x1 - box.x0 > 3 && box.y1 - box.y0 > 3) fills.push({ ...box, color });
      }
      pending = [];
    } else if (fn === OPS.stroke || fn === OPS.endPath) {
      pending = [];
    }
  });

  return { vertical, horizontal, fills };
}

/** Spaja delove teksta u jednoj ćeliji, odozgo nadole i sleva nadesno. */
function joinGlyphs(items: Glyphs[]): string {
  const sorted = [...items].sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x));
  let text = "";
  let last: Glyphs | null = null;
  for (const item of sorted) {
    if (last) {
      const newLine = Math.abs(last.y - item.y) > 2;
      if (newLine || item.x - (last.x + last.w) > item.h * 0.18) text += " ";
    }
    text += item.text;
    last = item;
  }
  return text.replace(/\s+/g, " ").trim();
}

function alignOf(items: Glyphs[], x0: number, x1: number): PdfAlign {
  const left = Math.min(...items.map((t) => t.x)) - x0;
  const right = x1 - Math.max(...items.map((t) => t.x + t.w));
  if (left < 4 && right > 6) return "left";
  if (right < 4 && left > 6) return "right";
  return Math.abs(left - right) <= Math.max(4, (x1 - x0) * 0.2) && left > 2 ? "center" : "left";
}

function buildCell(items: Glyphs[], col: number, span: number, x0: number, x1: number, fill?: string): PdfCell {
  return {
    text: joinGlyphs(items),
    col,
    span,
    fill,
    align: items.length ? alignOf(items, x0, x1) : "left",
    fontSize: items.length ? Math.max(...items.map((t) => t.h)) : 0,
  };
}

function buildRow(cells: PdfCell[], columns: number, height: number, inTable: boolean): PdfRow {
  const texts = new Array<string>(columns).fill("");
  for (const cell of cells) texts[cell.col] = cell.text;
  return { cells, texts, height, inTable };
}

/** Kolone po praznim uspravnim prugama, za tabele nacrtane bez linija. */
function columnsFromText(lines: Glyphs[][]): number[] {
  const wide = lines.filter((line) => splitByGaps(line).length >= 3);
  if (wide.length < 2) return [];
  const spans = wide
    .flatMap((line) => splitByGaps(line).map((part) => [part[0].x, part[part.length - 1].x + part[part.length - 1].w]))
    .sort((a, b) => a[0] - b[0]);
  const merged: number[][] = [];
  for (const [from, to] of spans) {
    const last = merged[merged.length - 1];
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  const edges = [merged[0][0] - 2];
  for (let i = 1; i < merged.length; i++) edges.push((merged[i - 1][1] + merged[i][0]) / 2);
  edges.push(merged[merged.length - 1][1] + 2);
  return edges;
}

function splitByGaps(line: Glyphs[]): Glyphs[][] {
  const sorted = [...line].sort((a, b) => a.x - b.x);
  const parts: Glyphs[][] = [];
  for (const item of sorted) {
    const part = parts[parts.length - 1];
    const last = part?.[part.length - 1];
    if (last && item.x - (last.x + last.w) <= item.h * 0.9) part.push(item);
    else parts.push([item]);
  }
  return parts;
}

function groupLines(items: Glyphs[]): Glyphs[][] {
  const lines: Glyphs[][] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(line[0].y - item.y) <= 2) line.push(item);
    else lines.push([item]);
  }
  return lines;
}

const middleX = (t: Glyphs) => t.x + t.w / 2;
const middleY = (t: Glyphs) => t.y + t.h * 0.3;

/** Tekst van linija: svaki deo ide u kolonu u kojoj počinje. */
function looseRow(line: Glyphs[], edges: number[]): { row: PdfRow; top: number } {
  const columns = edges.length - 1;
  const byCol = new Map<number, Glyphs[]>();
  for (const part of splitByGaps(line)) {
    const center = (part[0].x + part[part.length - 1].x + part[part.length - 1].w) / 2;
    let col = edges.findIndex((x, i) => i < columns && center >= x && center < edges[i + 1]);
    if (col < 0) col = center < edges[0] ? 0 : columns - 1;
    byCol.set(col, [...(byCol.get(col) ?? []), ...part]);
  }
  const cells = [...byCol].map(([col, items]) => buildCell(items, col, 1, edges[col], edges[col + 1]));
  const height = Math.max(...line.map((t) => t.h)) * 1.4;
  return { row: buildRow(cells, columns, height, false), top: line[0].y };
}

function readPage(
  page: number,
  drawing: ReturnType<typeof readDrawing>,
  glyphs: Glyphs[],
): PdfPageTable | null {
  const { vertical, horizontal, fills } = drawing;
  const rowEdges = mergeClose(horizontal.map((h) => h[0]));

  type Band = { top: number; bottom: number; xs: number[]; items: Glyphs[] };
  const bands: Band[] = [];
  const inBand = new Set<Glyphs>();

  for (let i = rowEdges.length - 1; i > 0; i--) {
    const top = rowEdges[i];
    const bottom = rowEdges[i - 1];
    const mid = (top + bottom) / 2;
    const xs = mergeClose(vertical.filter((v) => v[1] <= mid && v[2] >= mid).map((v) => v[0]));
    if (!xs.length) continue;
    const items = glyphs.filter((t) => middleY(t) >= bottom && middleY(t) < top);
    items.forEach((t) => inBand.add(t));
    bands.push({ top, bottom, xs, items });
  }

  /* Kolone cele strane: raspored koji se najčešće ponavlja. */
  const counts = new Map<string, { xs: number[]; count: number }>();
  for (const band of bands) {
    if (band.xs.length < 3) continue;
    const key = band.xs.map((x) => Math.round(x / 3)).join(",");
    const entry = counts.get(key) ?? { xs: band.xs, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  const main = [...counts.values()].sort((a, b) => b.count * b.xs.length - a.count * a.xs.length)[0];

  if (!main) {
    const lines = groupLines(glyphs);
    const edges = columnsFromText(lines);
    if (!edges.length) return null;
    const rows = lines.map((line) => ({ ...looseRow(line, edges).row, inTable: true }));
    return {
      page,
      rows,
      widths: edges.slice(1).map((x, i) => x - edges[i]),
      source: "text",
    };
  }

  /* Kolona čija spoljna linija nigde nije nacrtana i dalje ima gornju i donju. */
  const grid = mergeClose([
    ...main.xs,
    Math.min(main.xs[0], ...horizontal.map((h) => h[1])),
    Math.max(main.xs[main.xs.length - 1], ...horizontal.map((h) => h[2])),
  ], 4);
  const columns = grid.length - 1;
  const nearest = (x: number) =>
    grid.reduce((best, edge, i) => (Math.abs(edge - x) < Math.abs(grid[best] - x) ? i : best), 0);
  const columnAt = (x: number) => {
    const col = grid.findIndex((edge, i) => i < columns && x >= edge && x < grid[i + 1]);
    return col < 0 ? (x < grid[0] ? 0 : columns - 1) : col;
  };

  /** Koliko kolona zauzima tekst; 0 kad natpis prelazi preko ivica (spojena ćelija). */
  const columnsUsed = (items: Glyphs[]) =>
    items.some((t) => columnAt(t.x + 1) !== columnAt(t.x + t.w - 1))
      ? 0
      : new Set(items.map((t) => columnAt(middleX(t)))).size;

  /* Naslov grupe i zaglavlje ispod njega ponekad nemaju liniju između sebe. */
  const separated = bands.flatMap((band) => {
    const inner = band.xs.filter((x) => nearest(x) > 0 && nearest(x) < columns);
    const lines = groupLines(band.items);
    if (inner.length || lines.length < 2 || !lines.some((line) => columnsUsed(line) >= 3)) return [band];
    const height = (band.top - band.bottom) / lines.length;
    return lines.map((items, i) => ({
      ...band,
      items,
      top: band.top - i * height,
      bottom: band.top - (i + 1) * height,
    }));
  });

  const placed: { row: PdfRow; top: number }[] = [];
  for (const band of separated) {
    const edges = [...new Set([0, ...band.xs.map(nearest), columns])].sort((a, b) => a - b);
    const mid = (band.top + band.bottom) / 2;
    const fillAt = (x: number) => {
      const hit = fills.filter((f) => f.x0 <= x && f.x1 >= x && f.y0 <= mid && f.y1 >= mid).pop();
      return hit && hit.color !== "FFFFFF" ? hit.color : undefined;
    };

    const cells: PdfCell[] = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const from = edges[i];
      const to = edges[i + 1];
      const items = band.items.filter((t) => {
        const col = columnAt(middleX(t));
        return col >= from && col < to;
      });
      /* Između dve kolone fali linija (npr. cena i PDV): razdvoji ih po mestu. */
      const used = columnsUsed(items);
      if (used >= 3 || (used === 2 && edges.length > 3)) {
        for (let col = from; col < to; col++) {
          const own = items.filter((t) => columnAt(middleX(t)) === col);
          cells.push(buildCell(own, col, 1, grid[col], grid[col + 1], fillAt((grid[col] + grid[col + 1]) / 2)));
        }
        continue;
      }
      cells.push(
        buildCell(items, from, to - from, grid[from], grid[to], fillAt((grid[from] + grid[from + 1]) / 2)),
      );
    }
    if (!cells.some((c) => c.text)) continue;
    placed.push({ row: buildRow(cells, columns, band.top - band.bottom, true), top: band.top });
  }

  const loose = glyphs.filter((t) => !inBand.has(t));
  for (const line of groupLines(loose)) placed.push(looseRow(line, grid));
  placed.sort((a, b) => b.top - a.top);

  return {
    page,
    rows: placed.map((p) => p.row).filter((row) => row.texts.some(Boolean)),
    widths: grid.slice(1).map((x, i) => x - grid[i]),
    source: "lines",
  };
}

async function openPdf(pdfjs: PdfJs, buffer: Buffer) {
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      verbosity: 0,
      // Fajl dolazi od korisnika: font iz PDF-a ne sme da izvrši svoj kod.
      isEvalSupported: false,
      disableFontFace: true,
    }).promise;
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") {
      throw new Error("Ovaj PDF je zaključan lozinkom. Otključajte ga pa pokušajte ponovo.");
    }
    throw new Error("Ovaj fajl ne može da se otvori kao PDF. Možda je oštećen.");
  }
}

export async function readPdfTables(buffer: Buffer): Promise<PdfDocumentTables> {
  const pdfjs = await loadPdfJs();
  const document = await openPdf(pdfjs, buffer);

  try {
    const pages: PdfPageTable[] = [];
    let hasText = false;
    for (let n = 1; n <= document.numPages; n++) {
      const page = await document.getPage(n);
      const content = await page.getTextContent({ disableCombineTextItems: true });
      const glyphs = content.items
        .filter((t) => t.str.trim() !== "")
        .map((t) => ({
          text: t.str,
          x: t.transform[4],
          y: t.transform[5],
          w: t.width,
          h: Math.abs(t.transform[3]) || t.height,
        }));
      if (!glyphs.length) continue;
      hasText = true;
      const table = readPage(n, readDrawing(await page.getOperatorList(), pdfjs.OPS), glyphs);
      if (table) pages.push(table);
    }
    return { pages, pageCount: document.numPages, hasText };
  } finally {
    await document.destroy();
  }
}
