import assert from "node:assert/strict";
import test from "node:test";
import {
  merchantFinancialChangeSubmissionSchema,
  merchantFinancialStatementQuerySchema,
} from "./merchant-finance";

test("accepts valid statement date ranges up to 366 inclusive days", () => {
  assert.equal(
    merchantFinancialStatementQuerySchema.safeParse({
      from: "2024-02-29",
      to: "2024-03-01",
    }).success,
    true,
  );
  assert.equal(
    merchantFinancialStatementQuerySchema.safeParse({
      from: "2025-01-01",
      to: "2026-01-01",
    }).success,
    true,
  );
});

test("rejects impossible, reversed, and overlong statement periods", () => {
  for (const range of [
    { from: "2025-02-29", to: "2025-03-01" },
    { from: "2025-03-02", to: "2025-03-01" },
    { from: "2024-01-01", to: "2025-01-02" },
  ]) {
    assert.equal(merchantFinancialStatementQuerySchema.safeParse(range).success, false);
  }
});

test("requires a password and six-digit authenticator code for payout changes", () => {
  const accountChange = {
    accountName: "Merchant Owner",
    bankName: "Example Bank",
    bankBranch: "",
    bankAccountNumber: "12345678",
    mobileMoneyProvider: "",
    mobileMoneyNumber: "",
    password: "correct horse battery staple",
    authenticatorCode: "123456",
  };

  assert.equal(merchantFinancialChangeSubmissionSchema.safeParse(accountChange).success, true);
  assert.equal(
    merchantFinancialChangeSubmissionSchema.safeParse({
      ...accountChange,
      authenticatorCode: "12a456",
    }).success,
    false,
  );
  assert.equal(
    merchantFinancialChangeSubmissionSchema.safeParse({
      accountName: accountChange.accountName,
      bankName: accountChange.bankName,
      bankAccountNumber: accountChange.bankAccountNumber,
      mobileMoneyProvider: accountChange.mobileMoneyProvider,
      mobileMoneyNumber: accountChange.mobileMoneyNumber,
    }).success,
    false,
  );
});
