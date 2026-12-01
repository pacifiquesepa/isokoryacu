import "server-only";

import { prisma } from "@/lib/prisma";

export async function recordApplicationError(input: {
  source: string;
  message: string;
  detail?: unknown;
  level?: "error" | "warning";
}) {
  try {
    await prisma.applicationErrorLog.create({
      data: {
        source: input.source.slice(0, 80),
        level: input.level ?? "error",
        message: input.message.slice(0, 1000),
        detail:
          input.detail === undefined
            ? undefined
            : JSON.parse(
                JSON.stringify(input.detail, (_key, value) =>
                  typeof value === "bigint" ? value.toString() : value,
                ),
              ),
      },
    });
  } catch (error) {
    console.error("Could not persist application error", error);
  }
}
