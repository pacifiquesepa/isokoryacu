"use client";

import Image from "next/image";
import { Download, Eye, Share2, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/shared/toast-provider";
import {
  getSafePagePath,
  getSafePageShareUrl,
} from "@/lib/safe-page-share-url";

type TableSnapshot = {
  title: string;
  columns: string[];
  rows: string[][];
};

type PageSnapshot =
  | { kind: "tables"; title: string; tables: TableSnapshot[] }
  | { kind: "record"; title: string; details: string };

function isVisible(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    element.getClientRects().length > 0
  );
}

function getRecordPageTitle(main: HTMLElement) {
  return (
    main.querySelector("h1")?.textContent?.trim() ||
    document.title.replace(/\s*\|.*$/, "").trim() ||
    "Current page"
  );
}

function isRecordDetailPath(pathname: string) {
  const lastSegment = pathname.split("/").filter(Boolean).at(-1) ?? "";
  return (
    /^(?=.*\d)[a-z\d_-]{8,}$/i.test(lastSegment) ||
    /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(lastSegment)
  );
}

function hasCurrentPageRecords(pathname: string) {
  if (
    !["/account", "/admin", "/merchant", "/orders", "/super-admin"].some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return false;
  }
  const main = document.querySelector("main");
  if (!(main instanceof HTMLElement)) return false;
  if (
    main.querySelector(
      ".super-admin-detail-actions, .merchant-table-export, .current-page-record-actions",
    )
  ) {
    return false;
  }
  if ([...main.querySelectorAll("table")].some(isVisible)) return true;
  return isRecordDetailPath(pathname) && Boolean(main.textContent?.trim());
}

function getRecordPageSnapshot(pathname: string): PageSnapshot | null {
  if (
    !["/account", "/admin", "/merchant", "/orders", "/super-admin"].some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return null;
  }

  const main = document.querySelector("main");
  if (!(main instanceof HTMLElement)) return null;
  if (
    main.querySelector(
      ".super-admin-detail-actions, .merchant-table-export, .current-page-record-actions",
    )
  ) {
    return null;
  }

  const tables = [...main.querySelectorAll("table")].filter(isVisible);
  const title = getRecordPageTitle(main);
  if (tables.length) {
    return {
      kind: "tables",
      title,
      tables: tables.map((table, tableIndex) => {
        const heading =
          table.closest("section")?.querySelector("h2")?.textContent?.trim() ||
          table.getAttribute("aria-label") ||
          `${title} — Table ${tableIndex + 1}`;
        const headerCells = [
          ...(table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? []),
        ];
        const columns = headerCells
          .filter((cell) => isVisible(cell) && !/^actions?$/i.test(cell.textContent?.trim() ?? ""))
          .map((cell) => cell.textContent?.trim() ?? "");
        const actionColumnIndexes = new Set(
          headerCells.flatMap((cell, index) =>
            /^actions?$/i.test(cell.textContent?.trim() ?? "") ? [index] : [],
          ),
        );
        const rows = [...table.tBodies].flatMap((body) => [...body.rows])
          .filter(isVisible)
          .map((row) =>
            [...row.cells]
              .flatMap((cell, index) => {
                if (!isVisible(cell) || actionColumnIndexes.has(index)) return [];
                return [(cell.innerText || cell.textContent || "").replace(/\s+/g, " ").trim()];
              }),
          )
          .filter((row) => row.some(Boolean));
        return { title: heading, columns, rows };
      }),
    };
  }

  if (!isRecordDetailPath(pathname)) return null;

  const details = (main.innerText || "")
    .replace(/\s+/g, " ")
    .trim();
  return details ? { kind: "record", title, details } : null;
}

function createFileName(title: string) {
  const safeTitle =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "current-page";
  return `ilphotox-${safeTitle}-${new Date().toISOString().slice(0, 10)}.pdf`;
}

