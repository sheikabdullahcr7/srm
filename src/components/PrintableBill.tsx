"use client";

import { BillingRecord } from "@/types/billing";
import { parseDate } from "@/lib/date";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/* ────────── Print sizes ────────── */

type PrintSize = "80mm" | "58mm";

const SIZE_STORAGE_KEY = "srm-bill-print-size-v5";
const DEFAULT_SIZE: PrintSize = "80mm";

const PRINT_SIZES: { value: PrintSize; label: string; font: string }[] = [
  { value: "80mm", label: "80mm", font: "12pt" },
  { value: "58mm", label: "58mm", font: "9.5pt" },
];

function readStoredSize(): PrintSize {
  if (typeof window === "undefined") return DEFAULT_SIZE;
  try {
    const stored = window.localStorage.getItem(SIZE_STORAGE_KEY);
    return PRINT_SIZES.some((s) => s.value === stored) ? (stored as PrintSize) : DEFAULT_SIZE;
  } catch {
    return DEFAULT_SIZE;
  }
}

/* ────────── Formatting ────────── */

/** DD/MM/YYYY, or a dotted blank when the date is missing/unparseable. */
function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const date = parseDate(dateStr);
  if (!date) return "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Rupees and paise in the two receipt columns. */
function splitAmount(amount: number) {
  const value = Number(amount || 0);
  const rupees = Math.floor(Math.abs(value));
  const paise = Math.round((Math.abs(value) - rupees) * 100);
  return {
    rs: `${value < 0 ? "-" : ""}${rupees.toLocaleString("en-IN")}`,
    ps: paise === 100 ? "00" : String(paise).padStart(2, "0"),
  };
}

/* ────────── Receipt ────────── */

function DetailLine({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="rc-extra-line">
      <span className="rc-line-label">{label} :</span>
      <span className="rc-line-value">{value}</span>
    </div>
  );
}

function DatePair({ received, delivery }: { received?: string; delivery?: string }) {
  if (!received && !delivery) return null;
  return (
    <div className="rc-extra-line rc-extra-pair">
      {received && (
        <span className="rc-pair">
          <span className="rc-line-label">RECEIVED :</span>
          <span className="rc-line-value">{received}</span>
        </span>
      )}
      {delivery && (
        <span className="rc-pair">
          <span className="rc-line-label">DELIVERY :</span>
          <span className="rc-line-value">{delivery}</span>
        </span>
      )}
    </div>
  );
}

function AmountRow({
  label,
  amount,
  total,
  bold,
}: {
  label: string;
  amount: number;
  total?: boolean;
  bold?: boolean;
}) {
  const { rs, ps } = splitAmount(amount);
  if (total) {
    return (
      <div className="rc-grid rc-total-row">
        <span className="rc-total-left">
          <span className="rc-eoe">E &amp;OE</span>
          <span className="rc-total-label">{label}</span>
        </span>
        <div className="rc-amt">{rs}</div>
        <div className="rc-amt rc-paise">{ps}</div>
      </div>
    );
  }
  return (
    <div className={`rc-grid rc-item-row${bold ? " rc-item-bold" : ""}`}>
      <span className="rc-row-label">{label}</span>
      <div className="rc-amt">{rs}</div>
      <div className="rc-amt rc-paise">{ps}</div>
    </div>
  );
}

