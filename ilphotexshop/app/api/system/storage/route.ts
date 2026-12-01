import { getStorageSystemSettings } from "@/lib/data-access/super-admin-settings";

export async function GET() {
  const storage = await getStorageSystemSettings();
  return Response.json(
    { storage },
    { headers: { "Cache-Control": "no-store" } },
  );
}
