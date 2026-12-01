import { getMarketplaceSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const marketplace = await getMarketplaceSystemSettings();
  return Response.json(
    { marketplace },
    { headers: { "Cache-Control": "no-store" } },
  );
}
