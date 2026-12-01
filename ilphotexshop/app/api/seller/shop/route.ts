import { authorizationErrorResponse, requireMerchantWorkspaceUser } from "@/lib/authorization";
import {
  MerchantShopReverificationDocumentsRequiredError,
  MerchantShopReverificationNotRequiredError,
  getMerchantShopProfile,
  updateMerchantShopProfile,
} from "@/lib/data-access/merchant-shop";
import { apiErrorResponse } from "@/lib/http/api-error-response";
import { readMerchantKycDocument } from "@/lib/http/merchant-kyc-document";
import { readMerchantShopFormData } from "@/lib/http/merchant-shop-upload";
import { readProductImageUpload } from "@/lib/http/product-image-upload";
import { rateLimitResponse } from "@/lib/http/rate-limit-response";
import { checkMerchantShopMutationLimit } from "@/lib/rate-limit";
import { merchantKycSubmissionSchema } from "@/lib/validation/merchant-kyc";
import { merchantShopProfileUpdateSchema } from "@/lib/validation/merchant-shop";
import { getStorageSystemSettings } from "@/lib/data-access/super-admin-settings";

function getTextField(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function getCoordinate(form: FormData, name: string) {
  const field = form.get(name);
  if (typeof field !== "string") return undefined;
  const value = field.trim();
  return value ? Number(value) : null;
}

export async function PATCH(request: Request) {
  try {
    const seller = await requireMerchantWorkspaceUser("shop.manage");
    const limit = await checkMerchantShopMutationLimit(seller.id);
    if (!limit.allowed) return rateLimitResponse(limit, "merchant shop update");

    const formResult = await readMerchantShopFormData(request);
    if (!formResult.ok) {
      return Response.json(
        { error: formResult.error },
        { status: formResult.status },
      );
    }

    const profileFields: Record<string, unknown> = {};
    const textFieldNames = [
      "name",
      "businessCategory",
      "description",
      "phone",
      "email",
      "businessAddress",
      "country",
      "province",
      "district",
      "sector",
      "cell",
      "village",
    ] as const;
    for (const name of textFieldNames) {
      if (formResult.form.has(name)) {
        profileFields[name] = getTextField(formResult.form, name);
      }
    }

    for (const name of ["latitude", "longitude"] as const) {
      if (formResult.form.has(name)) {
        profileFields[name] = getCoordinate(formResult.form, name);
      }
    }

    const businessHoursField = formResult.form.get("businessHours");
    if (formResult.form.has("businessHours")) {
      if (typeof businessHoursField !== "string") {
        return Response.json(
          { error: "Business hours are invalid" },
          { status: 400 },
        );
      }
      try {
        profileFields.businessHours = JSON.parse(businessHoursField);
      } catch {
        return Response.json(
          { error: "Business hours are invalid" },
          { status: 400 },
        );
      }
    }

    const input = merchantShopProfileUpdateSchema.safeParse(profileFields);
    if (!input.success) {
      return Response.json(
        {
          error: "Review the shop details and correct the highlighted fields.",
          details: input.error.flatten(),
        },
        { status: 400 },
      );
    }

    const storage = await getStorageSystemSettings();
    const logo = await readProductImageUpload(
      formResult.form.get("logoFile"),
      false,
      storage.maxProductImageMb,
    );
    if (!logo.ok) {
      return Response.json({ error: `Logo: ${logo.error}` }, { status: 400 });
    }
    const banner = await readProductImageUpload(
      formResult.form.get("bannerFile"),
      false,
      storage.maxProductImageMb,
    );
    if (!banner.ok) {
      return Response.json({ error: `Banner: ${banner.error}` }, { status: 400 });
    }

    const registration = await readMerchantKycDocument(
      formResult.form.get("registrationDocument"),
      "Business registration",
      false,
      storage.maxKycDocumentMb,
    );
    if (!registration.ok) {
      return Response.json({ error: registration.error }, { status: 400 });
    }
    const identity = await readMerchantKycDocument(
      formResult.form.get("identityDocument"),
      "Owner identity",
      false,
      storage.maxKycDocumentMb,
    );
    if (!identity.ok) {
      return Response.json({ error: identity.error }, { status: 400 });
    }

    let reverification:
      | {
          ownerFullName: string;
          taxId: string | null;
          registrationDocument: NonNullable<typeof registration.document>;
          identityDocument: NonNullable<typeof identity.document>;
        }
      | undefined;
    if (registration.document || identity.document) {
      const currentProfile = await getMerchantShopProfile(seller);
      const verificationInput = merchantKycSubmissionSchema.safeParse({
        ownerFullName: getTextField(formResult.form, "verificationOwnerFullName"),
        businessName: input.data.name ?? currentProfile.name,
        businessAddress:
          input.data.businessAddress ?? currentProfile.businessAddress,
        taxId: getTextField(formResult.form, "verificationTaxId"),
      });
      if (!verificationInput.success) {
        return Response.json(
          {
            error: "Review the verification details and correct the highlighted fields.",
            details: verificationInput.error.flatten(),
          },
          { status: 400 },
        );
      }
      if (!registration.document || !identity.document) {
        return Response.json(
          { error: "Upload both business registration and owner identity documents." },
          { status: 400 },
        );
      }
      reverification = {
        ownerFullName: verificationInput.data.ownerFullName,
        taxId: verificationInput.data.taxId || null,
        registrationDocument: registration.document,
        identityDocument: identity.document,
      };
    }

    const removeLogo = getTextField(formResult.form, "removeLogo") === "true";
    const removeBanner =
      getTextField(formResult.form, "removeBanner") === "true";
    if ((removeLogo && logo.image) || (removeBanner && banner.image)) {
      return Response.json(
        { error: "Choose a new image or remove the current image, not both." },
        { status: 400 },
      );
    }

    const profile = await updateMerchantShopProfile(seller, input.data, {
      ...(removeLogo
        ? { logo: null }
        : logo.image
          ? {
              logo: {
                bytes: new Uint8Array(logo.image.imageData),
                mimeType: logo.image.mimeType,
              },
            }
          : {}),
      ...(removeBanner
        ? { banner: null }
        : banner.image
          ? {
              banner: {
                bytes: new Uint8Array(banner.image.imageData),
                mimeType: banner.image.mimeType,
              },
            }
          : {}),
    }, reverification);

    return Response.json(profile, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof MerchantShopReverificationDocumentsRequiredError) {
      return Response.json(
        {
          error:
            "Your business name or address changed. Upload updated registration and owner identity documents to submit re-verification.",
        },
        { status: 400 },
      );
    }
    if (error instanceof MerchantShopReverificationNotRequiredError) {
      return Response.json(
        { error: "Re-verification documents were submitted without a required business detail change." },
        { status: 409 },
      );
    }
    const authorizationResponse = authorizationErrorResponse(error);
    if (authorizationResponse) return authorizationResponse;
    return apiErrorResponse(
      error,
      "Failed to update merchant shop",
      "Shop details could not be saved",
    );
  }
}