async function createPagePdf(snapshot: PageSnapshot) {
  const [{ jsPDF }, QRCode] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const shareUrl = getSafePageShareUrl(window.location.href);
  const qrImage = await QRCode.toDataURL(shareUrl, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 240,
    color: { dark: "#1465b8", light: "#ffffff" },
  });
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  function addText(text: string, options?: { bold?: boolean; size?: number }) {
    const size = options?.size ?? 9;
    pdf.setFont("helvetica", options?.bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text || "—", contentWidth);
    const lineHeight = size * 0.48;
    if (y + lines.length * lineHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
    pdf.text(lines, margin, y);
    y += lines.length * lineHeight + 2;
  }

  addText("ILPhotoX Shop · CURRENT PAGE EXPORT", { bold: true, size: 9 });
  addText(snapshot.title, { bold: true, size: 17 });
  addText(`Generated ${new Date().toLocaleString("en-RW")}`, { size: 8 });
  addText(shareUrl, { size: 8 });
  y += 3;

  if (snapshot.kind === "record") {
    addText("Record details", { bold: true, size: 11 });
    addText(snapshot.details);
  } else {
    for (const table of snapshot.tables) {
      addText(table.title, { bold: true, size: 12 });
      addText(`${table.rows.length} record${table.rows.length === 1 ? "" : "s"} on this page`, {
        size: 8,
      });
      if (!table.rows.length) {
        addText("No records are visible in this table.");
        y += 2;
        continue;
      }

      for (const [rowIndex, row] of table.rows.entries()) {
        const recordTitle = row.find(Boolean) || `Record ${rowIndex + 1}`;
        addText(`${rowIndex + 1}. ${recordTitle}`, { bold: true, size: 10 });
        for (const [columnIndex, value] of row.entries()) {
          if (!value) continue;
          const label = table.columns[columnIndex] || `Field ${columnIndex + 1}`;
          if (columnIndex === 0 && value === recordTitle) continue;
          addText(`${label}: ${value}`, { size: 8 });
        }
        if (y + 4 > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        pdf.setDrawColor(225, 231, 236);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 4;
      }
      y += 3;
    }
  }

  pdf.addPage();
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text("Scan to open this protected page", margin, margin + 6);
  pdf.addImage(qrImage, "PNG", margin, margin + 12, 38, 38);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text(pdf.splitTextToSize(shareUrl, contentWidth), margin, margin + 56);

  for (let page = 1; page <= pdf.getNumberOfPages(); page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(102, 112, 133);
    pdf.text(
      `ILPhotoX Shop · Page ${page} of ${pdf.getNumberOfPages()}`,
      margin,
      pageHeight - 7,
    );
  }

  return { pdf, fileName: createFileName(snapshot.title), shareUrl };
}

export default function CurrentPageRecordActions() {
  const notify = useToast();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const pageKey = `${pathname}?${search}`;
  const pageHref = getSafePagePath(pathname, search);
  const [available, setAvailable] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [qrImage, setQrImage] = useState<{ key: string; image: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const open = openKey === pageKey;
  const currentQrImage = qrImage?.key === pageKey ? qrImage.image : "";

  useEffect(() => {
    const inspect = () => {
      setAvailable(hasCurrentPageRecords(pathname));
    };
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(inspect);
    });
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    inspect();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [pathname, search]);

  useEffect(() => {
    if (!open || !available) return;
    let active = true;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(getSafePageShareUrl(window.location.href), {
          errorCorrectionLevel: "M",
          margin: 1,
          width: 180,
          color: { dark: "#1465b8", light: "#ffffff" },
        }),
      )
      .then((image) => {
        if (active) setQrImage({ key: pageKey, image });
      })
      .catch((error: unknown) => {
        console.error("Could not create current page QR code", error);
        if (active) {
          notify("The QR code could not be created.", "error");
        }
      });
    return () => {
      active = false;
    };
  }, [available, notify, open, pageKey]);

  async function handleDownload() {
    setBusy(true);
    try {
      const snapshot = getRecordPageSnapshot(pathname);
      if (!snapshot) throw new Error("No records are visible on this page.");
      const { pdf, fileName } = await createPagePdf(snapshot);
      pdf.save(fileName);
      notify("PDF downloaded with records visible on this page.", "success");
    } catch (error) {
      console.error("Could not export current page records", error);
      notify("The current page PDF could not be created. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    try {
      const snapshot = getRecordPageSnapshot(pathname);
      if (!snapshot) throw new Error("No records are visible on this page.");
      const { pdf, fileName, shareUrl } = await createPagePdf(snapshot);
      const file = new File([pdf.output("blob")], fileName, {
        type: "application/pdf",
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: snapshot.title,
          text: "ILPhotoX Shop current page records",
        });
        notify("Current page PDF shared.", "success");
      } else if (navigator.share) {
        pdf.save(fileName);
        await navigator.share({
          title: snapshot.title,
          text: "ILPhotoX Shop current page records",
          url: shareUrl,
        });
        notify("PDF downloaded and current page link shared.", "success");
      } else if (navigator.clipboard) {
        pdf.save(fileName);
        await navigator.clipboard.writeText(shareUrl);
        notify("PDF downloaded and current page link copied.", "success");
      } else {
        pdf.save(fileName);
        notify("PDF downloaded. Link sharing is not available in this browser.", "success");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not share current page records", error);
      notify("The current page could not be shared. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!available) return null;

  return (
    <aside
      aria-label="Current page record actions"
      className={`current-page-record-actions${open ? " is-open" : ""}`}
    >
      <button
        aria-expanded={open}
        className="current-page-record-trigger"
        onClick={() => setOpenKey(open ? null : pageKey)}
        type="button"
      >
        {open ? <X aria-hidden="true" size={17} /> : <Share2 aria-hidden="true" size={17} />}
        {open ? "Close page actions" : "Page actions"}
      </button>
      {open && (
        <div className="current-page-record-panel">
          <div className="current-page-record-buttons">
            <a href={pageHref} rel="noreferrer" target="_blank">
              <Eye aria-hidden="true" size={16} />
              View page
            </a>
            <button disabled={busy} onClick={handleDownload} type="button">
              <Download aria-hidden="true" size={16} />
              Download PDF
            </button>
            <button disabled={busy} onClick={handleShare} type="button">
              <Share2 aria-hidden="true" size={16} />
              Share page
            </button>
          </div>
          <div className="current-page-record-qr">
            {currentQrImage ? (
              <Image
                alt="QR code for the current page"
                height={112}
                src={currentQrImage}
                unoptimized
                width={112}
              />
            ) : (
              <span>Preparing QR code…</span>
            )}
            <p>
              PDF includes only this page&apos;s visible records. Shared links omit search terms.
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
