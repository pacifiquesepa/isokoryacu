import { getTaxSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const tax = await getTaxSystemSettings();
  return Response.json(
    { tax },
    { headers: { "Cache-Control": "no-store" } },
  );
}
