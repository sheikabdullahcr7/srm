"use client";

import { BillingRecord } from "@/types/billing";
import { useEffect, useState } from "react";

function formatDate(dateStr: string) {
  if (!dateStr) return "......................";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
}

/* ────────── Print formats ────────── */

type RollMode = "roll58" | "roll80" | "roll100";
type PrintMode = RollMode | "a6";

/* v3: v2 defaulted every terminal to 58mm, but the shop prints 80mm rolls,
   100mm labels and A6 bills — so 80mm is the default now and the chosen roll
   length is remembered per format (a 297mm length must never leak into a
   152mm label job). */
const MODE_STORAGE_KEY = "srm-bill-print-mode-v3";
const LENGTH_STORAGE_KEY = "srm-bill-print-lengths-v1";
const DEFAULT_MODE: PrintMode = "roll80";

const PRINT_MODES: { value: PrintMode; label: string }[] = [
  { value: "roll80", label: "80mm" },
  { value: "roll100", label: "100mm" },
  { value: "a6", label: "A6 Bill" },
  { value: "roll58", label: "58mm" },
];

/** Page height in mm chosen for each format ("auto" = let the dialog decide). */
type LengthMap = Record<PrintMode, string>;

/**
 * Every width-dependent value for the roll receipt lives here, so adding another
 * paper size is a single entry — no CSS edits.
 *
 * `paper`   page box width = the width of a paper form the installed driver
 *           really offers, so Chromium prints at 100% instead of rescaling.
 * `content` width the driver can put ink on. A thermal head cannot reach the
 *           outer millimetres of the roll and quietly drops anything drawn
 *           there, so the receipt is sized to `content` and pushed in by
 *           `inset` — slack on both edges instead of a clipped edge.
 * `inset`   left offset of the receipt on the paper. It is deliberately NOT
 *           centred: a centre offset combined with the driver's own margin is
 *           what cut the right edge before.
 *
 * The numbers come from the printers' own drivers:
 *   EPSON TM-T82X (EA6MDLTMT203.GPD, 73080 units = 1in)
 *     58mm form → 58.00mm paper, 52.55mm printable starting 2.50mm in
 *     80mm form → 80.00mm paper, 72.24mm printable starting 3.81mm in
 *   TSC TE244 (4in media = 101.6mm labels, 104mm print head)
 */
interface RollSpec {
  paper: string;
  content: string;
  inset: string;
  label: string;
  body: string;
  shop: string;
  pad: string;
  /** page heights offered for this format; the first entry is the default */
  lengths: string[];
  /** what to pick in the print dialog for this format */
  paperHint: string;
}

const ROLL_SPEC: Record<RollMode, RollSpec> = {
  roll58: {
    paper: "58",
    content: "51", // 52.55mm printable → 0.5mm slack on each edge
    inset: "3.5",
    label: "15mm",
    body: "7.5pt",
    shop: "11pt",
    pad: "1.5mm 1mm 3mm",
    lengths: ["297", "210", "auto"],
    paperHint: "Roll Paper 58 × 297 mm",
  },
  roll80: {
    paper: "80",
    content: "71", // 72.24mm printable → 0.55mm slack on each edge
    inset: "4.5",
    label: "20mm",
    body: "10.5pt",
    shop: "12.5pt",
    pad: "2.5mm 1.5mm 4mm",
    lengths: ["297", "210", "auto"],
    paperHint: "Roll Paper 80 × 297 mm",
  },
  roll100: {
    paper: "100",
    content: "90", // 5mm slack each side on a 101.6mm / 104mm label
    inset: "5",
    label: "26mm",
    body: "9.5pt",
    shop: "14pt",
    pad: "3mm 2mm 5mm",
    lengths: ["152", "auto"],
    paperHint: "4 × 6 in label (102 × 152 mm)",
  },
};

function isRollMode(mode: PrintMode): mode is RollMode {
  return mode === "roll58" || mode === "roll80" || mode === "roll100";
}

/** Page heights the current format is allowed to print at. */
function modeLengths(mode: PrintMode): string[] {
  return isRollMode(mode) ? ROLL_SPEC[mode].lengths : ["148"];
}

