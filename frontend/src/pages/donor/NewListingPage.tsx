import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ClipboardCheck, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import { LinkButton, PageHeader } from "@/components/common";
import { PhotoUploadPanel, VoiceIntakePanel } from "@/components/donor";
import { Badge } from "@/components/ui/badge";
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
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { FOOD_CATEGORY_LABELS, STORAGE_LABELS } from "@/lib/formatters";
import type {
  DietaryPreference,
  FoodCategory,
  FoodListing,
  StorageRequirement,
  VoiceExtractionPreview,
} from "@/types";

export function NewListingPage() {
  const navigate = useNavigate();
  const { activeUser, createListing } = useFoodRescueStore();

  const [title, setTitle] = useState("Wedding Vegetable & Chicken Biryani Trays");
  const [description, setDescription] = useState(
    "Surplus freshly cooked saffron biryani packed into sealed stainless chafing pans."
  );
  const [donorName, setDonorName] = useState(
    activeUser.role === "donor"
      ? activeUser.organizationName
      : "Royal Orchid Banquet Caterers"
  );
  const [venueType, setVenueType] =
    useState<FoodListing["donorVenueType"]>("caterer");
  const [quantityKg, setQuantityKg] = useState("68");
  const [estimatedMeals, setEstimatedMeals] = useState("200");
  const [dietaryPreference, setDietaryPreference] =
    useState<DietaryPreference>("mixed");
  const [category, setCategory] = useState<FoodCategory>("prepared_hot_meals");
  const [storage, setStorage] = useState<StorageRequirement>("hot_hold");
  const [targetTemp, setTargetTemp] = useState("65°C – 70°C");
  const [packagingSummary, setPackagingSummary] = useState(
    "8 sealed stainless gastro pans"
  );
  const [preparedTime, setPreparedTime] = useState("19:00");
  const [safeWindowHours, setSafeWindowHours] = useState("2.5");
  const [pickupAddress, setPickupAddress] = useState(
    "R.C. Dutt Road, Alkapuri, Vadodara"
  );
  const [district, setDistrict] = useState("Alkapuri");
  const [allergensText, setAllergensText] = useState("Dairy (ghee), Tree nuts");
  const [pickupInstructions, setPickupInstructions] = useState(
    "Enter via Banquet Service Gate 2; ask Chef Vikram."
  );
  const [imageUrl, setImageUrl] = useState<string | null>(heroKitchenImg);
  const [imageFileName, setImageFileName] = useState<string | null>(
    "demo-banquet-trays.jpg"
  );
  const [aiExtractedFlag, setAiExtractedFlag] = useState(false);

  const [checks, setChecks] = useState({
    prepRecorded: false,
    storageConfirmed: false,
    handlingCompleted: false,
    deadlineConfirmed: false,
    declarationAccepted: false,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const handleApplyVoiceExtraction = (extracted: VoiceExtractionPreview) => {
    setTitle(extracted.title);
    setDescription(extracted.description);
    setQuantityKg(String(extracted.quantityKg));
    setEstimatedMeals(String(extracted.estimatedMeals));
    setDietaryPreference(extracted.dietaryPreference);
    setCategory(extracted.category);
    setStorage(extracted.storage);
    setAllergensText(extracted.allergens.join(", "));
    setSafeWindowHours(String(extracted.safeWindowHours));
    setAiExtractedFlag(true);
    toast.success("Simulated AI extraction populated editable fields below");
  };

  const allChecked = Object.values(checks).every(Boolean);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const mealsNum = Number(estimatedMeals);
    const kgNum = Number(quantityKg);
    const hoursNum = Number(safeWindowHours);

    if (!title.trim() || !donorName.trim() || !pickupAddress.trim()) {
      setFormError("Food name, donor organization, and pickup address are required.");
      return;
    }
    if (!Number.isFinite(mealsNum) || mealsNum <= 0 || !Number.isFinite(kgNum) || kgNum <= 0) {
      setFormError("Enter valid positive numbers for quantity (kg) and portions.");
      return;
    }
    if (!Number.isFinite(hoursNum) || hoursNum < 0.5) {
      setFormError("Safe-until window must be at least 0.5 hours.");
      return;
    }
    if (!allChecked) {
      setFormError("Confirm all donor food-handling checklist items before publishing.");
      return;
    }

    setFormError(null);
    const created = createListing({
      title,
      description,
      donorName,
      donorVenueType: venueType,
      category,
      storage,
      dietaryPreference,
      dietaryTags:
        dietaryPreference === "veg" ? ["vegetarian"] : ["halal"],
      allergens: allergensText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      quantityKg: kgNum,
      estimatedMeals: Math.round(mealsNum),
      packagingSummary,
      targetTempCelsius: targetTemp,
      pickupAddress,
      district,
      pickupInstructions,
      preparedAtIso: new Date().toISOString(),
      safeWindowHours: hoursNum,
      imageUrl: imageUrl ?? undefined,
    });

    toast.success(
      `Demo listing published — AI ranked eligible NGOs for ${created.estimatedMeals} portions`
    );
    navigate(`/donor/listings/${created.id}`);
  };

  return (
    <>
      <PageHeader
        title="Start a Food Rescue"
        description="Log surplus food via voice note, photograph upload, or structured manual entry. Review extracted details before dispatching to NGOs."
        action={
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Donor Surplus</span>
          </LinkButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <VoiceIntakePanel onApplyExtraction={handleApplyVoiceExtraction} />
        <PhotoUploadPanel
          imageUrl={imageUrl}
          fileName={imageFileName}
          onChange={(url, name) => {
            setImageUrl(url);
            setImageFileName(name);
          }}
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader className="gap-2 border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardCheck className="h-4 w-4 text-forest" aria-hidden="true" />
                <span>Method 3 &amp; AI Confirmation: Editable Listing Details</span>
              </CardTitle>
              {aiExtractedFlag ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>AI-extracted preview — confirm fields</span>
                </Badge>
              ) : (
                <Badge variant="outline">Manual / editable preview</Badge>
              )}
            </div>
            <CardDescription>
              Donors must review and confirm every extracted quantity, dietary
              label, and safe-use window prior to matching.
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="lst-title">Food name</Label>
              <Input
                id="lst-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-donor">Donor organization</Label>
              <Input
                id="lst-donor"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="lst-desc">Description &amp; preparation notes</Label>
              <Textarea
                id="lst-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-meals">Estimated portions</Label>
              <Input
                id="lst-meals"
                type="number"
                min={1}
                value={estimatedMeals}
                onChange={(e) => setEstimatedMeals(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-kg">Quantity (kg)</Label>
              <Input
                id="lst-kg"
                type="number"
                step="0.5"
                min={1}
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Veg / Non-Veg</Label>
              <Select
                value={dietaryPreference}
                onValueChange={(v) => {
                  if (v) setDietaryPreference(v as DietaryPreference);
                }}
              >
                <SelectTrigger aria-label="Veg or non-veg classification">
                  <span>
                    {dietaryPreference === "veg"
                      ? "Vegetarian only"
                      : dietaryPreference === "non_veg"
                        ? "Non-vegetarian"
                        : "Mixed (Veg & Non-Veg)"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="veg">Vegetarian only</SelectItem>
                  <SelectItem value="non_veg">Non-vegetarian</SelectItem>
                  <SelectItem value="mixed">Mixed (Veg &amp; Non-Veg)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Food category</Label>
              <Select
                value={category}
                onValueChange={(v) => {
                  if (v) setCategory(v as FoodCategory);
                }}
              >
                <SelectTrigger aria-label="Food category">
                  <span>{FOOD_CATEGORY_LABELS[category]}</span>
                </SelectTrigger>
                <SelectContent>
                  {(
                    Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]
                  ).map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {FOOD_CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Storage requirement</Label>
              <Select
                value={storage}
                onValueChange={(v) => {
                  if (v) setStorage(v as StorageRequirement);
                }}
              >
                <SelectTrigger aria-label="Storage requirement">
                  <span>{STORAGE_LABELS[storage]}</span>
                </SelectTrigger>
                <SelectContent>
                  {(
                    Object.keys(STORAGE_LABELS) as StorageRequirement[]
                  ).map((st) => (
                    <SelectItem key={st} value={st}>
                      {STORAGE_LABELS[st]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Venue type</Label>
              <Select
                value={venueType}
                onValueChange={(v) => {
                  if (v) setVenueType(v as FoodListing["donorVenueType"]);
                }}
              >
                <SelectTrigger aria-label="Venue type">
                  <span className="capitalize">{venueType.replace("_", " ")}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="caterer">Caterer / Wedding</SelectItem>
                  <SelectItem value="hotel">Hotel</SelectItem>
                  <SelectItem value="restaurant">Restaurant</SelectItem>
                  <SelectItem value="event_organizer">Event / Hostel</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-prep">Preparation time</Label>
              <Input
                id="lst-prep"
                type="time"
                value={preparedTime}
                onChange={(e) => setPreparedTime(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-safe">Safe-until window (hours from now)</Label>
              <Input
                id="lst-safe"
                type="number"
                step="0.5"
                min={0.5}
                max={24}
                value={safeWindowHours}
                onChange={(e) => setSafeWindowHours(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-temp">Holding temperature</Label>
              <Input
                id="lst-temp"
                value={targetTemp}
                onChange={(e) => setTargetTemp(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-addr">Pickup address</Label>
              <Input
                id="lst-addr"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-district">District / Neighborhood</Label>
              <Input
                id="lst-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-pack">Packaging summary</Label>
              <Input
                id="lst-pack"
                value={packagingSummary}
                onChange={(e) => setPackagingSummary(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="lst-allergens">Allergen information (comma-separated)</Label>
              <Input
                id="lst-allergens"
                value={allergensText}
                onChange={(e) => setAllergensText(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lst-instr">Pickup instructions</Label>
              <Input
                id="lst-instr"
                value={pickupInstructions}
                onChange={(e) => setPickupInstructions(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
              <span>Donor Safety Attestation Checklist</span>
            </CardTitle>
            <CardDescription>
              Operational UI checklist only — completing this form does not
              certify or guarantee food safety on its own.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(
              [
                ["prepRecorded", "Preparation time accurately recorded"],
                [
                  "storageConfirmed",
                  "Storage conditions & holding temperature confirmed",
                ],
                [
                  "handlingCompleted",
                  "Food handling & sealed packaging checklist completed",
                ],
                [
                  "deadlineConfirmed",
                  "Safe-use pickup deadline verified for rescue transit",
                ],
                [
                  "declarationAccepted",
                  "Donor declaration: unserved, hygienic surplus ready for dispatch",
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
                    setChecks((prev) => ({ ...prev, [key]: Boolean(checked) }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}

            {formError ? (
              <p className="text-xs font-medium text-destructive" role="alert">
                {formError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-muted-foreground">
                Submitting ranks eligible NGOs and initiates offer dispatch in
                demo state.
              </span>
              <Button type="submit" size="lg">
                Confirm &amp; Launch Rescue Matching
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </>
  );
}
