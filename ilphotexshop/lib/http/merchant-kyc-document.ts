export const maxMerchantKycDocumentBytes = 2 * 1024 * 1024;

export type MerchantKycDocumentInput = {
  bytes: Uint8Array<ArrayBuffer>;
  fileName: string;
  mimeType: string;
};

type RequiredDocumentResult =
  | { ok: true; document: MerchantKycDocumentInput }
  | { ok: false; error: string };

type OptionalDocumentResult =
  | { ok: true; document: MerchantKycDocumentInput | null }
  | { ok: false; error: string };

const allowedDocumentTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

function detectDocumentType(bytes: Uint8Array) {
  if (
    bytes.length >= 5 &&
    String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
  ) {
    return "application/pdf";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    String.fromCharCode(...bytes.slice(1, 4)) === "PNG" &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  return null;
}

export function readMerchantKycDocument(
  value: FormDataEntryValue | null,
  label: string,
  required?: undefined,
  maxMb?: number,
): Promise<RequiredDocumentResult>;
export function readMerchantKycDocument(
  value: FormDataEntryValue | null,
  label: string,
  required: true,
  maxMb?: number,
): Promise<RequiredDocumentResult>;
export function readMerchantKycDocument(
  value: FormDataEntryValue | null,
  label: string,
  required: false,
  maxMb?: number,
): Promise<OptionalDocumentResult>;
export async function readMerchantKycDocument(
  value: FormDataEntryValue | null,
  label: string,
  required = true,
  maxMb = 2,
): Promise<RequiredDocumentResult | OptionalDocumentResult> {
  if (!(value instanceof File) || (!value.name && value.size === 0)) {
    return required
      ? { ok: false, error: `${label} document is required` }
      : { ok: true, document: null };
  }
  const effectiveMaxBytes = maxMb * 1024 * 1024;
  if (!value.size || value.size > effectiveMaxBytes) {
    return {
      ok: false,
      error: `${label} document must be smaller than or equal to ${maxMb} MB`,
    };
  }
  if (value.type && !allowedDocumentTypes.has(value.type)) {
    return {
      ok: false,
      error: `${label} must be a PDF, JPEG, or PNG file`,
    };
  }

  const bytes = new Uint8Array(await value.arrayBuffer());
  const mimeType = detectDocumentType(bytes);
  if (!mimeType || (value.type && value.type !== mimeType)) {
    return {
      ok: false,
      error: `${label} file content does not match an allowed PDF, JPEG, or PNG`,
    };
  }

  const extension =
    mimeType === "application/pdf"
      ? "pdf"
      : mimeType === "image/jpeg"
        ? "jpg"
        : "png";
  const fileName =
    value.name
      .replace(/\.[^.]*$/, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/^\.+/, "")
      .replace(/\.+$/, "")
      .slice(0, 255 - extension.length - 1) || "merchant-document";

  return {
    ok: true,
    document: { bytes, fileName: `${fileName}.${extension}`, mimeType },
  };
}
