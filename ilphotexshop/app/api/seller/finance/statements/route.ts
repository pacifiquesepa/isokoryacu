import { MerchantPayoutStatus } from "@prisma/client";
import {
  requireMerchantPageUser,
  requireMerchantWorkspacePermission,
} from "@/lib/authorization";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import {
  getMerchantFinanceOrderHistory,
  getMerchantPayoutHistory,
} from "@/lib/data-access/merchant-finance";
import { merchantFinancialStatementQuerySchema } from "@/lib/validation/merchant-finance";

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    await requireMerchantWorkspacePermission("finance.view");
    const merchant = await requireMerchantPageUser();
    const parsed = merchantFinancialStatementQuerySchema.safeParse({
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid statement period" },
        { status: 400 },
      );
    }

    const from = new Date(`${parsed.data.from}T00:00:00.000Z`);
    const to = new Date(`${parsed.data.to}T00:00:00.000Z`);
    to.setUTCDate(to.getUTCDate() + 1);
    const orderRows = [];
    let orderPage = 1;
    while (true) {
      const result = await getMerchantFinanceOrderHistory(merchant, {
        page: orderPage,
        limit: 100,
        from,
        to,
        settledOnly: true,
      });
      orderRows.push(...result.orders);
      if (orderPage >= result.pageCount) break;
      orderPage += 1;
    }

    const payoutRows = [];
    let payoutPage = 1;
    while (true) {
      const result = await getMerchantPayoutHistory(merchant, {
        page: payoutPage,
        limit: 100,
        status: MerchantPayoutStatus.paid,
        processedFrom: from,
        processedTo: to,
      });
      payoutRows.push(...result.payouts);
      if (payoutPage >= result.pageCount) break;
      payoutPage += 1;
    }

    const rows = [
      ["Date", "Type", "Reference", "Status", "Sales (RWF)", "Merchant earnings (RWF)", "Commission (RWF)", "Refund deductions (RWF)", "Net activity (RWF)"],
      ...orderRows.map((order) => [
        order.createdAt.toISOString(),
        "Sale",
        order.id,
        order.refundStatus ?? "fulfilled",
        order.totalSales,
        order.grossEarnings,
        order.platformCommission,
        order.refundDeduction,
        order.netEarnings,
      ]),
      ...payoutRows.map((payout) => [
        payout.processedAt?.toISOString() ?? payout.requestedAt.toISOString(),
        "Payout",
        payout.id,
        payout.status,
        0,
        0,
        0,
        0,
        -payout.amount,
      ]),
    ];
    const body = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(body, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="merchant-statement-${parsed.data.from}-${parsed.data.to}.csv"`,
        "Content-Type": "text/csv; charset=utf-8",
      },
    });
  } catch (error) {
    return apiErrorResponse(
      error,
      "Failed to generate merchant financial statement",
      "The financial statement could not be generated",
    );
  }
}
