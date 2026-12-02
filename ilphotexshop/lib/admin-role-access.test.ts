import assert from "node:assert/strict";
import test from "node:test";
import {
  hasAdminConsoleAccess,
  hasSuperAdminOnlyAccess,
} from "./admin-role-access";

test("admin console and restricted module access follow the role matrix", () => {
  const cases = [
    { role: "customer", console: false, restricted: false },
    { role: "seller", console: false, restricted: false },
    { role: "admin", console: true, restricted: false },
    { role: "super_admin", console: true, restricted: true },
  ] as const;

  for (const { role, console: canAccessConsole, restricted } of cases) {
    assert.equal(hasAdminConsoleAccess(role), canAccessConsole, `${role} console access`);
    assert.equal(hasSuperAdminOnlyAccess(role), restricted, `${role} restricted access`);
  }
});
