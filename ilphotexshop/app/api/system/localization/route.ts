import { getLocalizationSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const localization = await getLocalizationSystemSettings();
  return Response.json(
    { localization },
    { headers: { "Cache-Control": "no-store" } },
  );
}