function defaultLengths(): LengthMap {
  return {
    roll58: ROLL_SPEC.roll58.lengths[0],
    roll80: ROLL_SPEC.roll80.lengths[0],
    roll100: ROLL_SPEC.roll100.lengths[0],
    a6: "148",
  };
}

function readStoredMode(): PrintMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(MODE_STORAGE_KEY);
  } catch {
    return DEFAULT_MODE;
  }
  return PRINT_MODES.some((m) => m.value === stored) ? (stored as PrintMode) : DEFAULT_MODE;
}

/** Stored lengths are per format and validated, so a stale value can never be
 *  sent to a printer that does not have that paper form loaded. */
function readStoredLengths(): LengthMap {
  const lengths = defaultLengths();
  if (typeof window === "undefined") return lengths;
  try {
    const raw = window.localStorage.getItem(LENGTH_STORAGE_KEY);
    if (!raw) return lengths;
    const stored = JSON.parse(raw) as Partial<LengthMap>;
    (Object.keys(lengths) as PrintMode[]).forEach((mode) => {
      const value = stored[mode];
      if (typeof value === "string" && modeLengths(mode).includes(value)) lengths[mode] = value;
    });
  } catch {
    /* ignore unreadable/invalid storage */
  }
  return lengths;
}

/* ────────── Roll receipt (58mm / 80mm / 100mm) ────────── */

function ReceiptRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="roll-row">
      <span className="roll-k">{label}</span>
      <span className="roll-colon">:</span>
      <span className="roll-v">{value || "-"}</span>
    </div>
  );
}

function ReceiptAmount({
  label,
  value,
  balance,
}: {
  label: string;
  value: string;
  balance?: boolean;
}) {
  return (
    <div className={`roll-row roll-amt${balance ? " roll-balance" : ""}`}>
      <span className="roll-k">{label}</span>
      <span className="roll-colon">:</span>
      <span className="roll-v">{value}</span>
    </div>
  );
}

function RollReceipt({ record }: { record: BillingRecord }) {
  const refunded = Number(record.returnedAmount || 0);

  return (
    <div className="receipt-roll">
      {/* Header */}
      <div className="roll-center roll-shop">SRM ELECTRONICS</div>
      <div className="roll-center roll-tamil roll-addr">
        சாந்தநாதபுரம் 7-ம் வீதி,
        <br />
        புதுக்கோட்டை - 622 001.
      </div>
      <div className="roll-center roll-sub">SRM சர்வீஸ் சென்டர்</div>
      <div className="roll-center roll-cell">Cell : 8220167722 / 94434 88230</div>

      <div className="roll-sep" />

      {/* Serial & date */}
      <div className="roll-row">
        <span className="roll-k">Bill No</span>
        <span className="roll-colon">:</span>
        <span className="roll-v roll-bold">{record.billingName}</span>
      </div>
      <ReceiptRow label="Date" value={formatDate(record.createdAt)} />

      <div className="roll-sep" />

      {/* Job details */}
      <ReceiptRow label="Customer" value={record.customerName} />
      <ReceiptRow label="Phone" value={record.customerNumber} />
      <ReceiptRow label="Product" value={record.product} />
      {record.category === "Mobile" && record.imeiNumber && (
        <ReceiptRow label="IMEI" value={record.imeiNumber} />
      )}
      <ReceiptRow label="Desc" value={record.description} />
      {record.technician && <ReceiptRow label="Technician" value={record.technician} />}
      <ReceiptRow label="Start" value={formatDate(record.startDate)} />
      {record.deliveryDate && <ReceiptRow label="Delivery" value={formatDate(record.deliveryDate)} />}

      <div className="roll-sep" />

      {/* Amounts */}
      <ReceiptAmount label="Total" value={formatCurrency(record.totalAmount)} />
      <ReceiptAmount label="Advance" value={formatCurrency(record.advance)} />
      <ReceiptAmount label="Balance" value={formatCurrency(record.balance)} balance />
      {refunded > 0 && <ReceiptAmount label="Refunded" value={formatCurrency(refunded)} />}

      <div className="roll-sep" />

      {/* Footer */}
      <div className="roll-center roll-bold">நேரம் : 10-30 A.M. to 7-00 P.M.</div>
      <div className="roll-center roll-tamil roll-footer-tamil">
        கண்டிப்பாக 30 நாட்களுக்குள் டெலிவரி
        <br />
        வாங்காவிட்டால் நிர்வாகம் பொறுப்பல்ல.
      </div>
    </div>
  );
}

