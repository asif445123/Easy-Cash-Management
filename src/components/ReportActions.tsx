"use client";

import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  FaCopy,
  FaEnvelope,
  FaFileExcel,
  FaFilePdf,
  FaLink,
  FaShareAlt,
  FaWhatsapp,
} from "react-icons/fa";
import {
  buildShareText,
  downloadExcel,
  downloadPdf,
  type ReportTable,
} from "@/lib/reportExport";

interface ReportActionsProps {
  /** Report title — also used for file names and the share subject. */
  title: string;
  /** Active filters, shown in the PDF header and the share text. */
  subtitle?: string;
  /** Optional key-figures line for the share text. */
  summary?: string;
  /** The report's tables — used for the PDF / Excel exports. */
  tables: ReportTable[];
  /** Disable everything (e.g. report not loaded yet). */
  disabled?: boolean;
  className?: string;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function toast(icon: "success" | "error", title: string) {
  Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer: 2200,
  });
}

/**
 * "Download PDF · Download Excel · Share" button group shown on every
 * report screen. Exports are built from the `tables` prop (raw values),
 * the Share menu offers copy / email / WhatsApp / native share.
 */
export default function ReportActions({
  title,
  subtitle,
  summary,
  tables,
  disabled,
  className,
}: ReportActionsProps) {
  const [busy, setBusy] = useState<"pdf" | "excel" | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const inactive = Boolean(disabled) || busy !== null || tables.length === 0;
  const payload = { title, subtitle, summary, tables };

  // Close the share dropdown on outside click / Escape.
  useEffect(() => {
    if (!shareOpen) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setShareOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [shareOpen]);

  async function handlePdf() {
    if (inactive) return;
    setBusy("pdf");
    try {
      await downloadPdf(payload);
      toast("success", "PDF download started");
    } catch {
      toast("error", "Could not create the PDF");
    } finally {
      setBusy(null);
    }
  }

  async function handleExcel() {
    if (inactive) return;
    setBusy("excel");
    try {
      await downloadExcel(payload);
      toast("success", "Excel download started");
    } catch {
      toast("error", "Could not create the Excel file");
    } finally {
      setBusy(null);
    }
  }

  async function handleCopySummary() {
    setShareOpen(false);
    const ok = await copyText(buildShareText(payload));
    toast(ok ? "success" : "error", ok ? "Report summary copied" : "Could not copy");
  }

  async function handleCopyLink() {
    setShareOpen(false);
    const ok = await copyText(window.location.href);
    toast(ok ? "success" : "error", ok ? "Link copied" : "Could not copy");
  }

  function handleEmail() {
    setShareOpen(false);
    const body = buildShareText(payload);
    window.location.href = `mailto:?subject=${encodeURIComponent(
      title
    )}&body=${encodeURIComponent(body)}`;
  }

  function handleWhatsApp() {
    setShareOpen(false);
    const text = encodeURIComponent(buildShareText(payload));
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  }

  async function handleSystemShare() {
    setShareOpen(false);
    if (typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title,
        text: buildShareText(payload, false),
        url: window.location.href,
      });
    } catch {
      /* user cancelled the share sheet */
    }
  }

  const btn =
    "inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed";
  const menuItem =
    "w-full flex items-center gap-2.5 px-4 py-2 text-left text-ink/80 hover:bg-ink/5 transition-colors";
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <div ref={wrapRef} className={`flex items-center gap-2 flex-wrap ${className ?? ""}`}>
      <button
        type="button"
        onClick={handlePdf}
        disabled={inactive}
        title="Download report as PDF"
        className={`${btn} border-danger/30 text-danger hover:bg-danger/5`}
      >
        <FaFilePdf size={14} />
        {busy === "pdf" ? "Preparing…" : "Download PDF"}
      </button>

      <button
        type="button"
        onClick={handleExcel}
        disabled={inactive}
        title="Download report as Excel"
        className={`${btn} border-primary/30 text-primary hover:bg-primary-light`}
      >
        <FaFileExcel size={14} />
        {busy === "excel" ? "Preparing…" : "Download Excel"}
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setShareOpen((o) => !o)}
          disabled={inactive}
          title="Share this report"
          aria-expanded={shareOpen}
          className={`${btn} border-ink/15 text-ink hover:bg-ink/5`}
        >
          <FaShareAlt size={13} />
          Share
        </button>

        {shareOpen && (
          <div className="absolute left-0 mt-2 w-64 bg-white rounded-xl border border-ink/10 shadow-lg py-1 z-30">
            <button type="button" onClick={handleCopySummary} className={menuItem}>
              <FaCopy size={13} className="text-ink/40" />
              Copy report summary
            </button>
            <button type="button" onClick={handleCopyLink} className={menuItem}>
              <FaLink size={13} className="text-ink/40" />
              Copy link
            </button>
            <button type="button" onClick={handleEmail} className={menuItem}>
              <FaEnvelope size={13} className="text-ink/40" />
              Share via email
            </button>
            <button type="button" onClick={handleWhatsApp} className={menuItem}>
              <FaWhatsapp size={13} className="text-ink/40" />
              Share on WhatsApp
            </button>
            {canShare && (
              <button type="button" onClick={handleSystemShare} className={menuItem}>
                <FaShareAlt size={13} className="text-ink/40" />
                More options…
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
