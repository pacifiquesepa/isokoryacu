import { getSupportSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const support = await getSupportSystemSettings();
  return Response.json(
    { support },
    { headers: { "Cache-Control": "no-store" } },
  );
}
