/**
 * Client-side report export helpers.
 *
 * - PDF download  → jsPDF + jspdf-autotable (real .pdf file)
 * - Excel download → SheetJS (.xlsx, one sheet per report table)
 * - Share text     → plain-text summary used by the Share menu
 *
 * The heavy libraries are imported dynamically so they are only loaded
 * when the user actually clicks Download / Share.
 */

export interface ReportTable {
  /** Section name — becomes the Excel sheet name and the PDF sub-heading. */
  name: string;
  columns: string[];
  /** Cells: strings stay text, numbers stay numeric (important for Excel), null = blank. */
  rows: (string | number | null)[][];
}

export interface ReportExportPayload {
  /** Report title, e.g. "Month Wise Report". */
  title: string;
  /** Active filters, e.g. "Year 2026 · 2026-01-01 to 2026-12-19". */
  subtitle?: string;
  /** Optional key-figures line included in the share text. */
  summary?: string;
  tables: ReportTable[];
}

/** "Month Wise Report" → "month-wise-report" */
export function fileSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "report"
  );
}

function dateStamp(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Number → grouped text for PDF cells (e.g. 1234.5 → "1,234.5"). */
function pdfCell(v: string | number | null): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return "";
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return v;
}

/** Per-column alignment: right when most non-empty cells are numbers. */
function columnAlign(table: ReportTable): Record<number, { halign: "left" | "right" }> {
  const align: Record<number, { halign: "left" | "right" }> = {};
  table.columns.forEach((_, ci) => {
    const values = table.rows
      .map((r) => r[ci])
      .filter((v) => v !== null && v !== undefined && v !== "");
    const numeric = values.filter((v) => typeof v === "number").length;
    align[ci] = { halign: values.length > 0 && numeric >= values.length * 0.6 ? "right" : "left" };
  });
  return align;
}

/** Builds the plain-text summary used by every share target. */
export function buildShareText(payload: ReportExportPayload, includeUrl = true): string {
  const parts: string[] = [payload.title];
  if (payload.subtitle) parts.push(payload.subtitle);
  if (payload.summary) parts.push(payload.summary);
  parts.push(`Generated on ${new Date().toLocaleString()}`);
  let text = parts.join("\n");
  if (includeUrl && typeof window !== "undefined" && window.location?.href) {
    text += `\n${window.location.href}`;
  }
  return text;
}

/** Downloads the report as a PDF file (A4, one heading per table, page numbers). */
export async function downloadPdf(payload: ReportExportPayload): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const marginX = 12;
  const pageW = 210; // A4 width in mm
  const pageH = 297; // A4 height in mm

  // ── Report header ────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 27, 18);
  doc.text(payload.title, marginX, 16);

  let cursorY = 21;
  if (payload.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(110, 110, 110);
    doc.text(payload.subtitle, marginX, cursorY);
    cursorY += 4;
  }
  doc.setDrawColor(14, 124, 74);
  doc.setLineWidth(0.6);
  doc.line(marginX, cursorY + 1, pageW - marginX, cursorY + 1);
  cursorY += 7;

  // ── Tables ───────────────────────────────────────────────────────
  const tables = payload.tables.filter((t) => t.columns.length > 0);
  const showHeadings = tables.length > 1;

  for (const table of tables) {
    if (showHeadings) {
      const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
      if (typeof lastY === "number") cursorY = lastY + 8;
      if (cursorY > pageH - 45) {
        doc.addPage();
        cursorY = 16;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 27, 18);
      doc.text(table.name, marginX, cursorY);
      cursorY += 4;
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 14, bottom: 16 },
      theme: "striped",
      head: [table.columns],
      body: table.rows.map((row) => row.map(pdfCell)),
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 1.6,
        overflow: "linebreak",
        textColor: [33, 37, 41],
        lineColor: [225, 225, 225],
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [14, 124, 74],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: [246, 245, 239] },
      columnStyles: columnAlign(table),
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
    if (typeof lastY === "number") cursorY = lastY;
  }

  // ── Footer: generated timestamp + page numbers ───────────────────
  const totalPages = doc.getNumberOfPages();
  const stamp = new Date().toLocaleString();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(225, 225, 225);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageH - 12, pageW - marginX, pageH - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140, 140, 140);
    doc.text(`Easy Cash Management · Generated ${stamp}`, marginX, pageH - 7.5);
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 7.5, { align: "right" });
  }

  doc.save(`${fileSlug(payload.title)}-${dateStamp()}.pdf`);
}

/** Downloads the report as an .xlsx workbook (one sheet per report table). */
export async function downloadExcel(payload: ReportExportPayload): Promise<void> {
  const XLSX = await import("xlsx");

  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const table of payload.tables) {
    if (table.columns.length === 0) continue;

    const ws = XLSX.utils.aoa_to_sheet([table.columns, ...table.rows]);

    // Sensible column widths based on content length.
    ws["!cols"] = table.columns.map((_, ci) => {
      let max = String(table.columns[ci] ?? "").length;
      for (const row of table.rows) {
        const v = row[ci];
        if (v === null || v === undefined) continue;
        const len = typeof v === "number" ? String(v).length : v.length;
        if (len > max) max = len;
      }
      return { wch: Math.min(45, Math.max(9, max + 2)) };
    });

    // Excel sheet names: ≤31 chars, no []:*?/\ and case-insensitively unique.
    const base =
      table.name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Sheet";
    let name = base;
    let n = 2;
    while (usedNames.has(name.toLowerCase())) {
      const suffix = ` ${n++}`;
      name = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedNames.add(name.toLowerCase());
    XLSX.utils.book_append_sheet(wb, ws, name);
  }

  if (wb.SheetNames.length === 0) throw new Error("Nothing to export.");

  // Write to an ArrayBuffer and download via Blob — avoids any fs usage.
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileSlug(payload.title)}-${dateStamp()}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