/**
 * Roll receipt stylesheet. Built from the paper spec so the on-screen preview
 * and the print rules always agree on the width.
 */
function rollCss(mode: RollMode, paperLength: string) {
  const spec = ROLL_SPEC[mode];
  // Chromium drops an invalid `@page { size: 58mm auto }` outright (leaving the
  // driver default), so "auto" omits the descriptor and lets the paper picked in
  // the print dialog drive the page box while the height follows the content.
  const pageRule =
    paperLength === "auto"
      ? "      /* page size comes from the printer's paper selection */\n      margin: 0;"
      : `      size: ${spec.paper}mm ${paperLength}mm;\n      margin: 0;`;
  return `
  /* ── On-screen receipt preview (matches the printed output) ── */
  @media screen {
    .roll-wrap {
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
      max-height: 90vh;
      overflow-y: auto;
    }
  }

  .receipt-roll {
    width: ${spec.content}mm;
    max-width: ${spec.content}mm;
    box-sizing: border-box;
    background: #fff;
    color: #000;
    font-family: "Courier New", ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: ${spec.body};
    line-height: 1.4;
    padding: ${spec.pad};
  }
  .receipt-roll .roll-center { text-align: center; }
  .receipt-roll .roll-bold { font-weight: 700; }
  .receipt-roll .roll-shop {
    font-size: ${spec.shop};
    font-weight: 900;
    letter-spacing: 0.3px;
  }
  .receipt-roll .roll-sub {
    font-family: "Noto Sans Tamil", "Nirmala UI", sans-serif;
    font-size: ${spec.body};
    font-weight: 700;
    margin-top: 1mm;
  }
  .receipt-roll .roll-tamil {
    font-family: "Noto Sans Tamil", "Nirmala UI", sans-serif;
    font-size: calc(${spec.body} - 0.5pt);
    line-height: 1.5;
  }
  .receipt-roll .roll-addr { margin-top: 1mm; }
  .receipt-roll .roll-cell { margin-top: 1mm; font-size: calc(${spec.body} - 0.5pt); }
  .receipt-roll .roll-footer-tamil { margin-top: 0.6mm; }
  .receipt-roll .roll-sep { border-top: 1px dashed #000; margin: 1.6mm 0; }
  .receipt-roll .roll-row { display: flex; align-items: flex-start; }
  .receipt-roll .roll-k { flex: 0 0 ${spec.label}; }
  .receipt-roll .roll-colon { flex: 0 0 3mm; }
  .receipt-roll .roll-v { flex: 1 1 auto; min-width: 0; word-break: break-word; }
  .receipt-roll .roll-amt .roll-v { text-align: right; font-weight: 700; }
  .receipt-roll .roll-balance { font-size: calc(${spec.body} + 2pt); font-weight: 900; }

  /* ── Print: one receipt per page, sized to the printable width ── */
  @media print {
    @page {
${pageRule}
    }

    /* Reset the document box: any inherited margin/padding/min-height shifts
       the receipt off the paper edge and is the usual source of a trailing
       blank page. */
    html,
    body {
      margin: 0 !important;
      padding: 0 !important;
      height: auto !important;
      min-height: 0 !important;
      background: #fff !important;
    }

    /* Hide everything in body except our print root */
    body > * {
      display: none !important;
    }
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

    /* Flatten the overlay (it is only a screen positioning context) */
    #print-bill-root > div {
      position: static !important;
      display: block !important;
      padding: 0 !important;
      background: none !important;
      backdrop-filter: none !important;
    }

    .roll-wrap {
      width: auto !important;
      max-width: none !important;
      max-height: none !important;
      overflow: visible !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      background: transparent !important;
    }

    /* The receipt is pinned ${spec.inset}mm from the paper's left edge and sized to the
       printable width, so the driver's unprintable strip eats blank paper — never
       ink. Nothing is centred and nothing is clipped, and the height stays auto
       so a long bill flows onto the next page instead of losing its last lines. */
    .receipt-roll {
      width: ${spec.content}mm !important;
      max-width: ${spec.content}mm !important;
      margin: 0 0 0 ${spec.inset}mm !important;
      box-shadow: none !important;
      border: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    /* The button bar is a direct child of the print root, so it needs higher
       specificity than the '#print-bill-root > div' flatten rule above. */
    #print-bill-root > .no-print,
    .no-print {
      display: none !important;
    }
  }
`;
}

