import type { DonorPhotoUploadItem } from "@/components/donor/PhotoUploadPanel";
import type {
  BackendFoodCategory,
  BackendFoodType,
  BackendGeoPoint,
  BackendQuantityUnit,
} from "@/types/donor";

export interface ListingFormFieldsState {
  foodName: string;
  description: string;
  category: BackendFoodCategory;
  quantity: string;
  quantityUnit: BackendQuantityUnit;
  foodType: BackendFoodType;
  preparedAtLocal: string;
  safeUntilLocal: string;
  pickupAddress: string;
  latitudeInput: string;
  longitudeInput: string;
}

export interface ValidatedListingFields {
  foodName: string;
  description: string | null;
  category: BackendFoodCategory;
  quantity: number;
  quantityUnit: BackendQuantityUnit;
  foodType: BackendFoodType;
  preparedAtIso: string;
  safeUntilIso: string;
  pickupAddress: string;
  location: BackendGeoPoint;
  imageObjectKeys: string[];
}

export function toLocalDateTimeInputValue(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function validateListingFormFields(params: {
  fields: ListingFormFieldsState;
  photos: DonorPhotoUploadItem[];
  requireFutureSafeUntil: boolean;
  nowMs?: number;
}):
  | { ok: true; value: ValidatedListingFields }
  | { ok: false; error: string } {
  const { fields, photos, requireFutureSafeUntil, nowMs = Date.now() } = params;

  const trimmedName = fields.foodName.trim();
  const trimmedDesc = fields.description.trim();
  const trimmedAddress = fields.pickupAddress.trim();
  const parsedQty = Number(fields.quantity);
  const parsedLat = Number(fields.latitudeInput);
  const parsedLng = Number(fields.longitudeInput);

  if (trimmedName.length < 2 || trimmedName.length > 120) {
    return {
      ok: false,
      error: "Food name must be between 2 and 120 characters.",
    };
  }

  if (trimmedDesc.length > 1000) {
    return {
      ok: false,
      error: "Description cannot exceed 1000 characters.",
    };
  }

  if (!Number.isFinite(parsedQty) || parsedQty <= 0 || parsedQty > 100_000) {
    return {
      ok: false,
      error: "Enter a valid positive quantity (up to 100,000).",
    };
  }

  const preparedDate = new Date(fields.preparedAtLocal);
  const safeUntilDate = new Date(fields.safeUntilLocal);
  if (
    Number.isNaN(preparedDate.getTime()) ||
    Number.isNaN(safeUntilDate.getTime())
  ) {
    return {
      ok: false,
      error: "Provide valid preparation and safe-until timestamps.",
    };
  }

  if (safeUntilDate.getTime() <= preparedDate.getTime()) {
    return {
      ok: false,
      error: "Safe-until deadline must be later than preparation time.",
    };
  }

  if (requireFutureSafeUntil && safeUntilDate.getTime() <= nowMs) {
    return {
      ok: false,
      error: "Safe-until deadline cannot be in the past.",
    };
  }

  if (trimmedAddress.length < 5 || trimmedAddress.length > 300) {
    return {
      ok: false,
      error: "Pickup address must be between 5 and 300 characters.",
    };
  }

  if (
    fields.latitudeInput.trim() === "" ||
    fields.longitudeInput.trim() === "" ||
    !Number.isFinite(parsedLat) ||
    !Number.isFinite(parsedLng) ||
    parsedLat < -90 ||
    parsedLat > 90 ||
    parsedLng < -180 ||
    parsedLng > 180
  ) {
    return {
      ok: false,
      error:
        "Enter valid coordinates: latitude (-90 to 90) and longitude (-180 to 180).",
    };
  }

  const hasUploading = photos.some(
    (item) => item.status === "requesting_url" || item.status === "uploading"
  );
  if (hasUploading) {
    return {
      ok: false,
      error: "Wait for in-progress photograph uploads to complete.",
    };
  }

  const hasFailed = photos.some((item) => item.status === "error");
  if (hasFailed) {
    return {
      ok: false,
      error:
        "Retry or remove failed photograph uploads before saving this listing.",
    };
  }

  const imageObjectKeys = photos
    .filter(
      (item): item is DonorPhotoUploadItem & { objectKey: string } =>
        item.status === "uploaded" && typeof item.objectKey === "string"
    )
    .map((item) => item.objectKey);

  return {
    ok: true,
    value: {
      foodName: trimmedName,
      description: trimmedDesc ? trimmedDesc : null,
      category: fields.category,
      quantity: parsedQty,
      quantityUnit: fields.quantityUnit,
      foodType: fields.foodType,
      preparedAtIso: preparedDate.toISOString(),
      safeUntilIso: safeUntilDate.toISOString(),
      pickupAddress: trimmedAddress,
      location: {
        type: "Point",
        coordinates: [parsedLng, parsedLat],
      },
      imageObjectKeys,
    },
  };
}
