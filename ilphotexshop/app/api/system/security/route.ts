import { getSecuritySystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const security = await getSecuritySystemSettings();
  return Response.json(
    { security },
    { headers: { "Cache-Control": "no-store" } },
  );
}
