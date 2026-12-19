import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mic, PackagePlus, Upload } from "lucide-react";
import { LinkButton } from "@/components/common";
import { useLocalRescue, type ListingDraft } from "@/app/local-rescue-context";
import { FormField, LocalDataNote, PageIntro } from "@/components/workspace";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OnboardingStepper } from "@/components/ui/ix-onboarding-stepper";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DietaryTag, FoodCategory, StorageRequirement } from "@/types";

const CATEGORIES: { value: FoodCategory; label: string }[] = [
  { value: "prepared_hot_meals", label: "Prepared meals" },
  { value: "fresh_produce", label: "Fresh produce" },
  { value: "bakery_pastry", label: "Bakery and bread" },
  { value: "dairy_chilled", label: "Chilled dairy and proteins" },
  { value: "packaged_pantry", label: "Packaged pantry food" },
];

const STORAGE_OPTIONS: { value: StorageRequirement; label: string }[] = [
  { value: "hot_hold", label: "Hot hold" },
  { value: "chilled", label: "Chilled" },
  { value: "frozen", label: "Frozen" },
  { value: "ambient", label: "Ambient" },
];

const DIETARY_TAGS: DietaryTag[] = [
  "vegetarian",
  "vegan",
  "halal",
  "gluten_free",
  "dairy_free",
  "nut_free",
];

