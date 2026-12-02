export function getCampaignConversionValue(
  items: { sellerId: string | null; amount: number }[],
  merchantId: string,
) {
  return items.reduce(
    (total, item) =>
      item.sellerId === merchantId ? total + item.amount : total,
    0,
  );
}
