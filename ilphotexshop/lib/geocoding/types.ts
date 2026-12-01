export type GeocodedMapPoint = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  kind: "delivery" | "shop" | "merchant";
};
