import type { Product } from "@/data/products";

export type CustomerCartEntryInput = {
  productId: string;
  quantity: number;
};

export type CustomerCartSnapshot = {
  items: CustomerCartEntryInput[];
  savedForLater: CustomerCartEntryInput[];
};

export type CustomerCartItem = CustomerCartEntryInput & {
  product: Product & { owner?: { phone: string | null } | null };
};

export type CustomerCartData = {
  items: CustomerCartItem[];
  savedForLater: CustomerCartItem[];
  removedProductIds?: string[];
};
