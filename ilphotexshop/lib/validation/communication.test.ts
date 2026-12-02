import assert from "node:assert/strict";
import test from "node:test";
import { publicSupportTicketSchema } from "./communication";

const suggestionBase = {
  category: "System suggestion",
  subject: "Suggestion: System",
  message: "Please add a dark theme.",
} as const;

test("public system and product suggestions can be submitted without contact details", () => {
  assert.equal(
    publicSupportTicketSchema.safeParse(suggestionBase).success,
    true,
  );
  assert.equal(
    publicSupportTicketSchema.safeParse({
      ...suggestionBase,
      category: "Product suggestion",
      productName: "Camera",
      subject: "Suggestion: Product - Camera",
      message: "Add a compact camera option.",
    }).success,
    true,
  );
  assert.equal(
    publicSupportTicketSchema.safeParse({
      ...suggestionBase,
      category: "Product suggestion",
      subject: "Suggestion: Product",
    }).success,
    false,
  );
  assert.equal(
    publicSupportTicketSchema.safeParse({
      ...suggestionBase,
      message: "Good idea",
    }).success,
    false,
  );
});

test("ordinary public support requests still require a name and a contact method", () => {
  assert.equal(
    publicSupportTicketSchema.safeParse({
      ...suggestionBase,
      category: "General",
    }).success,
    false,
  );
  assert.equal(
    publicSupportTicketSchema.safeParse({
      ...suggestionBase,
      category: "General",
      name: "Customer",
      email: "customer@example.com",
    }).success,
    true,
  );
});