interface SpeechResultEvent extends Event {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  start: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function isFoodCategory(value: string | null): value is FoodCategory {
  return CATEGORIES.some((category) => category.value === value);
}

function isStorageRequirement(value: string | null): value is StorageRequirement {
  return STORAGE_OPTIONS.some((storage) => storage.value === value);
}

function readDietaryTags(value: string): DietaryTag[] {
  return value
    .split(",")
    .map((tag) => tag.trim().toLowerCase().replaceAll(" ", "_"))
    .filter((tag): tag is DietaryTag =>
      DIETARY_TAGS.some((allowedTag) => allowedTag === tag),
    );
}

function getTemperatureLabel(storage: StorageRequirement) {
  const temperature: Record<StorageRequirement, string> = {
    hot_hold: "63°C or higher",
    chilled: "0°C to 4°C",
    frozen: "-18°C or colder",
    ambient: "Dry, room-temperature storage",
  };
  return temperature[storage];
}

export function NewListingPage() {
  const navigate = useNavigate();
  const { createListing } = useLocalRescue();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [category, setCategory] = useState<FoodCategory>("prepared_hot_meals");
  const [storage, setStorage] = useState<StorageRequirement>("hot_hold");
  const [quantityKg, setQuantityKg] = useState("");
  const [estimatedMeals, setEstimatedMeals] = useState("");
  const [allergens, setAllergens] = useState("");
  const [dietary, setDietary] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [deadlineHours, setDeadlineHours] = useState("2");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [formError, setFormError] = useState("");

  const parsedQuantity = Number(quantityKg);
  const parsedMeals = Number(estimatedMeals);
  const parsedDeadline = Number(deadlineHours);
  const steps = useMemo(
    () => [
      {
        id: "food",
        label: "Food",
        title: "Describe the surplus",
        description: "Add the food details. Review every field before sharing.",
        complete: Boolean(title.trim() && description.trim()),
        content: (
          <div className="space-y-5">
            <FormField id="listing-title" label="Food batch name">
              <Input
                id="listing-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Roasted vegetable trays"
                required
              />
            </FormField>
            <FormField
              id="listing-description"
              label="What is available?"
              hint="Include what was prepared and anything a receiving kitchen should know."
            >
              <Textarea
                id="listing-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Freshly prepared, sealed, and ready for collection."
                rows={4}
                required
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground hover:bg-muted/50">
                <Upload className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  {photoName || "Add a food photo"}
                </span>
                <Input
                  type="file"
                  accept="image/*"
                  className="sr-only !size-px !p-0"
                  onChange={(event) =>
                    setPhotoName(event.target.files?.[0]?.name ?? "")
                  }
                  aria-label="Add a food photo"
                />
              </label>
              <Button
                type="button"
                variant="outline"
                className="min-h-14 justify-start"
                onClick={() => startVoiceEntry(setDescription, setVoiceMessage)}
              >
                <Mic className="h-4 w-4 text-forest" aria-hidden="true" />
                Describe by voice
              </Button>
            </div>
            {voiceMessage ? (
              <Alert variant={voiceMessage.startsWith("Voice captured") ? "success" : "warning"}>
                <AlertDescription>{voiceMessage}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        ),
      },
      {
        id: "handling",
        label: "Handling",
        title: "Add amount and handling",
        description: "Clear quantities, allergens, and storage needs help kitchens decide.",
        complete: parsedQuantity > 0 && parsedMeals > 0,
        content: (
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="food-category" label="Food type">
              <Select
                value={category}
                onValueChange={(value) => {
                  if (isFoodCategory(value)) setCategory(value);
                }}
              >
                <SelectTrigger id="food-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="storage-requirement" label="Storage requirement">
              <Select
                value={storage}
                onValueChange={(value) => {
                  if (isStorageRequirement(value)) setStorage(value);
                }}
              >
                <SelectTrigger id="storage-requirement">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STORAGE_OPTIONS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-2 text-xs text-muted-foreground">
                Target: {getTemperatureLabel(storage)}. Confirm safe handling with your team.
              </p>
            </FormField>
            <FormField id="quantity-kg" label="Food weight (kg)">
              <Input
                id="quantity-kg"
                type="number"
                min="0.1"
                step="0.1"
                value={quantityKg}
                onChange={(event) => setQuantityKg(event.target.value)}
                placeholder="18"
                required
              />
            </FormField>
            <FormField id="estimated-meals" label="Estimated portions">
              <Input
                id="estimated-meals"
                type="number"
                min="1"
                step="1"
                value={estimatedMeals}
                onChange={(event) => setEstimatedMeals(event.target.value)}
                placeholder="45"
                required
              />
            </FormField>
            <FormField
              id="allergens"
              label="Allergens"
              hint="Enter declared allergens separated by commas. Use “None declared” if appropriate."
            >
              <Input
                id="allergens"
                value={allergens}
                onChange={(event) => setAllergens(event.target.value)}
                placeholder="Wheat, milk"
              />
            </FormField>
            <FormField
              id="dietary-tags"
              label="Dietary suitability"
              hint="Optional. Separate tags with commas, such as vegetarian or halal."
            >
              <Input
                id="dietary-tags"
                value={dietary}
                onChange={(event) => setDietary(event.target.value)}
                placeholder="vegetarian, halal"
              />
            </FormField>
          </div>
        ),
      },
      {
        id: "pickup",
        label: "Pickup",
        title: "Set a pickup and safe-use window",
        description: "Give the volunteer a clear location and the receiving kitchen enough time.",
        complete:
          Boolean(pickupAddress.trim() && district.trim()) &&
          parsedDeadline > 0 &&
          parsedDeadline <= 24,
        content: (
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="pickup-address" label="Pickup location">
              <Input
                id="pickup-address"
                value={pickupAddress}
                onChange={(event) => setPickupAddress(event.target.value)}
                placeholder="Loading bay, street, or entrance"
                required
              />
            </FormField>
            <FormField id="district" label="Neighborhood or district">
              <Input
                id="district"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                placeholder="Central district"
                required
              />
            </FormField>
            <FormField
              id="deadline-hours"
              label="Safe-use window (hours from now)"
              hint="This is a donor-provided estimate, not a food-safety assessment."
            >
              <Input
                id="deadline-hours"
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                value={deadlineHours}
                onChange={(event) => setDeadlineHours(event.target.value)}
                required
              />
            </FormField>
            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <p className="text-sm font-medium text-foreground">Before publishing</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Check the food, confirm the declared allergens, and choose a realistic safe-use deadline.
              </p>
            </div>
          </div>
        ),
      },
    ],
    [
      allergens,
      category,
      description,
      dietary,
      deadlineHours,
      district,
      estimatedMeals,
      parsedDeadline,
      parsedMeals,
      parsedQuantity,
      photoName,
      pickupAddress,
      quantityKg,
      storage,
      title,
      voiceMessage,
    ],
  );

  const publishListing = () => {
    if (
      !title.trim() ||
      !description.trim() ||
      parsedQuantity <= 0 ||
      parsedMeals <= 0 ||
      !pickupAddress.trim() ||
      !district.trim() ||
      parsedDeadline <= 0 ||
      parsedDeadline > 24
    ) {
      setFormError("Complete the required fields and review your safe-use window.");
      return;
    }

    const draft: ListingDraft = {
      title,
      description,
      category,
      storage,
      quantityKg: parsedQuantity,
      estimatedMeals: parsedMeals,
      pickupAddress,
      district,
      allergens: allergens
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      dietaryTags: readDietaryTags(dietary),
      deadlineMinutes: Math.round(parsedDeadline * 60),
    };

    try {
      createListing(draft);
      navigate("/donor");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "The listing could not be saved.",
      );
    }
  };

  return (
    <>
      <PageIntro
        title="Create a food listing"
        description="Share a clear description so a nearby kitchen can decide while the food is still usable."
        action={
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to batches
          </LinkButton>
        }
      />
      <LocalDataNote>
        Listings stay in this browser session and are not synced to AWS or other accounts yet.
      </LocalDataNote>
      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}
      <div className="mx-auto max-w-4xl">
        <OnboardingStepper
          steps={steps}
          index={step}
          onIndexChange={setStep}
          progressStyle="segments"
          labelMode="all"
          nextLabel="Continue"
          backLabel="Previous"
          finishLabel="Save local test listing"
          onComplete={publishListing}
          className="rounded-xl"
        />
      </div>
      <p className="mx-auto flex max-w-4xl items-center gap-2 text-xs text-muted-foreground">
        <PackagePlus className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
        This entry stays in your current browser session and will not sync to another account.
      </p>
    </>
  );
}

function startVoiceEntry(
  onTranscript: (value: string) => void,
  onMessage: (value: string) => void,
) {
  type SpeechWindow = Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const speechWindow = window as SpeechWindow;
  const Recognition =
    speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

  if (!Recognition) {
    onMessage("Voice input is not supported here. Type the food details instead.");
    return;
  }

  try {
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onTranscript(transcript);
        onMessage("Voice captured. Review the transcript before continuing.");
      } else {
        onMessage("No speech was captured. Type the food details instead.");
      }
    };
    recognition.onerror = () => {
      onMessage("Voice entry did not finish. Type the food details instead.");
    };
    recognition.start();
    onMessage("Listening for a food description…");
  } catch {
    onMessage("Voice entry could not start. Type the food details instead.");
  }
}
