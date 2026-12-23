import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { BillingRecord, getTotal } from "@/types/billing";

function fmt(amount: number): string {
  // Use "Rs." instead of ₹ — Helvetica cannot render the rupee symbol
  return `Rs. ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
}

function fmtDate(dateStr: string): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

interface PDFFilterInfo {
  searchTerm?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function downloadAccountsPDF(
  records: BillingRecord[],
  filters?: PDFFilterInfo
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();   // 297
  const ph = doc.internal.pageSize.getHeight();   // 210
  const MX = 14; // horizontal margin

  // ── Colors ──
  const C = {
    primary:   [26, 26, 110] as [number, number, number],
    indigo:    [99, 102, 241] as [number, number, number],
    white:     [255, 255, 255] as [number, number, number],
    dark:      [50, 50, 60] as [number, number, number],
    muted:     [120, 120, 140] as [number, number, number],
    green:     [22, 163, 74] as [number, number, number],
    violet:    [109, 40, 217] as [number, number, number],
    blue:      [37, 99, 235] as [number, number, number],
    amber:     [217, 119, 6] as [number, number, number],
    lightBg:   [245, 245, 252] as [number, number, number],
    cardBg:    [235, 235, 255] as [number, number, number],
    greenBg:   [235, 252, 240] as [number, number, number],
    blueBg:    [235, 245, 255] as [number, number, number],
    amberBg:   [255, 250, 235] as [number, number, number],
    line:      [210, 210, 230] as [number, number, number],
  };

  // ── Summary calculations ──
  // Net of refunds, so the summary cards match the dashboard and add up:
  // total / expense = advance + balance.
  const totalExpense = records.reduce(
    (s, r) => s + getTotal(r) - Number(r.returnedAmount || 0),
    0
  );
  const totalAdvance = records.reduce(
    (s, r) => s + Number(r.advance || 0) - Number(r.returnedAmount || 0),
    0
  );
  const totalBalance = records.reduce((s, r) => s + Number(r.balance || 0), 0);
  const totalPaid = totalAdvance;
  const completedCount = records.filter((r) => r.status === "completed").length;
  const deliveredCount = records.filter((r) => r.status === "delivered").length;
  const ongoingCount = records.filter((r) => r.status === "ongoing").length;
  const pendingCount = records.filter((r) => (r.status || "pending") === "pending").length;

  const now = new Date().toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  // ══════════════════════════════════════════════
  // HEADER  (0 → 24mm)
  // ══════════════════════════════════════════════
  // Main band
  doc.setFillColor(C.primary[0], C.primary[1], C.primary[2]);
  doc.rect(0, 0, pw, 22, "F");

  // Accent stripe
  doc.setFillColor(C.indigo[0], C.indigo[1], C.indigo[2]);
  doc.rect(0, 22, pw, 2, "F");

  // Company name — vertically centered in 22mm band
  doc.setTextColor(C.white[0], C.white[1], C.white[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("SRM SERVICE CENTRE", pw / 2, 9.5, { align: "center" });

  // Subtitle
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Accounts Report", pw / 2, 15, { align: "center" });

  // Timestamp
  doc.setFontSize(7);
  doc.text("Generated: " + now, pw / 2, 19.5, { align: "center" });

  // ══════════════════════════════════════════════
  // FILTER BAR (only when filters active)
  // ══════════════════════════════════════════════
  let y = 28; // current drawing cursor

  const hasFilters = filters && (filters.searchTerm || filters.dateFrom || filters.dateTo);
  if (hasFilters) {
    doc.setFillColor(240, 240, 255);
    doc.roundedRect(MX, y, pw - 2 * MX, 7, 1.5, 1.5, "F");

    doc.setTextColor(C.muted[0], C.muted[1], C.muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text("FILTERS:", MX + 4, y + 4.5);

    const parts: string[] = [];
    if (filters.searchTerm) parts.push('Search: "' + filters.searchTerm + '"');
    if (filters.dateFrom) parts.push("From: " + fmtDate(filters.dateFrom));
    if (filters.dateTo) parts.push("To: " + fmtDate(filters.dateTo));

    doc.setFont("helvetica", "normal");
    doc.text(parts.join("   |   "), MX + 22, y + 4.5);

    y += 11;
  }

  // ══════════════════════════════════════════════
  // SUMMARY CARDS
  // ══════════════════════════════════════════════
  const cardCount = 5;
  const cardGap = 4;
  const cardW = (pw - 2 * MX - (cardCount - 1) * cardGap) / cardCount;
  const cardH = 20;

  const cards: { label: string; value: string; fg: [number, number, number]; bg: [number, number, number] }[] = [
    { label: "TOTAL BILLS", value: String(records.length), fg: C.primary, bg: C.cardBg },
    { label: "TOTAL / EXPENSE", value: fmt(totalExpense),  fg: C.green,  bg: C.greenBg },
    { label: "ADVANCE",     value: fmt(totalAdvance),      fg: C.blue,   bg: C.blueBg },
    { label: "PAID",        value: fmt(totalPaid),         fg: C.green,  bg: C.greenBg },
    { label: "BALANCE",     value: fmt(totalBalance),      fg: C.amber,  bg: C.amberBg },
  ];

  cards.forEach((card, i) => {
    const cx = MX + i * (cardW + cardGap);

    // background
    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.roundedRect(cx, y, cardW, cardH, 2, 2, "F");

    // accent bar
    doc.setFillColor(card.fg[0], card.fg[1], card.fg[2]);
    doc.roundedRect(cx, y, 2.5, cardH, 1.5, 1.5, "F");

    // label
    doc.setTextColor(C.muted[0], C.muted[1], C.muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6);
    doc.text(card.label, cx + 6, y + 7);

    // value
    doc.setTextColor(card.fg[0], card.fg[1], card.fg[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(card.value, cx + 6, y + 15.5);
  });

  y += cardH + 4;

  // Status breakdown
  doc.setTextColor(C.muted[0], C.muted[1], C.muted[2]);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  const statusParts: string[] = [];
  if (completedCount > 0) statusParts.push(completedCount + " completed");
  if (deliveredCount > 0) statusParts.push(deliveredCount + " delivered");
  if (ongoingCount > 0) statusParts.push(ongoingCount + " ongoing");
  if (pendingCount > 0) statusParts.push(pendingCount + " pending");
  doc.text("Status: " + (statusParts.join("  |  ") || "No records"), MX, y + 2);

  y += 7;

  // ══════════════════════════════════════════════
  // TABLE
  // ══════════════════════════════════════════════
  /*
   * Column widths. `cellWidth` is the FULL column width — padding is drawn
   * inside it — so these must simply sum to ≤ (pw - 2*MX) = 269mm.
   *
   *    7 + 18 + 30 + 24 + 22 + 18 + 20 + 28 + 20 + 20 + 22 = 229mm  ✔
   *
   * Do not “fix” autotable's “N units width could not fit page” console line by
   * shrinking these: in this version it means the opposite. Every column has a
   * fixed cellWidth, so autotable cannot stretch the table to the page and
   * reports the leftover space (269 - 229 = 40). It is unused width, not clipped
   * content.
   */
  const cols = [
    { key: "num",     w: 7  },
    { key: "bill",    w: 18 },
    { key: "product", w: 30 },
    { key: "cust",    w: 24 },
    { key: "phone",   w: 22 },
    { key: "status",  w: 18 },
    { key: "start",   w: 20 },
    { key: "del",     w: 28 },
    { key: "adv",     w: 20 },
    { key: "paid",    w: 20 },
    { key: "total",   w: 22 },
    // sum = 229mm
  ];

  const head = [[
    "#", "Bill No.", "Product", "Customer",
    "Phone", "Status", "Start", "Delivered", "Advance", "Paid", "Total / Expense",
  ]];

  const body = records.map((r, i) => [
    String(i + 1),
    r.billingName || "—",
    (r.product || "—") +
      (r.category === "Mobile" && r.imeiNumber ? " [" + r.imeiNumber + "]" : ""),
    r.customerName || "—",
    r.customerNumber || "—",
    (r.status || "pending").charAt(0).toUpperCase() + (r.status || "pending").slice(1),
    fmtDate(r.startDate),
    fmtDate(r.deliveryDate || ""),
    fmt(Number(r.advance || 0) - Number(r.returnedAmount || 0)),
    fmt(Number(r.advance || 0) - Number(r.returnedAmount || 0)),
    fmt(getTotal(r)),
  ]);

  autoTable(doc, {
    startY: y,
    head,
    body,
    theme: "grid",
    styles: {
      fontSize: 7,
      cellPadding: 2.5,
      textColor: C.dark,
      lineColor: C.line,
      lineWidth: 0.2,
      overflow: "linebreak",
      font: "helvetica",
      valign: "middle",
    },
    headStyles: {
      fillColor: C.primary,
      textColor: C.white,
      fontStyle: "bold",
      fontSize: 7,
      halign: "center",
      cellPadding: 3,
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: C.lightBg,
    },
    columnStyles: {
      0:  { halign: "center", cellWidth: cols[0].w },
      1:  { cellWidth: cols[1].w },
      2:  { cellWidth: cols[2].w },
      3:  { halign: "center", cellWidth: cols[3].w },
      4:  { cellWidth: cols[4].w },
      5:  { cellWidth: cols[5].w },
      6:  { halign: "center", cellWidth: cols[6].w },
      7:  { halign: "center", cellWidth: cols[7].w },
      8:  { halign: "center", cellWidth: cols[8].w },
      9:  { halign: "right", cellWidth: cols[9].w },
      10: { halign: "right", cellWidth: cols[10].w },
      // No index 11: `cols` holds 11 entries (0-10), and reading cols[11].w here
      // threw "Cannot read properties of undefined" on every click of Download
      // PDF, so the report never generated at all.
    },
    didParseCell: (data) => {
      // Status coloring
      if (data.section === "body" && data.column.index === 5) {
        const val = String(data.cell.raw).toLowerCase();
        if (val === "completed") {
          data.cell.styles.textColor = C.green;
          data.cell.styles.fontStyle = "bold";
        } else if (val === "delivered") {
          data.cell.styles.textColor = C.violet;
          data.cell.styles.fontStyle = "bold";
        } else if (val === "ongoing") {
          data.cell.styles.textColor = C.blue;
          data.cell.styles.fontStyle = "bold";
        } else {
          data.cell.styles.textColor = C.amber;
          data.cell.styles.fontStyle = "bold";
        }
      }
      // Bold total column (index 10 — it was 11, left over from an older
      // 12-column layout, so the total never actually rendered bold)
      if (data.section === "body" && data.column.index === 10) {
        data.cell.styles.fontStyle = "bold";
      }
      // Right-align the three currency cells (Advance 8, Paid 9, Total 10)
      if (data.section === "body" && [8, 9, 10].includes(data.column.index)) {
        data.cell.styles.halign = "right";
      }
    },
    didDrawPage: (data) => {
      // Footer
      const footerY = ph - 8;

      doc.setDrawColor(C.primary[0], C.primary[1], C.primary[2]);
      doc.setLineWidth(0.3);
      doc.line(MX, footerY - 2, pw - MX, footerY - 2);

      // Left: report name
      doc.setTextColor(C.muted[0], C.muted[1], C.muted[2]);
      doc.setFontSize(7);
      doc.setFont("helvetica", "italic");
      doc.text("SRM Service Centre — Accounts Report", MX, footerY + 1);

      // Center: page number
      doc.setFont("helvetica", "normal");
      const pageCount = doc.getNumberOfPages();
      doc.text("Page " + data.pageNumber + " of " + pageCount, pw / 2, footerY + 1, {
        align: "center",
      });

      // Right: date
      doc.text(now, pw - MX, footerY + 1, { align: "right" });
    },
  });

  // ══════════════════════════════════════════════
  // GRAND TOTAL BAR
  // ══════════════════════════════════════════════
  let totalsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  // Check if totals bar fits; if not, add a new page
  if (totalsY + 12 > ph - 15) {
    doc.addPage();
    totalsY = 14;
  }

  // Bar background
  doc.setFillColor(C.cardBg[0], C.cardBg[1], C.cardBg[2]);
  doc.roundedRect(MX, totalsY, pw - 2 * MX, 10, 1.5, 1.5, "F");

  // Accent stripe
  doc.setFillColor(C.primary[0], C.primary[1], C.primary[2]);
  doc.roundedRect(MX, totalsY, 2.5, 10, 1.5, 1.5, "F");

  // Left label
  doc.setTextColor(C.primary[0], C.primary[1], C.primary[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TOTAL (" + records.length + " bills)", MX + 7, totalsY + 6.5);

  // Right-side totals — use fixed positions instead of fragile right-to-left math
  const rightItems = [
    { label: "Advance:", value: fmt(totalAdvance) },
    { label: "Paid:",    value: fmt(totalPaid) },
    { label: "Total / Expense:",   value: fmt(totalExpense) },
  ];

  // Measure and position from right edge
  let rx = pw - MX - 4;
  for (let i = rightItems.length - 1; i >= 0; i--) {
    const item = rightItems[i];

    // Value (right-aligned to rx)
    doc.setTextColor(C.dark[0], C.dark[1], C.dark[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(item.value, rx, totalsY + 6.5, { align: "right" });

    // Measure value width
    const valW = doc.getTextWidth(item.value);

    // Label (left of value, with small gap)
    doc.setTextColor(C.muted[0], C.muted[1], C.muted[2]);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    const lblW = doc.getTextWidth(item.label);
    doc.text(item.label, rx - valW - 3, totalsY + 6.5, { align: "right" });

    // Move left for next item
    rx -= valW + lblW + 14;
  }

  // ══════════════════════════════════════════════
  // SAVE
  // ══════════════════════════════════════════════
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = filters?.searchTerm
    ? "SRM_Accounts_" + filters.searchTerm + "_" + dateStr + ".pdf"
    : "SRM_Accounts_" + dateStr + ".pdf";
  doc.save(filename);
}
