import { getBrandingSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const branding = await getBrandingSystemSettings();
  return Response.json(
    { branding },
    { headers: { "Cache-Control": "no-store" } },
  );
}
