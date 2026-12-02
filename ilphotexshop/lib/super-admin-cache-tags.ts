import "server-only";

import { revalidateTag } from "next/cache";

export const SUPER_ADMIN_RECORD_LISTS_CACHE_TAG = "super-admin-record-lists";

export function invalidateSuperAdminRecordLists() {
  revalidateTag(SUPER_ADMIN_RECORD_LISTS_CACHE_TAG, { expire: 0 });
}
