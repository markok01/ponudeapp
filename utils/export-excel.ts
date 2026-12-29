import ExcelJS from "exceljs";
import type { CatalogColorPalette, QuoteWithItems } from "@/types";
import { excelCurrencyNumFmt, normalizeCurrency } from "@/lib/currency";
import {
  CATALOG_THEME_DEFAULT,
  hexToArgb,
  normalizeCatalogColors,
} from "@/lib/catalog-theme";
import { formatDay, formatFileSize } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";

function colLetter(col: number): string {
  let n = col;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export async function exportQuoteExcel(
  quote: QuoteWithItems,
  catalogColors?: CatalogColorPalette | null,
  options?: { showDiscount?: boolean },
) {
  const showDiscount = options?.showDiscount !== false;
  const theme = normalizeCatalogColors(catalogColors, CATALOG_THEME_DEFAULT);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Ponuda");
  const moneyFmt = excelCurrencyNumFmt(normalizeCurrency(quote.currency));

  sheet.mergeCells("A1:H1");
  sheet.getCell("A1").value = "Ponuda";
  sheet.getCell("A1").font = { size: 16, bold: true };

  sheet.getCell("A3").value = "Kupac:";
  sheet.getCell("B3").value = quote.customer_name;
  sheet.getCell("A4").value = "Datum:";
  sheet.getCell("B4").value = new Date(quote.created_at);
  sheet.getCell("A5").value = "Broj:";
  sheet.getCell("B5").value = getQuoteLabel(quote);

  let metaRow = 6;
  if (quote.valid_until) {
    sheet.getCell(`A${metaRow}`).value = "Važi do:";
    sheet.getCell(`B${metaRow}`).value = formatDay(quote.valid_until);
    metaRow += 1;
  }
  if (quote.note) {
    sheet.getCell(`A${metaRow}`).value = "Napomena:";
    sheet.getCell(`B${metaRow}`).value = quote.note;
    metaRow += 1;
  }

  if (showDiscount) {
    sheet.getCell(`A${metaRow}`).value =
      "Izmenite količinu, cenu ili rabat % — iznosi i ukupno se računaju automatski.";
    sheet.getCell(`A${metaRow}`).font = {
      italic: true,
      size: 9,
      color: { argb: "FF667085" },
    };
    sheet.mergeCells(`A${metaRow}:G${metaRow}`);
    metaRow += 1;
  }

  const headers = [
    "Šifra",
    "Proizvod",
    "Količina",
    "Cena / jm",
    ...(showDiscount ? ["Rabat %"] : []),
    "Bez PDV (linija)",
    "Sa PDV (linija)",
    "PDV %",
  ];
  const qtyCol = 3;
  const priceCol = 4;
  const discountCol = showDiscount ? 5 : null;
  const netCol = showDiscount ? 6 : 5;
  const grossCol = showDiscount ? 7 : 6;
  const pdvCol = showDiscount ? 8 : 7;

  const headerRowNum = metaRow + 1;
  const headerRow = sheet.getRow(headerRowNum);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: hexToArgb(theme.headerText) } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: hexToArgb(theme.headerBg) },
    };
  });

  const firstDataRow = headerRowNum + 1;
  const lastDataRow = Math.max(firstDataRow, headerRowNum + quote.items.length);

  quote.items.forEach((item, index) => {
    const rowNum = firstDataRow + index;
    const row = sheet.getRow(rowNum);
    row.getCell(1).value = item.sku;
    row.getCell(2).value = item.name;
    row.getCell(qtyCol).value = item.qty || 1;
    row.getCell(priceCol).value = item.unit_price;
    row.getCell(pdvCol).value = item.pdv_percent ?? 0;

    const qtyRef = `${colLetter(qtyCol)}${rowNum}`;
    const priceRef = `${colLetter(priceCol)}${rowNum}`;
    const pdvRef = `${colLetter(pdvCol)}${rowNum}`;
    const netRef = `${colLetter(netCol)}${rowNum}`;

    if (discountCol != null) {
      row.getCell(discountCol).value = item.discount_percent ?? 0;
      row.getCell(discountCol).numFmt = "0.00";
      const discRef = `${colLetter(discountCol)}${rowNum}`;
      row.getCell(netCol).value = {
        formula: `${qtyRef}*${priceRef}*(1-${discRef}/100)`,
      };
    } else {
      const baked = item.discount_percent ?? 0;
      row.getCell(netCol).value = {
        formula: `${qtyRef}*${priceRef}*(1-${baked}/100)`,
      };
    }

    row.getCell(grossCol).value = {
      formula: `${netRef}*(1+${pdvRef}/100)`,
    };

    row.getCell(priceCol).numFmt = moneyFmt;
    row.getCell(netCol).numFmt = moneyFmt;
    row.getCell(grossCol).numFmt = moneyFmt;
    row.getCell(pdvCol).numFmt = "0.00";
    row.getCell(priceCol).font = { color: { argb: hexToArgb(theme.price) } };
    row.getCell(grossCol).font = { color: { argb: hexToArgb(theme.price) } };
  });

  const totalRow = sheet.getRow(lastDataRow + 1);
  const labelCol = Math.max(1, netCol - 1);
  totalRow.getCell(labelCol).value = "UKUPNO";
  totalRow.getCell(labelCol).font = { bold: true };

  if (quote.items.length > 0) {
    const netRange = `${colLetter(netCol)}${firstDataRow}:${colLetter(netCol)}${lastDataRow}`;
    const grossRange = `${colLetter(grossCol)}${firstDataRow}:${colLetter(grossCol)}${lastDataRow}`;
    totalRow.getCell(netCol).value = { formula: `SUM(${netRange})` };
    totalRow.getCell(grossCol).value = { formula: `SUM(${grossRange})` };
  } else {
    totalRow.getCell(netCol).value = 0;
    totalRow.getCell(grossCol).value = 0;
  }

  totalRow.getCell(netCol).numFmt = moneyFmt;
  totalRow.getCell(grossCol).numFmt = moneyFmt;
  totalRow.getCell(netCol).font = { bold: true };
  totalRow.getCell(grossCol).font = {
    bold: true,
    color: { argb: hexToArgb(theme.priceTotal) },
  };

  sheet.columns = [
    { width: 14 },
    { width: 36 },
    { width: 10 },
    { width: 14 },
    ...(showDiscount ? [{ width: 12 }] : []),
    { width: 18 },
    { width: 18 },
    { width: 10 },
  ];

  sheet.getColumn(pdvCol).hidden = true;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${getQuoteLabel(quote)}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
  return formatFileSize(blob.size);
}