function Receipt({ record }: { record: BillingRecord }) {
  const refunded = Number(record.returnedAmount || 0);
  const showBalance = Number(record.balance || 0) !== 0 || refunded === 0;

  return (
    <div className="rc-copy">
      {/* Contact strip */}
      <div className="rc-top">
        <div className="rc-cell rc-shop-number">94434 88230</div>
        <div className="rc-doc-title">SERVICE BILL</div>
        <div className="rc-cell rc-cell-right rc-shop-number">82201 67722</div>
      </div>

      {/* Shop identity */}
      <div className="rc-brand">
        <div className="rc-name">SRM எலக்ட்ரானிக்ஸ்</div>
        <div className="rc-tagline">SRM சர்வீஸ் சென்டர்</div>
      </div>
      <div className="rc-address">
        சாந்தநாதபுரம் 7-ம் வீதி, புதுக்கோட்டை - 622 001.
      </div>

      {/* Bill number & date */}
      <div className="rc-meta">
        <div className="rc-meta-group">
          <span className="rc-meta-label">No.</span>
          <span className="rc-no-value">{record.billingName}</span>
        </div>
        <div className="rc-meta-group">
          <span className="rc-meta-label">Date :</span>
          <span className="rc-date-value">{formatDate(record.createdAt)}</span>
        </div>
      </div>

      {/* Customer */}
      <div className="rc-name-row">
        <span className="rc-name-label">Name</span>
        <span className="rc-name-value">{record.customerName}</span>
        {record.customerNumber && (
          <span className="rc-tel rc-tel-inline">
            <span className="rc-tel-icon" aria-label="Telephone">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </span>
            <span className="rc-tel-number">{record.customerNumber}</span>
          </span>
        )}
      </div>

      {/* Product heading with amount columns */}
      <div className="rc-grid rc-provider-row">
        <div className="rc-service-line">
          <span className="rc-service-label">PRODUCT</span>
          <span className="rc-service-value">
            {record.product}
            {record.category ? ` · ${record.category}` : ""}
          </span>
        </div>
        <div className="rc-head">Rs.</div>
        <div className="rc-head">Ps.</div>
      </div>

      <DetailLine label="IMEI" value={record.imeiNumber} />
      <DetailLine label="REQUEST" value={record.description} />
      <DetailLine label="TECHNICIAN" value={record.technician} />
      <DatePair
        received={record.startDate ? formatDate(record.startDate) : undefined}
        delivery={record.deliveryDate ? formatDate(record.deliveryDate) : undefined}
      />

      {/* Amounts */}
      <AmountRow label="SERVICE CHARGE" amount={record.totalAmount} />
      <AmountRow label="ADVANCE PAID" amount={record.advance} />
      {refunded > 0 && <AmountRow label="REFUNDED" amount={refunded} />}
      {showBalance && <AmountRow label="BALANCE DUE" amount={record.balance} total />}

      {/* Footer note: two lines, the warning ending beside the hours */}
      <div className="rc-footer">
        <div className="rc-footer-line">30 நாட்களுக்குள் டெலிவரி வாங்காவிட்டால்</div>
        <div className="rc-footer-line">
          நிர்வாகம் பொறுப்பல்ல.{"  "}நேரம் : 10-30 A.M. to 7-00 P.M.
        </div>
      </div>
    </div>
  );
}

/* ────────── Stylesheet ────────── */

