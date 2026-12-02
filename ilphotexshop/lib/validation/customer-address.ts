import { z } from "zod";

const optionalCoordinate = z
  .number()
  .finite()
  .nullable()
  .optional();

export const customerAddressSchema = z
  .object({
    label: z.enum(["home", "work", "other"]),
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(8).max(32),
    country: z.string().trim().min(2).max(80),
    province: z.string().trim().min(2).max(120),
    district: z.string().trim().min(2).max(120),
    sector: z.string().trim().min(2).max(120),
    cell: z.string().trim().min(2).max(120),
    village: z.string().trim().min(2).max(120),
    streetAddress: z.string().trim().min(3).max(500),
    latitude: optionalCoordinate,
    longitude: optionalCoordinate,
    isDefault: z.boolean(),
  })
  .strict()
  .superRefine((address, context) => {
    if (
      (address.latitude === null || address.latitude === undefined) !==
      (address.longitude === null || address.longitude === undefined)
    ) {
      context.addIssue({
        code: "custom",
        message: "Enter both latitude and longitude",
        path: ["latitude"],
      });
    }
    if (
      address.latitude !== null &&
      address.latitude !== undefined &&
      (address.latitude < -90 || address.latitude > 90)
    ) {
      context.addIssue({
        code: "custom",
        message: "Latitude must be between -90 and 90",
        path: ["latitude"],
      });
    }
    if (
      address.longitude !== null &&
      address.longitude !== undefined &&
      (address.longitude < -180 || address.longitude > 180)
    ) {
      context.addIssue({
        code: "custom",
        message: "Longitude must be between -180 and 180",
        path: ["longitude"],
      });
    }
  });

export type CustomerAddressInput = z.infer<typeof customerAddressSchema>;
