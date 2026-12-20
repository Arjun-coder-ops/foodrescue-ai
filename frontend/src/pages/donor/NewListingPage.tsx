import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  Loader2,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { LinkButton, PageHeader } from "@/components/common";
import {
  PhotoUploadPanel,
  type DonorPhotoUploadItem,
} from "@/components/donor/PhotoUploadPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDonorApi } from "@/hooks/useDonorApi";
import {
  toLocalDateTimeInputValue,
  validateListingFormFields,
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
  BACKEND_QUANTITY_UNITS,
  BACKEND_QUANTITY_UNIT_LABELS,
  type BackendFoodCategory,
  type BackendFoodType,
  type BackendQuantityUnit,
} from "@/types/donor";

export interface NewListingPageProps {
  readonly donorApi?: DonorApiClient;
}

export function NewListingPage(props: NewListingPageProps = {}) {
  const navigate = useNavigate();
  const defaultDonorApi = useDonorApi();
  const donorApi = props.donorApi ?? defaultDonorApi;

  const [foodName, setFoodName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<BackendFoodCategory>("cooked_meal");
  const [quantity, setQuantity] = useState("");
  const [quantityUnit, setQuantityUnit] =
    useState<BackendQuantityUnit>("plates");
  const [foodType, setFoodType] = useState<BackendFoodType>("vegetarian");

  const [preparedAtLocal, setPreparedAtLocal] = useState(() =>
    toLocalDateTimeInputValue(new Date())
  );
  const [safeUntilLocal, setSafeUntilLocal] = useState(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 3 * 3_600_000))
  );
  const [pickupAddress, setPickupAddress] = useState("");
  const [latitudeInput, setLatitudeInput] = useState("");
  const [longitudeInput, setLongitudeInput] = useState("");
  const [locating, setLocating] = useState(false);

  const [photos, setPhotos] = useState<DonorPhotoUploadItem[]>([]);

  const [checks, setChecks] = useState({
    prepRecorded: false,
    storageConfirmed: false,
    handlingCompleted: false,
    deadlineConfirmed: false,
    declarationAccepted: false,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const allChecked = Object.values(checks).every(Boolean);
  const hasUploadingPhotos = photos.some(
    (item) => item.status === "requesting_url" || item.status === "uploading"
  );

  const handleUseBrowserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFormError(
        "Browser geolocation is unavailable. Enter latitude and longitude manually."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitudeInput(position.coords.latitude.toFixed(6));
        setLongitudeInput(position.coords.longitude.toFixed(6));
        setLocating(false);
        toast.success("Coordinates populated from browser location");
      },
      () => {
        setLocating(false);
        setFormError(
          "Could not read browser location. Enter latitude and longitude manually."
        );
      },
      { timeout: 10_000 }
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const validated = validateListingFormFields({
      fields: {
        foodName,
        description,
        category,
        quantity,
        quantityUnit,
        foodType,
        preparedAtLocal,
        safeUntilLocal,
        pickupAddress,
        latitudeInput,
        longitudeInput,
      },
      photos,
      requireFutureSafeUntil: true,
    });

    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }

    if (!allChecked) {
      setFormError(
        "Confirm all donor food-handling checklist items before publishing."
      );
      return;
    }

    const v = validated.value;

    setFormError(null);
    setSubmitting(true);

    try {
      const created = await donorApi.createListing({
        foodName: v.foodName,
        ...(v.description ? { description: v.description } : {}),
        category: v.category,
        quantity: v.quantity,
        quantityUnit: v.quantityUnit,
        foodType: v.foodType,
        preparedAt: v.preparedAtIso,
        safeUntil: v.safeUntilIso,
        pickupAddress: v.pickupAddress,
        location: v.location,
        imageObjectKeys: v.imageObjectKeys,
      });

      toast.success("Surplus food listing created");
      navigate(`/donor/listings/${created.id}`);
    } catch (error: unknown) {
      const message = formatDonorApiError(error);
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Start a Food Rescue"
        description="Log surplus food details, upload photographs to private S3 storage, and confirm pickup deadlines."
        action={
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Donor Surplus</span>
          </LinkButton>
        }
      />

      <PhotoUploadPanel
        items={photos}
        onItemsChange={setPhotos}
        donorApi={donorApi}
        disabled={submitting}
      />

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <Card>
          <CardHeader className="gap-2 border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck
                className="h-4 w-4 text-forest"
                aria-hidden="true"
              />
              <span>Surplus Listing Details</span>
            </CardTitle>
            <CardDescription>
              All fields map directly to the FoodRescue backend listing schema.
              Donor preparation and safe-until times require explicit confirmation.
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="lst-food-name">Food name</Label>
              <Input
                id="lst-food-name"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g., Fresh Vegetable Pulao Trays"
                maxLength={120}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="lst-description">
                Description &amp; handling notes (optional)
              </Label>
              <Textarea
                id="lst-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sealed stainless containers, allergens, or gate instructions"
                maxLength={1000}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-quantity">Quantity</Label>
              <Input
                id="lst-quantity"
                type="number"
                step="any"
                min="0.1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g., 80"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Quantity unit</Label>
              <Select
                value={quantityUnit}
                onValueChange={(v) => {
                  if (v) setQuantityUnit(v as BackendQuantityUnit);
                }}
              >
                <SelectTrigger aria-label="Quantity unit">
                  <span>{BACKEND_QUANTITY_UNIT_LABELS[quantityUnit]}</span>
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
                value={foodType}
                onValueChange={(v) => {
                  if (v) setFoodType(v as BackendFoodType);
                }}
              >
                <SelectTrigger aria-label="Food type">
                  <span>{BACKEND_FOOD_TYPE_LABELS[foodType]}</span>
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
                value={category}
                onValueChange={(v) => {
                  if (v) setCategory(v as BackendFoodCategory);
                }}
              >
                <SelectTrigger aria-label="Food category">
                  <span>{BACKEND_FOOD_CATEGORY_LABELS[category]}</span>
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
              <Label htmlFor="lst-prepared-at">Prepared at</Label>
              <Input
                id="lst-prepared-at"
                type="datetime-local"
                value={preparedAtLocal}
                onChange={(e) => setPreparedAtLocal(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-safe-until">Safe-until deadline</Label>
              <Input
                id="lst-safe-until"
                type="datetime-local"
                value={safeUntilLocal}
                onChange={(e) => setSafeUntilLocal(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="lst-pickup-address">Pickup address</Label>
              <Input
                id="lst-pickup-address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Street address, landmark, city"
                maxLength={300}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-latitude">Latitude (-90 to 90)</Label>
              <Input
                id="lst-latitude"
                type="number"
                step="any"
                min={-90}
                max={90}
                value={latitudeInput}
                onChange={(e) => setLatitudeInput(e.target.value)}
                placeholder="e.g., 22.3072"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-longitude">Longitude (-180 to 180)</Label>
              <Input
                id="lst-longitude"
                type="number"
                step="any"
                min={-180}
                max={180}
                value={longitudeInput}
                onChange={(e) => setLongitudeInput(e.target.value)}
                placeholder="e.g., 73.1812"
                required
              />
            </div>

            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                disabled={locating || submitting}
                onClick={handleUseBrowserLocation}
              >
                {locating ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Use browser coordinates</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert
                className="h-4 w-4 text-warning"
                aria-hidden="true"
              />
              <span>Donor Handling Confirmation Checklist</span>
            </CardTitle>
            <CardDescription>
              Donor-reported preparation time and safe-until deadline only — the
              platform does not independently inspect or certify food safety.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(
              [
                ["prepRecorded", "Preparation timestamp accurately recorded"],
                [
                  "storageConfirmed",
                  "Storage conditions & temperature handling confirmed",
                ],
                [
                  "handlingCompleted",
                  "Hygienic sealed packaging completed prior to pickup",
                ],
                [
                  "deadlineConfirmed",
                  "Safe-until consumption deadline verified",
                ],
                [
                  "declarationAccepted",
                  "Unserved surplus batch ready for collection",
                ],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted/25 px-3.5 py-2.5 text-sm text-foreground"
              >
                <Checkbox
                  checked={checks[key]}
                  onCheckedChange={(checked) =>
                    setChecks((prev) => ({
                      ...prev,
                      [key]: Boolean(checked),
                    }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}

            {formError ? (
              <Alert variant="destructive">
                <AlertTitle>Cannot publish listing</AlertTitle>
                <AlertDescription className="space-y-1">
                  <p>{formError}</p>
                  {photos.some((p) => p.status === "uploaded") ? (
                    <p className="text-xs opacity-90">
                      Uploaded photographs remain attached above so you can fix
                      fields and retry without re-uploading. Unreferenced
                      abandoned uploads rely on S3 bucket lifecycle expiration.
                    </p>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-muted-foreground">
                Submits directly to POST /api/v1/listings with verified S3 image
                keys.
              </span>
              <Button
                type="submit"
                size="lg"
                disabled={submitting || hasUploadingPhotos}
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Publishing listing...</span>
                  </>
                ) : (
                  <span>Publish Food Listing</span>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </>
  );
}
