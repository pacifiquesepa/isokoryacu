export async function readConversationAttachment(
  value: FormDataEntryValue | null,
): Promise<{ data: Uint8Array; name: string; type: string } | undefined> {
  if (value === null) return undefined;
  if (!(value instanceof File)) throw new Error("Invalid attachment");
  if (value.size === 0) return undefined;
  if (value.size > 5 * 1024 * 1024) {
    throw new Error("Attachment must be 5 MB or smaller");
  }

  const allowedTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]);
  if (!allowedTypes.has(value.type)) {
    throw new Error("Only JPEG, PNG, WebP images and PDF files are allowed");
  }

  const data = new Uint8Array(await value.arrayBuffer());
  const startsWith = (...bytes: number[]) =>
    bytes.every((byte, index) => data[index] === byte);
  const isValid =
    (value.type === "image/jpeg" && startsWith(0xff, 0xd8, 0xff)) ||
    (value.type === "image/png" &&
      startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) ||
    (value.type === "image/webp" &&
      startsWith(0x52, 0x49, 0x46, 0x46) &&
      String.fromCharCode(...data.slice(8, 12)) === "WEBP") ||
    (value.type === "application/pdf" &&
      String.fromCharCode(...data.slice(0, 5)) === "%PDF-");
  if (!isValid) throw new Error("Attachment content does not match its file type");

  return {
    data,
    name: value.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 255) || "attachment",
    type: value.type,
  };
}
