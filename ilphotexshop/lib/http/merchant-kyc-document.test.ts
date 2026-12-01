import assert from "node:assert/strict";
import test from "node:test";
import {
  maxMerchantKycDocumentBytes,
  readMerchantKycDocument,
} from "./merchant-kyc-document";

test("accepts a PDF whose file content matches its declared type", async () => {
  const file = new File(["%PDF-1.7\n"], "registration.pdf", {
    type: "application/pdf",
  });

  const result = await readMerchantKycDocument(file, "Business registration");

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.document.mimeType, "application/pdf");
    assert.equal(result.document.fileName, "registration.pdf");
  }
});

test("rejects a document with a mismatched declared type", async () => {
  const file = new File(["%PDF-1.7\n"], "registration.png", {
    type: "image/png",
  });

  const result = await readMerchantKycDocument(file, "Business registration");

  assert.equal(result.ok, false);
});

test("rejects documents above the upload limit", async () => {
  const file = new File(["x".repeat(maxMerchantKycDocumentBytes + 1)], "large.pdf", {
    type: "application/pdf",
  });

  const result = await readMerchantKycDocument(file, "Business registration");

  assert.equal(result.ok, false);
});

test("allows an omitted optional document", async () => {
  const result = await readMerchantKycDocument(
    null,
    "Business registration",
    false,
  );

  assert.deepEqual(result, { ok: true, document: null });
});