function receiptCss(size: PrintSize, fontSize: string, pageHeightMm: number | null) {
  return `
  .receipt-stage {
    display: flex;
    justify-content: center;
    padding: 0;
  }

  .rc-sheet {
    --rc-ink: #000;
    width: ${size};
    max-width: 100%;
    background: #fff;
    color: var(--rc-ink);
    font-family: "Noto Sans Tamil", Latha, "Nirmala UI", Arial, sans-serif;
    font-size: ${fontSize};
    line-height: 1.2;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .rc-sheet[data-print="screen"] { box-shadow: 0 8px 24px rgba(15, 23, 42, 0.35); }
  .rc-copy {
    --rc-rs: 10mm;
    --rc-ps: 6.5mm;
    border: 0.45mm solid var(--rc-ink);
    background: #fff;
    color: var(--rc-ink);
    break-inside: avoid;
  }
  .rc-copy + .rc-copy { margin-top: 4mm; }

  .rc-top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 0.8mm;
    padding: 1mm 1.3mm 0.9mm;
    border-bottom: 0.3mm solid var(--rc-ink);
  }
  .rc-cell {
    font-size: 0.56em;
    font-weight: 800;
    line-height: 1.05;
    white-space: nowrap;
    letter-spacing: -0.01em;
  }
  .rc-cell.rc-shop-number {
    font-size: 0.86em;
    font-weight: 900;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
  }
  .rc-cell-right { text-align: right; }
  .rc-doc-title {
    font-size: 0.66em;
    font-weight: 800;
    letter-spacing: 0.02em;
    text-align: center;
    white-space: nowrap;
    border-bottom: 0.25mm solid var(--rc-ink);
    padding-bottom: 0.15mm;
    line-height: 1.1;
  }

  .rc-brand { padding: 1.1mm 0.8mm 0.9mm; text-align: center; }
  .rc-tagline { font-size: 0.64em; font-weight: 700; line-height: 1.15; }
  .rc-name {
    font-size: 1.58em;
    font-weight: 800;
    letter-spacing: -0.015em;
    line-height: 1.06;
    margin-top: 0.2mm;
    white-space: nowrap;
  }
  .rc-address {
    text-align: center;
    font-weight: 700;
    font-size: 0.62em;
    line-height: 1.28;
    letter-spacing: 0.005em;
    padding: 0.9mm 1.2mm;
    border-top: 0.3mm solid var(--rc-ink);
  }

  .rc-meta {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 2mm;
    padding: 1mm 1.4mm 0.8mm;
    border-bottom: 0.3mm solid var(--rc-ink);
  }
  .rc-meta-group {
    display: flex;
    align-items: baseline;
    gap: 0.8mm;
    min-width: 0;
  }
  .rc-meta-group:last-child { justify-content: flex-end; }
  .rc-meta-label { font-size: 0.66em; font-weight: 700; white-space: nowrap; }
  .rc-no-value {
    font-size: 1.2em;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    padding: 0.2mm 0.8mm 0.5mm;
    min-width: 18mm;
    font-variant-numeric: tabular-nums;
  }
  .rc-date-value, .rc-no-value { border-bottom: 0.25mm dotted var(--rc-ink); }
  .rc-date-value {
    font-size: 0.76em;
    font-weight: 700;
    line-height: 1.1;
    padding: 0 0.6mm 0.5mm;
    min-width: 20mm;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .rc-name-row {
    display: flex;
    align-items: flex-end;
    gap: 1mm;
    padding: 0.9mm 1.4mm 0.6mm;
    border-bottom: 0.3mm solid var(--rc-ink);
  }
  .rc-name-label { font-size: 0.78em; font-weight: 800; white-space: nowrap; }
  .rc-name-value {
    flex: 1 1 0%;
    min-width: 0;
    min-height: 4.6mm;
    font-size: 1.2em;
    font-weight: 800;
    line-height: 1.1;
    padding: 0 0.6mm 0.4mm;
    border-bottom: 0.25mm dotted var(--rc-ink);
    overflow-wrap: anywhere;
  }

  .rc-extra-line {
    padding: 0.8mm 1.4mm;
    font-size: 0.84em;
    font-weight: 700;
    line-height: 1.25;
    border-bottom: 0.25mm solid var(--rc-ink);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .rc-line-label {
    font-size: 0.95em;
    font-weight: 800;
    letter-spacing: 0.02em;
    margin-right: 1.2mm;
  }
  .rc-line-value { font-weight: 800; }

  /* RECEIVED and DELIVERY share one row */
  .rc-extra-pair {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 2mm;
    white-space: nowrap;
  }
  .rc-pair {
    display: inline-flex;
    align-items: baseline;
    gap: 1mm;
    min-width: 0;
  }
  .rc-extra-pair .rc-line-label { margin-right: 0; }

  .rc-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--rc-rs) var(--rc-ps);
    align-items: stretch;
    border-bottom: 0.3mm solid var(--rc-ink);
  }
  .rc-grid > * + * { border-left: 0.3mm solid var(--rc-ink); }

  .rc-provider-row { min-height: 7mm; }
  .rc-service-line {
    display: flex;
    align-items: baseline;
    gap: 1.2mm;
    min-width: 0;
    padding: 0.75mm 0.8mm;
  }
  .rc-service-label {
    font-size: 0.72em;
    font-weight: 900;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .rc-service-value {
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 0.78em;
    font-weight: 800;
    line-height: 1.15;
    text-transform: uppercase;
  }
  .rc-head {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.62em;
    font-weight: 800;
    line-height: 1;
  }

  .rc-item-row { min-height: 6mm; }
  .rc-row-label {
    display: flex;
    align-items: center;
    padding: 0.9mm 1.1mm;
    font-size: 0.72em;
    font-weight: 900;
    line-height: 1;
    letter-spacing: 0.01em;
  }
  .rc-item-bold .rc-row-label { font-weight: 900; }
  .rc-amt {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
    padding: 0.6mm 0.5mm;
    font-size: 0.88em;
    font-weight: 800;
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .rc-paise {
    justify-content: center;
    padding-left: 0.25mm;
    padding-right: 0.25mm;
    font-size: 0.82em;
  }

  .rc-tel-row { min-height: 6mm; }
  .rc-tel {
    display: flex;
    align-items: center;
    gap: 1.2mm;
    padding: 0.7mm 1.1mm;
  }
  .rc-tel-number {
    font-size: 0.86em;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.015em;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .rc-tel-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4.2mm;
    height: 4.2mm;
    border: 0.3mm solid var(--rc-ink);
    border-radius: 50%;
    flex: 0 0 auto;
  }
  .rc-tel-icon svg { width: 2.7mm; height: 2.7mm; }
  /* Phone sits on the Name row */
  .rc-tel-inline {
    flex: 0 0 auto;
    gap: 0.9mm;
    padding: 0 0.6mm 0.4mm;
  }

  .rc-total-row { min-height: 7mm; border-bottom: 0; }
  .rc-total-left {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5mm;
    padding: 0.9mm 1.2mm;
  }
  .rc-eoe { font-size: 0.55em; font-weight: 700; white-space: nowrap; }
  .rc-total-label {
    font-size: 0.82em;
    font-weight: 800;
    white-space: nowrap;
    letter-spacing: 0.01em;
  }
  .rc-total-row .rc-amt {
    font-size: 0.86em;
    font-weight: 900;
    letter-spacing: -0.02em;
  }

  .rc-footer {
    text-align: center;
    font-size: 0.58em;
    font-weight: 700;
    line-height: 1.3;
    padding: 0.9mm 0.6mm;
    white-space: pre-line;
    border-top: 0.3mm solid var(--rc-ink);
  }

  /* 58mm roll: narrower amount columns and smaller type inside the same form */
  .rc-sheet[data-size="58mm"] .rc-copy { --rc-rs: 8mm; --rc-ps: 5mm; }
  .rc-sheet[data-size="58mm"] .rc-cell { font-size: 0.42em; letter-spacing: -0.04em; }
  .rc-sheet[data-size="58mm"] .rc-cell.rc-shop-number { font-size: 0.52em; }
  .rc-sheet[data-size="58mm"] .rc-doc-title { font-size: 0.46em; }
  .rc-sheet[data-size="58mm"] .rc-name { font-size: 1.06em; }
  .rc-sheet[data-size="58mm"] .rc-tagline { font-size: 0.52em; }
  .rc-sheet[data-size="58mm"] .rc-name-value { font-size: 1.02em; }
  .rc-sheet[data-size="58mm"] .rc-extra-line { font-size: 0.72em; }
  .rc-sheet[data-size="58mm"] .rc-address { font-size: 0.47em; }
  .rc-sheet[data-size="58mm"] .rc-meta { gap: 1mm; padding-left: 1mm; padding-right: 1mm; }
  .rc-sheet[data-size="58mm"] .rc-no-value { font-size: 0.78em; min-width: 0; }
  .rc-sheet[data-size="58mm"] .rc-date-value { font-size: 0.5em; min-width: 0; }
  .rc-sheet[data-size="58mm"] .rc-service-value { font-size: 0.66em; }
  .rc-sheet[data-size="58mm"] .rc-amt { font-size: 0.7em; padding-left: 0.35mm; padding-right: 0.35mm; }
  .rc-sheet[data-size="58mm"] .rc-service-label { font-size: 0.6em; }
  .rc-sheet[data-size="58mm"] .rc-row-label {
    font-size: 0.6em;
    padding-left: 0.7mm;
    padding-right: 0.5mm;
  }
  .rc-sheet[data-size="58mm"] .rc-tel-number { font-size: 0.7em; }
  .rc-sheet[data-size="58mm"] .rc-total-label { font-size: 0.64em; }
  .rc-sheet[data-size="58mm"] .rc-total-row .rc-amt { font-size: 0.74em; }
  .rc-sheet[data-size="58mm"] .rc-footer { font-size: 0.54em; }

  /* ── Print ── */
  @media print {
    /* Page height follows the receipt itself (like the reference receipt),
       so a short bill does not print on a long 297mm page. */
    @page {
      ${pageHeightMm ? `size: ${size} ${pageHeightMm}mm;` : ""}
      margin: 0;
    }

    html,
    body {
      margin: 0 !important;
      padding: 0 !important;
      height: auto !important;
      min-height: 0 !important;
      background: #fff !important;
    }

    body > * { display: none !important; }

    #print-bill-root {
      display: block !important;
      position: static !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
    }

    #print-bill-root > div {
      position: static !important;
      display: block !important;
      padding: 0 !important;
      background: none !important;
      backdrop-filter: none !important;
    }

    /* The preview card's scroll box must not clip the sheet on paper. */
    .receipt-card {
      max-height: none !important;
      overflow: visible !important;
      padding: 0 !important;
      background: #fff !important;
      box-shadow: none !important;
      border-radius: 0 !important;
    }

    .receipt-stage { display: block !important; }

    .rc-sheet {
      width: ${size} !important;
      max-width: none !important;
      font-size: ${fontSize} !important;
      margin: 0 !important;
      color: #000 !important;
      box-shadow: none !important;
      break-after: avoid;
      page-break-after: avoid;
    }
    .rc-copy {
      border-color: #000 !important;
      margin: 0 !important;
    }
    .rc-copy + .rc-copy { break-before: page; margin-top: 0 !important; }
    .rc-footer, .rc-address { background: #fff !important; color: #000 !important; }

    .no-print { display: none !important; }
  }
`;
}

