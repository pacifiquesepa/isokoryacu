import { getTypographySystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const typography = await getTypographySystemSettings();
  return Response.json(
    { typography },
    { headers: { "Cache-Control": "no-store" } },
  );
}
