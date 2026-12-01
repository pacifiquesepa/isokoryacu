import { revalidatePath } from "next/cache";
import { isCronRequestAuthorized, isCronSecretConfigured } from "@/lib/cron-auth";
import { publishDueScheduledProducts } from "@/lib/data-access/products";
import { recordScheduledProductsWorkerHeartbeat } from "@/lib/scheduled-products/worker-status";

async function publishScheduledProducts(request: Request) {
  if (!isCronSecretConfigured()) {
    return Response.json(
      { error: "Scheduled publishing is not configured" },
      { status: 503 },
    );
  }
  if (!isCronRequestAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const published = await publishDueScheduledProducts();
    if (request.headers.get("x-scheduled-products-worker") === "true") {
      await recordScheduledProductsWorkerHeartbeat();
    }
    if (published > 0) {
      revalidatePath("/");
      revalidatePath("/super-admin/products/scheduled-products");
    }
    return Response.json(
      { published },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not publish scheduled products", error);
    return Response.json(
      { error: "Scheduled products could not be published" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return publishScheduledProducts(request);
}

export async function POST(request: Request) {
  return publishScheduledProducts(request);
}
