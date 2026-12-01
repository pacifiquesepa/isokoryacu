import { getCurrencySystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const currency = await getCurrencySystemSettings();
  return Response.json(
    { currency },
    { headers: { "Cache-Control": "no-store" } },
  );
}