/* ────────── Print document ────────── */

/**
 * Print only the bill. The receipt goes into its own offscreen document, so no
 * app chrome (overlay, buttons, page background) can spill onto the paper and
 * produce extra sheets.
 */
function printReceipt(sheet: HTMLElement, css: string) {
  const markup = sheet.outerHTML.replace('data-print="screen"', 'data-print="print"');

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:420px;height:900px;border:0;";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }

  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Bill</title>` +
      `<style>${css}</style></head><body>` +
      `<div id="print-bill-root"><div class="receipt-stage">${markup}</div></div>` +
      `</body></html>`
  );
  doc.close();

  const run = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      /* printing unavailable */
    }
    setTimeout(() => frame.remove(), 2000);
  };

  const fonts = doc.fonts?.ready;
  if (fonts) fonts.then(() => setTimeout(run, 80)).catch(() => setTimeout(run, 80));
  else setTimeout(run, 150);
}

/* ────────── Modal ────────── */

interface Props {
  record: BillingRecord;
  onClose: () => void;
}

export function PrintBillModal({ record, onClose }: Props) {
  const [size, setSize] = useState<PrintSize>(readStoredSize);
  const font = PRINT_SIZES.find((s) => s.value === size)?.font ?? "12pt";
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [pageHeightMm, setPageHeightMm] = useState<number | null>(null);

  /* Size the printed page to the receipt, so paper ends with the bill. */
  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      const el = sheetRef.current;
      if (cancelled || !el) return;
      const px = el.getBoundingClientRect().height;
      if (!px) return;
      /* +3mm: keeps font/rounding differences from spilling onto a second sheet. */
      setPageHeightMm(Math.ceil((px * 25.4) / 96) + 3);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [size, record]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIZE_STORAGE_KEY, size);
    } catch {
      /* ignore unavailable storage */
    }
  }, [size]);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4"
        onClick={onClose}
      >
        <div
          className="receipt-card bg-slate-100 rounded-xl shadow-2xl max-h-[88vh] overflow-auto p-3 sm:p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="receipt-stage">
            <div className="rc-sheet" data-print="screen" data-size={size} ref={sheetRef}>
              <Receipt record={record} />
            </div>
          </div>
        </div>
      </div>

      <div className="no-print fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 px-2 w-full max-w-2xl">
        <p className="text-[11px] leading-snug text-center text-white bg-black/70 rounded-lg px-3 py-1.5 max-w-md">
          Pick paper <span className="font-semibold">Roll {size}</span>, Margins{" "}
          <span className="font-semibold">None</span>, Headers &amp; footers{" "}
          <span className="font-semibold">off</span>, Scale{" "}
          <span className="font-semibold">100%</span>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center bg-white rounded-full shadow-lg border p-1">
            {PRINT_SIZES.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSize(opt.value)}
                aria-pressed={size === opt.value}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
                  size === opt.value
                    ? "bg-[#1a1a6e] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              const sheet = sheetRef.current;
              if (sheet) printReceipt(sheet, receiptCss(size, font, pageHeightMm));
            }}
            className="bg-[#1a1a6e] text-white px-8 py-3 rounded-full font-semibold shadow-lg hover:bg-[#2525a0] transition text-base"
          >
            Print
          </button>
          <button
            onClick={onClose}
            className="bg-white text-gray-700 px-6 py-3 rounded-full font-semibold shadow-lg hover:bg-gray-100 transition border text-base"
          >
            Close
          </button>
        </div>
      </div>

      <style>{receiptCss(size, font, pageHeightMm)}</style>
    </>
  );
}

/* ────────── Persistent root: create once, re-render on each call ────────── */

let _root: HTMLDivElement | null = null;
let _reactRoot: ReturnType<typeof import("react-dom/client").createRoot> | null = null;
let _pendingLoad: Promise<void> | null = null;

function handleClose() {
  if (_reactRoot) {
    _reactRoot.unmount();
    _reactRoot = null;
  }
}

export function printBill(record: BillingRecord) {
  if (!_root) {
    _root = document.createElement("div");
    _root.id = "print-bill-root";
    document.body.appendChild(_root);
  }

  if (_reactRoot) {
    _reactRoot.render(<PrintBillModal record={record} onClose={handleClose} />);
    return;
  }

  if (!_pendingLoad) {
    _pendingLoad = import("react-dom/client").then(({ createRoot }) => {
      if (!_root) return;
      _reactRoot = createRoot(_root);
      _reactRoot.render(<PrintBillModal record={record} onClose={handleClose} />);
      _pendingLoad = null;
    });
  }
}
