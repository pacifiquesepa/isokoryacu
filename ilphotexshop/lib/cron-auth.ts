import { createHash, timingSafeEqual } from "node:crypto";

export function isCronRequestAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || !authorization?.startsWith("Bearer ")) return false;

  const supplied = authorization.slice("Bearer ".length);
  const expectedHash = createHash("sha256").update(secret).digest();
  const suppliedHash = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedHash, suppliedHash);
}

export function isCronSecretConfigured() {
  return Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32);
}
