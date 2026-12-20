import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Edit3,
  ImageOff,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Utensils,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  LinkButton,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import {
  PhotoUploadPanel,
  type DonorPhotoUploadItem,
} from "@/components/donor/PhotoUploadPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useDonorApi } from "@/hooks/useDonorApi";
import {
  toLocalDateTimeInputValue,
  validateListingFormFields,
  type ListingFormFieldsState,
} from "@/lib/listing-form";
import {
  formatDonorApiError,
  type DonorApiClient,
} from "@/services/donor-api";
import {
  BACKEND_FOOD_CATEGORIES,
  BACKEND_FOOD_CATEGORY_LABELS,
  BACKEND_FOOD_TYPES,
  BACKEND_FOOD_TYPE_LABELS,
  BACKEND_LISTING_STATUS_LABELS,
  BACKEND_QUANTITY_UNITS,
  BACKEND_QUANTITY_UNIT_LABELS,
  type BackendFoodCategory,
  type BackendFoodListing,
  type BackendFoodType,
  type BackendListingImageDownload,
  type BackendQuantityUnit,
  type UpdateBackendListingInput,
} from "@/types/donor";

function formStateFromListing(
  listing: BackendFoodListing
): ListingFormFieldsState {
  const [longitude, latitude] = listing.location.coordinates;
  return {
    foodName: listing.foodName,
    description: listing.description ?? "",
    category: listing.category,
    quantity: String(listing.quantity),
    quantityUnit: listing.quantityUnit,
    foodType: listing.foodType,
    preparedAtLocal: toLocalDateTimeInputValue(listing.preparedAt),
    safeUntilLocal: toLocalDateTimeInputValue(listing.safeUntil),
    pickupAddress: listing.pickupAddress,
    latitudeInput: String(latitude),
    longitudeInput: String(longitude),
  };
}

function photoItemsFromListing(
  listing: BackendFoodListing,
  imageDownloads: BackendListingImageDownload[]
): DonorPhotoUploadItem[] {
  const downloadByKey = new Map(
    imageDownloads.map((item) => [item.objectKey, item])
  );
  return listing.images.map((img, idx) => {
    const download = downloadByKey.get(img.objectKey);
    return {
      localId: `existing-${idx}-${img.uploadedAt}`,
      fileName: `Photograph ${idx + 1}`,
      previewUrl: download?.url ?? null,
      objectKey: img.objectKey,
      status: "uploaded",
      progress: 100,
    };
  });
}

export interface ListingDetailPageProps {
  readonly donorApi?: DonorApiClient;
}

