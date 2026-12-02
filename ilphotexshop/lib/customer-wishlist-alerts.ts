export const customerWishlistAlertTypes = [
  "wishlist_price_changed",
  "wishlist_back_in_stock",
] as const;

export type CustomerWishlistAlertType =
  (typeof customerWishlistAlertTypes)[number];

export function getCustomerWishlistAlertTypes({
  previousPrice,
  currentPrice,
  previousStock,
  currentStock,
}: {
  previousPrice?: number;
  currentPrice?: number;
  previousStock?: number;
  currentStock?: number;
}): CustomerWishlistAlertType[] {
  const alertTypes: CustomerWishlistAlertType[] = [];
  if (
    previousPrice !== undefined &&
    currentPrice !== undefined &&
    previousPrice !== currentPrice
  ) {
    alertTypes.push("wishlist_price_changed");
  }
  if (
    previousStock !== undefined &&
    currentStock !== undefined &&
    previousStock <= 0 &&
    currentStock > 0
  ) {
    alertTypes.push("wishlist_back_in_stock");
  }
  return alertTypes;
}

export function getCustomerWishlistAlertCopy(
  type: CustomerWishlistAlertType,
  productName: string,
  language: string,
) {
  if (type === "wishlist_price_changed") {
    const copy = {
      en: {
        title: `Price changed: ${productName}`,
        body: `The price of ${productName} in your wishlist has changed. Open your wishlist to see the current price.`,
      },
      fr: {
        title: `Prix modifié : ${productName}`,
        body: `Le prix de ${productName} dans votre liste de souhaits a changé. Consultez votre liste pour voir le prix actuel.`,
      },
      rw: {
        title: `Igiciro cyahindutse: ${productName}`,
        body: `Igiciro cya ${productName} iri kuri wishlist yawe cyahindutse. Fungura wishlist urebe igiciro gishya.`,
      },
    };
    return copy[language as keyof typeof copy] ?? copy.en;
  }

  const copy = {
    en: {
      title: `Back in stock: ${productName}`,
      body: `${productName} from your wishlist is available again. Open your wishlist to view it.`,
    },
    fr: {
      title: `De nouveau disponible : ${productName}`,
      body: `${productName} de votre liste de souhaits est de nouveau disponible. Consultez votre liste.`,
    },
    rw: {
      title: `Yongeye kuboneka: ${productName}`,
      body: `${productName} yari kuri wishlist yawe yongeye kuboneka. Fungura wishlist uyirebe.`,
    },
  };
  return copy[language as keyof typeof copy] ?? copy.en;
}
