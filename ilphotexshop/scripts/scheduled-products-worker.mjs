const baseUrl = process.env.NEXTAUTH_URL;
const secret = process.env.CRON_SECRET;
const pollIntervalMs = 60_000;

if (!baseUrl || !secret || secret.length < 32) {
  console.error(
    "Scheduled product worker requires NEXTAUTH_URL and a CRON_SECRET of at least 32 characters",
  );
  process.exit(1);
}

let stopping = false;
let timer;

async function publishScheduledProducts() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(
      new URL("/api/cron/publish-scheduled-products", baseUrl),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Cache-Control": "no-store",
          "X-Scheduled-Products-Worker": "true",
        },
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      throw new Error(`Scheduled publication returned HTTP ${response.status}`);
    }
    const result = await response.json();
    if (typeof result.published !== "number") {
      throw new Error("Scheduled publication returned an invalid result");
    }
    if (result.published > 0) {
      console.log("Published scheduled products", { count: result.published });
    }
  } catch (error) {
    console.error(
      "Scheduled products could not be published",
      error instanceof Error ? error.message : "Unknown scheduler error",
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function run() {
  await publishScheduledProducts();
  if (!stopping) {
    timer = setTimeout(run, pollIntervalMs);
  }
}

function stop() {
  stopping = true;
  clearTimeout(timer);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
void run();
