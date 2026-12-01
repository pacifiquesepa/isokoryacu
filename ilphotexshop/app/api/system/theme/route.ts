import { getAppearanceSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const theme = await getAppearanceSystemSettings();
  return Response.json(
    { theme },
    { headers: { "Cache-Control": "no-store" } },
  );
}