export function ListingDetailPage(props: ListingDetailPageProps = {}) {
  const { id } = useParams();
  const defaultDonorApi = useDonorApi();
  const donorApi = props.donorApi ?? defaultDonorApi;

  const [listing, setListing] = useState<BackendFoodListing | null>(null);
  const [imageDownloads, setImageDownloads] = useState<
    BackendListingImageDownload[]
  >([]);
  const [brokenImageKeys, setBrokenImageKeys] = useState<Set<string>>(
    () => new Set()
  );

  const [loading, setLoading] = useState(true);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [imagesError, setImagesError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editFields, setEditFields] = useState<ListingFormFieldsState | null>(
    null
  );
  const [editPhotos, setEditPhotos] = useState<DonorPhotoUploadItem[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadImages = useCallback(
    async (listingId: string) => {
      setImagesLoading(true);
      setImagesError(null);
      setBrokenImageKeys(new Set());
      try {
        const result = await donorApi.getMyListingImages(listingId);
        setImageDownloads(result.images);
      } catch (error: unknown) {
        setImagesError(formatDonorApiError(error));
      } finally {
        setImagesLoading(false);
      }
    },
    [donorApi]
  );

  const triggerReloadListing = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchDetail() {
      if (!id) {
        setLoadError("Missing listing ID.");
        setLoading(false);
        return;
      }

      try {
        const fetched = await donorApi.getMyListing(id);
        if (cancelled) return;
        setListing(fetched);
        setLoadError(null);
        if (fetched.images.length > 0) {
          setImagesLoading(true);
          setImagesError(null);
          setBrokenImageKeys(new Set());
          try {
            const imgsResult = await donorApi.getMyListingImages(fetched.id);
            if (!cancelled) {
              setImageDownloads(imgsResult.images);
            }
          } catch (imgErr: unknown) {
            if (!cancelled) {
              setImagesError(formatDonorApiError(imgErr));
            }
          } finally {
            if (!cancelled) {
              setImagesLoading(false);
            }
          }
        } else {
          setImageDownloads([]);
          setImagesError(null);
        }
      } catch (error: unknown) {
        if (cancelled) return;
        setLoadError(formatDonorApiError(error));
        setListing(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [donorApi, id, refreshNonce]);

  const startEditing = () => {
    if (!listing) return;
    setEditFields(formStateFromListing(listing));
    setEditPhotos(photoItemsFromListing(listing, imageDownloads));
    setEditError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setEditError(null);
  };

  const handleSaveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!listing || !editFields || saving) return;

    const validated = validateListingFormFields({
      fields: editFields,
      photos: editPhotos,
      requireFutureSafeUntil: false,
    });
    if (!validated.ok) {
      setEditError(validated.error);
      return;
    }

    const v = validated.value;
    const payload: UpdateBackendListingInput = {};

    if (v.foodName !== listing.foodName) payload.foodName = v.foodName;
    if ((v.description ?? null) !== (listing.description ?? null)) {
      payload.description = v.description;
    }
    if (v.category !== listing.category) payload.category = v.category;
    if (v.quantity !== listing.quantity) payload.quantity = v.quantity;
    if (v.quantityUnit !== listing.quantityUnit) {
      payload.quantityUnit = v.quantityUnit;
    }
    if (v.foodType !== listing.foodType) payload.foodType = v.foodType;
    if (
      new Date(v.preparedAtIso).getTime() !==
      new Date(listing.preparedAt).getTime()
    ) {
      payload.preparedAt = v.preparedAtIso;
    }
    if (
      new Date(v.safeUntilIso).getTime() !==
      new Date(listing.safeUntil).getTime()
    ) {
      if (new Date(v.safeUntilIso).getTime() <= Date.now()) {
        setEditError("Updated safe-until deadline cannot be in the past.");
        return;
      }
      payload.safeUntil = v.safeUntilIso;
    }
    if (v.pickupAddress !== listing.pickupAddress) {
      payload.pickupAddress = v.pickupAddress;
    }
    if (
      v.location.coordinates[0] !== listing.location.coordinates[0] ||
      v.location.coordinates[1] !== listing.location.coordinates[1]
    ) {
      payload.location = v.location;
    }

    const existingKeys = listing.images.map((img) => img.objectKey);
    const imagesChanged =
      v.imageObjectKeys.length !== existingKeys.length ||
      v.imageObjectKeys.some((key, idx) => key !== existingKeys[idx]);
    if (imagesChanged) {
      payload.imageObjectKeys = v.imageObjectKeys;
    }

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setEditError(null);
    setSaving(true);
    try {
      const updated = await donorApi.updateMyListing(listing.id, payload);
      setListing(updated);
      setEditing(false);
      toast.success("Listing updated");
      if (imagesChanged) {
        if (updated.images.length > 0) {
          await loadImages(updated.id);
        } else {
          setImageDownloads([]);
        }
      }
    } catch (error: unknown) {
      const message = formatDonorApiError(error);
      setEditError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelListing = async () => {
    if (!listing || cancelling) return;
    setCancelling(true);
    try {
      const cancelled = await donorApi.cancelMyListing(listing.id);
      setListing(cancelled);
      setEditing(false);
      toast.success("Food listing cancelled");
    } catch (error: unknown) {
      const message = formatDonorApiError(error);
      toast.error(message);
      triggerReloadListing();
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div aria-label="Loading listing details" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 lg:col-span-7" />
          <Skeleton className="h-80 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (loadError || !listing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Listing unavailable</CardTitle>
          <CardDescription>
            {loadError ??
              "The requested food listing could not be retrieved."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={triggerReloadListing}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Donor Surplus</span>
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  const isMutable =
    listing.status === "available" || listing.status === "reserved";
  const editHasUploading = editPhotos.some(
    (p) => p.status === "requesting_url" || p.status === "uploading"
  );

  return (
    <>
      <PageHeader
        title={listing.foodName}
        description={listing.pickupAddress}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="listing" status={listing.status} />
            <SafeWindowCountdown
              expiresAt={listing.safeUntil}
              status={listing.status}
            />
            {isMutable && !editing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cancelling}
                onClick={startEditing}
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit listing</span>
              </Button>
            ) : null}
            {isMutable ? (
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={cancelling || saving}
                    >
                      {cancelling ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Cancel listing</span>
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Cancel this surplus food listing?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Cancelling marks this listing permanently cancelled and
                      prevents new NGO reservations. This action cannot be
                      undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep listing</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => void handleCancelListing()}
                    >
                      Confirm cancellation
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            <LinkButton to="/donor" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All listings</span>
            </LinkButton>
          </div>
        }
      />

      {editing && editFields ? (
        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-6">
          <PhotoUploadPanel
            items={editPhotos}
            onItemsChange={setEditPhotos}
            donorApi={donorApi}
            disabled={saving}
            title="Edit Listing Photographs"
            description="Keep existing photos, remove photos, or upload new images via S3 presigned URLs (max 5 total)."
          />

          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">Edit Listing Details</CardTitle>
              <CardDescription>
                Only editable fields permitted by the backend are submitted.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="edit-food-name">Food name</Label>
                <Input
                  id="edit-food-name"
                  value={editFields.foodName}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, foodName: e.target.value } : prev
                    )
                  }
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  rows={2}
                  value={editFields.description}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev
                    )
                  }
                  maxLength={1000}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-quantity">Quantity</Label>
                <Input
                  id="edit-quantity"
                  type="number"
                  step="any"
                  min="0.1"
                  value={editFields.quantity}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, quantity: e.target.value } : prev
                    )
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Quantity unit</Label>
                <Select
                  value={editFields.quantityUnit}
                  onValueChange={(v) => {
                    if (v) {
                      setEditFields((prev) =>
                        prev
                          ? { ...prev, quantityUnit: v as BackendQuantityUnit }
                          : prev
                      );
                    }
                  }}
                >
                  <SelectTrigger aria-label="Quantity unit">
                    <span>
                      {BACKEND_QUANTITY_UNIT_LABELS[editFields.quantityUnit]}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {BACKEND_QUANTITY_UNITS.map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {BACKEND_QUANTITY_UNIT_LABELS[unit]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Food type</Label>
                <Select
                  value={editFields.foodType}
                  onValueChange={(v) => {
                    if (v) {
                      setEditFields((prev) =>
                        prev ? { ...prev, foodType: v as BackendFoodType } : prev
                      );
                    }
                  }}
                >
                  <SelectTrigger aria-label="Food type">
                    <span>{BACKEND_FOOD_TYPE_LABELS[editFields.foodType]}</span>
                  </SelectTrigger>
                  <SelectContent>
                    {BACKEND_FOOD_TYPES.map((ft) => (
                      <SelectItem key={ft} value={ft}>
                        {BACKEND_FOOD_TYPE_LABELS[ft]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Food category</Label>
                <Select
                  value={editFields.category}
                  onValueChange={(v) => {
                    if (v) {
                      setEditFields((prev) =>
                        prev
                          ? { ...prev, category: v as BackendFoodCategory }
                          : prev
                      );
                    }
                  }}
                >
                  <SelectTrigger aria-label="Food category">
                    <span>
                      {BACKEND_FOOD_CATEGORY_LABELS[editFields.category]}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {BACKEND_FOOD_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {BACKEND_FOOD_CATEGORY_LABELS[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-prepared-at">Prepared at</Label>
                <Input
                  id="edit-prepared-at"
                  type="datetime-local"
                  value={editFields.preparedAtLocal}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev
                        ? { ...prev, preparedAtLocal: e.target.value }
                        : prev
                    )
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-safe-until">Safe-until deadline</Label>
                <Input
                  id="edit-safe-until"
                  type="datetime-local"
                  value={editFields.safeUntilLocal}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev
                        ? { ...prev, safeUntilLocal: e.target.value }
                        : prev
                    )
                  }
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="edit-pickup-address">Pickup address</Label>
                <Input
                  id="edit-pickup-address"
                  value={editFields.pickupAddress}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, pickupAddress: e.target.value } : prev
                    )
                  }
                  maxLength={300}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-latitude">Latitude (-90 to 90)</Label>
                <Input
                  id="edit-latitude"
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={editFields.latitudeInput}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, latitudeInput: e.target.value } : prev
                    )
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-longitude">Longitude (-180 to 180)</Label>
                <Input
                  id="edit-longitude"
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={editFields.longitudeInput}
                  onChange={(e) =>
                    setEditFields((prev) =>
                      prev ? { ...prev, longitudeInput: e.target.value } : prev
                    )
                  }
                  required
                />
              </div>

              {editError ? (
                <div className="sm:col-span-2 lg:col-span-3">
                  <Alert variant="destructive">
                    <AlertTitle>Unable to save changes</AlertTitle>
                    <AlertDescription>{editError}</AlertDescription>
                  </Alert>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 sm:col-span-2 lg:col-span-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={cancelEditing}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Discard</span>
                </Button>
                <Button
                  type="submit"
                  disabled={saving || editHasUploading}
                >
                  {saving ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>Save changes</span>
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Surplus batch details</CardTitle>
              <CardDescription>
                {listing.description ??
                  "No additional preparation notes provided."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {listing.images.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Attached photographs ({listing.images.length})
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={imagesLoading}
                      onClick={() => void loadImages(listing.id)}
                    >
                      <RefreshCw
                        className={
                          imagesLoading
                            ? "h-3.5 w-3.5 animate-spin"
                            : "h-3.5 w-3.5"
                        }
                        aria-hidden="true"
                      />
                      <span>Refresh image links</span>
                    </Button>
                  </div>

                  {imagesError ? (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <AlertTitle>Photograph URLs unavailable</AlertTitle>
                      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        <span>{imagesError}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void loadImages(listing.id)}
                        >
                          Retry
                        </Button>
                      </AlertDescription>
                    </Alert>
                  ) : imagesLoading ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {listing.images.map((_, idx) => (
                        <Skeleton key={idx} className="aspect-[16/10] w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {imageDownloads.map((img, idx) => {
                        const isBroken = brokenImageKeys.has(img.objectKey);
                        if (isBroken) {
                          return (
                            <div
                              key={img.objectKey}
                              className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground"
                            >
                              <ImageOff className="h-5 w-5" aria-hidden="true" />
                              <span>
                                Photograph {idx + 1} link expired or
                                inaccessible
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void loadImages(listing.id)}
                              >
                                Refresh link
                              </Button>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={img.objectKey}
                            className="overflow-hidden rounded-lg border border-border bg-muted/20"
                          >
                            <img
                              src={img.url}
                              alt={`${listing.foodName} photograph ${idx + 1}`}
                              className="aspect-[16/10] w-full object-cover"
                              onError={() =>
                                setBrokenImageKeys((prev) => {
                                  const next = new Set(prev);
                                  next.add(img.objectKey);
                                  return next;
                                })
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No photographs attached to this listing.
                </div>
              )}

              <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-forest" aria-hidden="true" />
                  <span className="font-semibold text-foreground">
                    {listing.quantity}{" "}
                    {BACKEND_QUANTITY_UNIT_LABELS[listing.quantityUnit]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">
                    {BACKEND_FOOD_CATEGORY_LABELS[listing.category]}
                  </Badge>
                  <Badge variant="outline">
                    {BACKEND_FOOD_TYPE_LABELS[listing.foodType]}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Prepared:{" "}
                    {new Date(listing.preparedAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Safe until:{" "}
                    {new Date(listing.safeUntil).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin className="h-4 w-4 text-forest" aria-hidden="true" />
                  <span>
                    {listing.pickupAddress} (
                    {listing.location.coordinates[1].toFixed(4)},{" "}
                    {listing.location.coordinates[0].toFixed(4)})
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Listing Lifecycle</CardTitle>
              <CardDescription>
                Current status: {BACKEND_LISTING_STATUS_LABELS[listing.status]}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-muted-foreground">
              <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-4">
                <div className="flex justify-between">
                  <span>Status</span>
                  <span className="font-medium text-foreground">
                    {BACKEND_LISTING_STATUS_LABELS[listing.status]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Created</span>
                  <span className="tabular-nums">
                    {new Date(listing.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Last updated</span>
                  <span className="tabular-nums">
                    {new Date(listing.updatedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {!isMutable ? (
                <Alert>
                  <AlertTitle>Editing and cancellation locked</AlertTitle>
                  <AlertDescription>
                    Listings in &ldquo;
                    {BACKEND_LISTING_STATUS_LABELS[listing.status]}&rdquo; state
                    cannot be edited or cancelled.
                  </AlertDescription>
                </Alert>
              ) : (
                <p>
                  You can update quantities, descriptions, safe-until deadlines,
                  pickup coordinates, or photographs while this batch remains
                  available or reserved. NGO matching and pickup OTP workflows
                  will connect in the next integration phases.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