/* ────────── Inline modal ────────── */

interface Props {
  record: BillingRecord;
  onClose: () => void;
}

export function PrintBillModal({ record, onClose }: Props) {
  const [mode, setMode] = useState<PrintMode>(readStoredMode);
  const [lengths, setLengths] = useState<LengthMap>(readStoredLengths);
  const paperLength = lengths[mode];

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      /* ignore unavailable storage */
    }
  }, [mode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LENGTH_STORAGE_KEY, JSON.stringify(lengths));
    } catch {
      /* ignore unavailable storage */
    }
  }, [lengths]);

  const handlePrint = () => {
    window.print();
  };

  const setPaperLength = (value: string) => {
    setLengths((prev) => ({ ...prev, [mode]: value }));
  };

  const lengthOptions = modeLengths(mode);

  return (
    <>
      {/* ── Overlay ── */}
      <div
        className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        onClick={onClose}
      >
        {isRollMode(mode) ? (
          <div className="roll-wrap" onClick={(e) => e.stopPropagation()}>
            <RollReceipt record={record} />
          </div>
        ) : (
          /* ── Bill card (A6) ── */
          <div
            className="bill-print-card bg-white rounded-lg shadow-2xl max-w-[700px] w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header contacts */}
            <div className="bill-header flex justify-between text-sm font-semibold text-[#1a1a6e] px-8 pt-5">
              <span>Cell : 8220167722</span>
              <span>Cell : 94434 88230</span>
            </div>

            {/* Title */}
            <div className="bill-title bg-[#1a1a6e] text-white text-center py-2 px-5 text-2xl font-black tracking-widest mt-2">
              SRM Electronics
            </div>

            {/* Address Tamil */}
            <p className="bill-address-tamil text-center text-sm text-[#1a1a6e] mt-2 leading-relaxed font-['Noto_Sans_Tamil',sans-serif]">
              சாந்தநாதபுரம் 7-ம் வீதி, புதுக்கோட்டை - 622 001.
            </p>

            {/* Address English */}
            <p className="bill-address-en text-center text-sm font-bold text-[#1a1a6e] mb-4">
              SRM சர்வீஸ் சென்டர்
            </p>

            {/* Serial & Date */}
            <div className="bill-serial flex justify-between items-center mx-8 mb-4 text-sm font-semibold text-[#1a1a6e]">
              <span>S.No. <span className="font-black text-base">{record.billingName}</span></span>
              <span>Date : {formatDate(record.createdAt)}</span>
            </div>

            {/* Fields */}
            <div className="bill-fields mx-8 mb-5">
              <BillField label="Customer Name" value={record.customerName} />
              <BillField label="Phone Number" value={record.customerNumber} />
              <BillField label="Product Name" value={record.product} />
              {record.category === "Mobile" && record.imeiNumber && (
                <BillField label="IMEI Number" value={record.imeiNumber} />
              )}
              <BillField label="Product Description" value={record.description} />
              {record.technician && <BillField label="Technician" value={record.technician} />}
              <BillField label="Start Date" value={formatDate(record.startDate)} />
              {record.deliveryDate && <BillField label="Delivery Date" value={formatDate(record.deliveryDate)} />}
              <BillField label="Total / Expense" value={formatCurrency(record.totalAmount)} bold />
              <BillField label="Advance" value={formatCurrency(record.advance)} bold />
              <BillField label="Balance" value={formatCurrency(record.balance)} bold />
              {Number(record.returnedAmount || 0) > 0 && (
                <BillField label="Refunded" value={formatCurrency(record.returnedAmount || 0)} />
              )}
            </div>

            {/* Divider */}
            <hr className="bill-divider border-t-2 border-[#1a1a6e] mx-8 mb-2" />

            {/* Footer */}
            <div className="bill-footer text-center text-sm text-[#1a1a6e] leading-relaxed pb-5 px-8 pt-2">
              <p className="bill-footer-time font-bold mb-2">நேரம் : 10-30 A.M. to 7-00 P.M.</p>
              <p className="bill-footer-tamil font-['Noto_Sans_Tamil',sans-serif] text-[13px] leading-loose">
                கண்டிப்பாக 30 நாட்களுக்குள் டெலிவரி<br />
                வாங்காவிட்டால் நிர்வாகம் பொறுப்பல்ல.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Print buttons ── */}
      <div className="no-print fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 px-2 w-full max-w-2xl">
        <p className="text-[11px] leading-snug text-center text-white bg-black/70 rounded-lg px-3 py-1.5 max-w-md">
          {isRollMode(mode) ? (
            <>
              Pick paper <span className="font-semibold">{ROLL_SPEC[mode].paperHint}</span>, Margins{" "}
              <span className="font-semibold">None</span>, Headers &amp; footers{" "}
              <span className="font-semibold">off</span>, Scale{" "}
              <span className="font-semibold">100%</span>. The receipt is printed{" "}
              {ROLL_SPEC[mode].content}mm wide, {ROLL_SPEC[mode].inset}mm in from the paper edge,
              so the outer strip stays blank instead of being cut.
            </>
          ) : (
            <>
              Pick paper <span className="font-semibold">A6 (105 × 148 mm)</span>, Margins{" "}
              <span className="font-semibold">None</span>, Headers &amp; footers{" "}
              <span className="font-semibold">off</span>, Scale{" "}
              <span className="font-semibold">100%</span> and Background graphics{" "}
              <span className="font-semibold">on</span> (the navy header needs it). The card sits
              5.5mm in from every edge.
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center bg-white rounded-full shadow-lg border p-1">
            {PRINT_MODES.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setMode(opt.value)}
                aria-pressed={mode === opt.value}
                className={`px-3.5 py-2 rounded-full text-sm font-semibold transition ${
                  mode === opt.value
                    ? "bg-[#1a1a6e] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {isRollMode(mode) && lengthOptions.length > 1 && (
            <label className="flex items-center gap-2 bg-white rounded-full shadow-lg border px-4 py-2 text-sm font-semibold text-gray-600">
              Length
              <select
                value={paperLength}
                onChange={(e) => setPaperLength(e.target.value)}
                className="bg-transparent font-semibold text-[#1a1a6e] outline-none"
              >
                {lengthOptions.map((len) => (
                  <option key={len} value={len}>
                    {len === "auto" ? "Auto (dialog paper)" : `${len} mm`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            onClick={handlePrint}
            className="bg-[#1a1a6e] text-white px-8 py-3 rounded-full font-semibold shadow-lg hover:bg-[#2525a0] transition text-base"
          >
            🖨️ Print
          </button>
          <button
            onClick={onClose}
            className="bg-white text-gray-700 px-6 py-3 rounded-full font-semibold shadow-lg hover:bg-gray-100 transition border text-base"
          >
            ✕ Close
          </button>
        </div>
      </div>

      {isRollMode(mode) ? (
        <style>{rollCss(mode, paperLength)}</style>
      ) : (
        <style>{A6_PRINT_CSS}</style>
      )}
    </>
  );
}

/* ── Single field row (A6 bill) ── */
function BillField({
  label,
  value,
  bold,
}: {
  label: string;
  value?: string;
  bold?: boolean;
}) {
  return (
    <div className="bill-field flex items-center text-[15px] text-[#1a1a6e]">
      <span className={`bill-field-label min-w-[165px] shrink-0 ${bold ? "font-bold" : "font-semibold"}`}>
        {label}
      </span>
      <span className="font-bold mx-2">:</span>
      <span
        className={`bill-field-value flex-1 border-b-2 border-dotted border-[#1a1a6e] pl-1 min-h-[20px] ${
          bold ? "font-bold text-[15px]" : ""
        }`}
      >
        {value || "......................"}
      </span>
    </div>
  );
}

const A6_PRINT_CSS = `
  @media print {
    @page {
      size: 105mm 148mm;
      margin: 0;
    }

    /* Reset the document box so no inherited margin/min-height can push the card
       onto a second, blank page. */
    html,
    body {
      margin: 0 !important;
      padding: 0 !important;
      height: auto !important;
      min-height: 0 !important;
      background: #fff !important;
    }

    /* Hide everything in body except our print root */
    body > * {
      display: none !important;
    }
    #print-bill-root {
      display: block !important;
      position: static !important;
      width: 105mm !important;
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
    }

    /* The overlay is just positioning context — flatten it */
    #print-bill-root > div {
      position: static !important;
      background: none !important;
      backdrop-filter: none !important;
      width: 100% !important;
      height: auto !important;
      display: block !important;
      padding: 0 !important;
    }

    /* A6 is 105 x 148mm. The card is 94mm wide starting 5.5mm in from the left
       edge, and its height is auto: a fixed 105 x 148mm box with overflow:hidden
       (the old rules) is what cropped the border and the footer. The narrower
       card also survives printing on the driver's 100 x 148mm postcard form or
       on a 102mm label without losing an edge. */
    .bill-print-card {
      position: static !important;
      width: 94mm !important;
      max-width: 94mm !important;
      height: auto !important;
      max-height: none !important;
      overflow: visible !important;
      margin: 6mm 0 0 5.5mm !important;
      padding: 0 !important;
      display: block !important;
      box-shadow: none !important;
      border: 1px solid #1a1a6e !important;
      border-radius: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .bill-header {
      padding: 1.6mm 1.2mm 0 !important;
    }
    .bill-header span {
      font-size: 8.5pt !important;
    }
    .bill-title {
      font-size: 12.5pt !important;
      padding: 1.6mm 3mm !important;
      margin-top: 1mm !important;
      letter-spacing: 1.2px !important;
    }
    .bill-address-tamil {
      font-size: 7.5pt !important;
      margin-top: 1.2mm !important;
      margin-bottom: 0 !important;
      line-height: 1.3 !important;
    }
    .bill-address-en {
      font-size: 8pt !important;
      margin-bottom: 1.6mm !important;
    }
    .bill-serial {
      font-size: 8.5pt !important;
      margin: 0 1.2mm 1.6mm !important;
      padding: 0 1.2mm !important;
    }
    /* The fields flow with a fixed gap and the card height stays auto, so the
       rows can never be squeezed out of a fixed box: a full bill still fits
       148mm, and a longer one flows onto a second page instead of being cut. */
    .bill-fields {
      display: flex !important;
      flex-direction: column !important;
      justify-content: flex-start !important;
      gap: 1.1mm !important;
      margin: 0 1.2mm !important;
      padding: 0 1.2mm !important;
    }
    .bill-field {
      font-size: 8.5pt !important;
      min-height: auto !important;
    }
    .bill-field-label {
      min-width: 26mm !important;
      font-size: 8.5pt !important;
    }
    .bill-field-value {
      font-size: 8.5pt !important;
      min-height: 3.4mm !important;
    }

    .bill-divider {
      margin: 1.6mm 1.2mm !important;
    }
    .bill-footer {
      font-size: 8pt !important;
      padding: 1mm 1.2mm 2.4mm !important;
    }
    .bill-footer-time {
      font-size: 8pt !important;
      margin-bottom: 1.2mm !important;
    }
    .bill-footer-tamil {
      font-size: 7.5pt !important;
      line-height: 1.35 !important;
    }
    /* The button bar is a direct child of the print root, so it needs higher
       specificity than the '#print-bill-root > div' flatten rule above. */
    #print-bill-root > .no-print,
    .no-print {
      display: none !important;
    }
  }
`;

/* ── Persistent root: create once, re-render on each call ── */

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
  // Ensure container div exists
  if (!_root) {
    _root = document.createElement("div");
    _root.id = "print-bill-root";
    document.body.appendChild(_root);
  }

  if (_reactRoot) {
    // Root already created — just re-render with new record
    _reactRoot.render(<PrintBillModal record={record} onClose={handleClose} />);
    return;
  }

  // First call: load React and create root once
  if (!_pendingLoad) {
    _pendingLoad = import("react-dom/client").then(({ createRoot }) => {
      if (!_root) return;
      _reactRoot = createRoot(_root);
      _reactRoot.render(<PrintBillModal record={record} onClose={handleClose} />);
      _pendingLoad = null;
    });
  }
}
