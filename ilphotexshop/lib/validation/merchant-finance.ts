import { z } from "zod";

export const merchantPayoutRequestSchema = z
  .object({
    amount: z.number().int().min(1).max(1_000_000_000),
    destinationType: z.enum(["bank", "mobile_money"]),
  })
  .strict();

const statementDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

export const merchantFinancialStatementQuerySchema = z
  .object({
    from: statementDateSchema,
    to: statementDateSchema,
  })
  .strict()
  .superRefine((value, context) => {
    const from = new Date(`${value.from}T00:00:00.000Z`);
    const to = new Date(`${value.to}T00:00:00.000Z`);
    const days = (to.getTime() - from.getTime()) / 86_400_000;
    if (days < 0) {
      context.addIssue({
        code: "custom",
        message: "The end date must be on or after the start date",
        path: ["to"],
      });
    } else if (days > 365) {
      context.addIssue({
        code: "custom",
        message: "Choose a statement period no longer than 366 days",
        path: ["to"],
      });
    }
  });

const optionalAccountText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null).nullable();

const merchantFinancialChangeFields = {
  accountName: z.string().trim().min(2).max(160),
  bankName: optionalAccountText(160),
  bankBranch: optionalAccountText(160),
  bankAccountNumber: optionalAccountText(100),
  mobileMoneyProvider: optionalAccountText(100),
  mobileMoneyNumber: optionalAccountText(32),
  currency: z.literal("RWF").default("RWF"),
};

function validateFinancialChange(
  value: {
    bankName: string | null;
    bankAccountNumber: string | null;
    mobileMoneyProvider: string | null;
    mobileMoneyNumber: string | null;
  },
  context: z.RefinementCtx,
) {
  const hasBankDetails = Boolean(value.bankName || value.bankAccountNumber);
  const hasMobileDetails = Boolean(
    value.mobileMoneyProvider || value.mobileMoneyNumber,
  );
  if (!hasBankDetails && !hasMobileDetails) {
    context.addIssue({
      code: "custom",
      message: "Add at least one bank or mobile money destination",
      path: ["bankAccountNumber"],
    });
  }
  if (hasBankDetails && (!value.bankName || !value.bankAccountNumber)) {
    context.addIssue({
      code: "custom",
      message: "Complete both bank name and account number",
      path: ["bankAccountNumber"],
    });
  }
  if (
    hasMobileDetails &&
    (!value.mobileMoneyProvider || !value.mobileMoneyNumber)
  ) {
    context.addIssue({
      code: "custom",
      message: "Complete both mobile money provider and number",
      path: ["mobileMoneyNumber"],
    });
  }
}

export const merchantFinancialChangeSchema = z
  .object(merchantFinancialChangeFields)
  .strict()
  .superRefine(validateFinancialChange);

export const merchantFinancialChangeSubmissionSchema = z
  .object({
    ...merchantFinancialChangeFields,
    password: z.string().min(1).max(72),
    authenticatorCode: z.string().regex(/^[0-9]{6}$/),
  })
  .strict()
  .superRefine(validateFinancialChange);

export const merchantPayoutReviewSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("paid"),
      transactionReference: z.string().trim().min(3).max(120),
      password: z.string().min(1).max(72),
      authenticatorCode: z.string().regex(/^[0-9]{6}$/).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("reject"),
      reason: z.string().trim().min(3).max(500),
      password: z.string().min(1).max(72),
      authenticatorCode: z.string().regex(/^[0-9]{6}$/).optional(),
    })
    .strict(),
]);

const merchantFinancialChangeReviewFields = {
  action: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(500).optional(),
};

function validateFinancialChangeReview(
  value: { action: "approve" | "reject"; reason?: string },
  context: z.RefinementCtx,
) {
  if (value.action === "reject" && (!value.reason || value.reason.length < 3)) {
    context.addIssue({
      code: "custom",
      message: "A reason is required when rejecting a change request",
      path: ["reason"],
    });
  }
}

export const merchantFinancialChangeReviewSchema = z
  .object({
    ...merchantFinancialChangeReviewFields,
    password: z.string().min(1).max(72),
    authenticatorCode: z.string().regex(/^[0-9]{6}$/).optional(),
  })
  .strict()
  .superRefine(validateFinancialChangeReview);

export type MerchantPayoutRequest = z.infer<typeof merchantPayoutRequestSchema>;
export type MerchantFinancialChange = z.infer<
  typeof merchantFinancialChangeSchema
>;
export type MerchantPayoutReview =
  | { action: "paid"; transactionReference: string }
  | { action: "reject"; reason: string };
export type MerchantFinancialChangeReview = {
  action: "approve" | "reject";
  reason?: string;
};
