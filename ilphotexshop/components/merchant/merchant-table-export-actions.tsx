"use client";

import Image from "next/image";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useToast } from "@/components/shared/toast-provider";
import { getSafePageShareUrl } from "@/lib/safe-page-share-url";

export type MerchantTableExportRecord = {
  title: string;
  fields: { label: string; value: string }[];
};

function toBase64(data: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(data);
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return `data:image/png;base64,${btoa(binary)}`;
}

function createFileName(title: string) {
  const normalizedTitle = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `ilphotox-${normalizedTitle || "merchant-records"}-${new Date()
    .toISOString()
    .slice(0, 10)}.pdf`;
}

async function createTablePdf(
  title: string,
  records: MerchantTableExportRecord[],
) {
  const shareUrl = getSafePageShareUrl(window.location.href);
  const [qrImage, logoResponse] = await Promise.all([
    QRCode.toDataURL(shareUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 240,
      color: { dark: "#174f91", light: "#ffffff" },
    }),
    fetch("/ilphotox-shop-logo.png"),
  ]);
  if (!logoResponse.ok) throw new Error("The system logo could not be loaded.");
  const logo = toBase64(await logoResponse.arrayBuffer());

  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const fileName = createFileName(title);

  pdf.setFillColor(23, 79, 145);
  pdf.rect(0, 0, pageWidth, 32, "F");
  pdf.setFillColor(243, 181, 67);
  pdf.rect(0, 32, pageWidth, 2, "F");
  pdf.addImage(logo, "PNG", margin, 7, 18, 18);
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(14);
  pdf.text("ILPhotoX Shop", margin + 24, 15);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("MERCHANT RECORDS", margin + 24, 22);
  pdf.setTextColor(35, 54, 74);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(title, contentWidth);
  let y = 47;
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 8 + 4;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(103, 116, 130);
  pdf.text(
    `${records.length} records in this view · Generated ${new Date().toLocaleString("en-RW")}`,
    margin,
    y,
  );
  y += 12;

  for (const [index, record] of records.entries()) {
    const recordTitle = pdf.splitTextToSize(
      `${index + 1}. ${record.title}`,
      contentWidth,
    );
    if (y + recordTitle.length * 6 + 8 > pageHeight - 24) {
      pdf.addPage();
      y = 18;
    }
    pdf.setFillColor(241, 246, 251);
    pdf.roundedRect(margin, y, contentWidth, recordTitle.length * 6 + 6, 2, 2, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(23, 79, 145);
    pdf.text(recordTitle, margin + 3, y + 5);
    y += recordTitle.length * 6 + 8;

    for (const field of record.fields) {
      const valueLines = pdf.splitTextToSize(field.value || "—", contentWidth - 54);
      const rowHeight = Math.max(8, valueLines.length * 4.5 + 3);
      if (y + rowHeight > pageHeight - 18) {
        pdf.addPage();
        y = 18;
      }
      pdf.setDrawColor(225, 231, 236);
      pdf.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(23, 79, 145);
      pdf.text(field.label, margin + 3, y + 5);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(35, 54, 74);
      pdf.text(valueLines, margin + 54, y + 5, {
        maxWidth: contentWidth - 57,
      });
      y += rowHeight;
    }
    y += 5;
  }

  if (y + 40 > pageHeight - 15) {
    pdf.addPage();
    y = 18;
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(35, 54, 74);
  pdf.text("Scan to open this protected table", margin, y + 5);
  pdf.addImage(qrImage, "PNG", margin, y + 8, 31, 31);

  for (let page = 1; page <= pdf.getNumberOfPages(); page += 1) {
    pdf.setPage(page);
    pdf.setFillColor(23, 79, 145);
    pdf.rect(0, pageHeight - 10, pageWidth, 10, "F");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    pdf.text("ILPhotoX Shop · Merchant records", margin, pageHeight - 4);
    pdf.text(`${page} / ${pdf.getNumberOfPages()}`, pageWidth - margin, pageHeight - 4, {
      align: "right",
    });
  }

  return { pdf, fileName };
}

export default function MerchantTableExportActions({
  title,
  records,
}: {
  title: string;
  records: MerchantTableExportRecord[];
}) {
  const [qrImage, setQrImage] = useState("");
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(getSafePageShareUrl(window.location.href), {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 180,
      color: { dark: "#174f91", light: "#ffffff" },
    })
      .then((image) => {
        if (active) setQrImage(image);
      })
      .catch((error: unknown) => {
        console.error("Could not create merchant table QR code", error);
        if (active) notify("The table QR code could not be created.", "error");
      });

    return () => {
      active = false;
    };
  }, [notify, records, title]);

  async function handleDownload() {
    setBusy(true);
    try {
      const { pdf, fileName } = await createTablePdf(title, records);
      pdf.save(fileName);
      notify("PDF downloaded.", "success");
    } catch (error) {
      console.error("Could not export merchant table as PDF", error);
      notify("PDF could not be created. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    try {
      const { pdf, fileName } = await createTablePdf(title, records);
      const file = new File([pdf.output("blob")], fileName, {
        type: "application/pdf",
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          text: "ILPhotoX Shop merchant records",
        });
        notify("PDF shared.", "success");
      } else if (navigator.share) {
        pdf.save(fileName);
        await navigator.share({
          title,
          text: "ILPhotoX Shop merchant records",
          url: getSafePageShareUrl(window.location.href),
        });
        notify("PDF downloaded and table link shared.", "success");
      } else if (navigator.clipboard) {
        pdf.save(fileName);
        await navigator.clipboard.writeText(getSafePageShareUrl(window.location.href));
        notify("PDF downloaded; table link copied.", "success");
      } else {
        pdf.save(fileName);
        notify("PDF downloaded, but sharing is not available in this browser.", "error");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not share merchant table", error);
      notify("Table could not be shared. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="merchant-table-export">
      <div className="merchant-table-export-actions">
        <button
          className="merchant-secondary-action"
          disabled={busy}
          onClick={handleDownload}
          type="button"
        >
          {busy ? "Preparing…" : "Download PDF"}
        </button>
        <button
          className="merchant-secondary-action"
          disabled={busy}
          onClick={handleShare}
          type="button"
        >
          Share PDF
        </button>
      </div>
      <div className="merchant-table-export-qr">
        <div>
          <strong>Share this table</strong>
          <span>Scan to open this protected view.</span>
        </div>
        {qrImage && (
          <Image
            alt={`QR code for ${title}`}
            height={96}
            src={qrImage}
            unoptimized
            width={96}
          />
        )}
      </div>
    </div>
  );
}
