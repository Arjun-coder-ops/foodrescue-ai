import { useState, type FormEvent } from "react";
import { CalendarPlus, PackagePlus } from "lucide-react";
import donorImage from "@/assets/stitch-donors.jpg";
import { LinkButton } from "@/components/common";
import {
  FormField,
  formatDateTime,
  ListingTable,
  LocalDataNote,
  SectionTitle,
  WorkspaceHero,
} from "@/components/workspace";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocalRescue } from "@/app/local-rescue-context";
import type { EventPreAlertDraft } from "@/types";

type ListingFilter = "active" | "all" | "rescued";

export function DonorDashboardPage() {
  const { listings, eventPreAlerts, createEventPreAlert } = useLocalRescue();
  const [filter, setFilter] = useState<ListingFilter>("active");
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventName, setEventName] = useState("");
  const [eventAt, setEventAt] = useState("");
  const [expectedMeals, setExpectedMeals] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [eventDistrict, setEventDistrict] = useState("");
  const [eventError, setEventError] = useState("");
  const [eventMessage, setEventMessage] = useState("");

  const active = listings.filter(
    (listing) => listing.status !== "rescued" && listing.status !== "expired",
  );
  const displayedListings =
    filter === "all"
      ? listings
      : filter === "rescued"
        ? listings.filter((listing) => listing.status === "rescued")
        : active;

  const submitEventPreAlert = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const meals = Number(expectedMeals);
    if (
      !eventName.trim() ||
      !pickupAddress.trim() ||
      !eventDistrict.trim() ||
      !Number.isInteger(meals) ||
      meals <= 0 ||
      !eventAt ||
      new Date(eventAt).getTime() <= Date.now()
    ) {
      setEventError("Enter event details, a future time, and a positive portion estimate.");
      setEventMessage("");
      return;
    }

    const draft: EventPreAlertDraft = {
      eventName,
      eventAt,
      expectedMeals: meals,
      pickupAddress,
      district: eventDistrict,
    };
    if (!createEventPreAlert(draft)) {
      setEventError("The event time must be in the future.");
      setEventMessage("");
      return;
    }

    setEventName("");
    setEventAt("");
    setExpectedMeals("");
    setPickupAddress("");
    setEventDistrict("");
    setEventError("");
    setEventMessage("Event notice added to this browser session.");
    setShowEventForm(false);
  };

  return (
    <>
      <WorkspaceHero
        image={donorImage}
        alt="A donor team preparing surplus food for pickup"
        title="Your food batches"
        description="List surplus food and keep its handling details and safe-use window clear."
        action={
          <LinkButton to="/donor/new">
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
            List surplus food
          </LinkButton>
        }
      />

      <LocalDataNote>
        Listings stay in this browser session. They are not yet sent to AWS or shared with other accounts.
      </LocalDataNote>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle
            title="Food batches"
            description="Review each listing and its donor-provided safe-use window."
          />
          <Tabs
            value={filter}
            onValueChange={(value) => {
              if (value === "all" || value === "active" || value === "rescued") {
                setFilter(value);
              }
            }}
          >
            <TabsList aria-label="Filter food batches">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="rescued">Rescued</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ListingTable listings={displayedListings} />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle
            title="Event planning notices"
            description="Keep an upcoming event note for your own planning."
          />
          <Button
            type="button"
            variant="outline"
            aria-expanded={showEventForm}
            onClick={() => setShowEventForm((open) => !open)}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            {showEventForm ? "Close form" : "Add event notice"}
          </Button>
        </div>

        {eventError ? (
          <Alert variant="destructive">
            <AlertDescription>{eventError}</AlertDescription>
          </Alert>
        ) : null}
        {eventMessage ? (
          <Alert variant="success">
            <AlertDescription>{eventMessage}</AlertDescription>
          </Alert>
        ) : null}

        {showEventForm ? (
          <Card>
            <CardHeader>
              <CardTitle>Upcoming event</CardTitle>
              <CardDescription>
                This private note is not a food offer or reservation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitEventPreAlert}>
                <FormField id="event-name" label="Event name">
                  <Input
                    id="event-name"
                    value={eventName}
                    onChange={(event) => setEventName(event.target.value)}
                    required
                  />
                </FormField>
                <FormField id="event-at" label="Event date and time">
                  <Input
                    id="event-at"
                    type="datetime-local"
                    value={eventAt}
                    onChange={(event) => setEventAt(event.target.value)}
                    required
                  />
                </FormField>
                <FormField id="expected-meals" label="Expected portions">
                  <Input
                    id="expected-meals"
                    type="number"
                    min="1"
                    step="1"
                    value={expectedMeals}
                    onChange={(event) => setExpectedMeals(event.target.value)}
                    required
                  />
                </FormField>
                <FormField id="event-district" label="District">
                  <Input
                    id="event-district"
                    value={eventDistrict}
                    onChange={(event) => setEventDistrict(event.target.value)}
                    required
                  />
                </FormField>
                <FormField id="event-location" label="Pickup location">
                  <Input
                    id="event-location"
                    value={pickupAddress}
                    onChange={(event) => setPickupAddress(event.target.value)}
                    required
                  />
                </FormField>
                <div className="flex items-end">
                  <Button type="submit" className="w-full">
                    Save notice
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {eventPreAlerts.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {eventPreAlerts.map((preAlert) => (
              <li key={preAlert.id}>
                <Card>
                  <CardContent className="space-y-1 p-4">
                    <p className="font-medium">{preAlert.eventName}</p>
                    <p className="text-sm text-muted-foreground">
                      {preAlert.expectedMeals} portions
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {preAlert.district}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(preAlert.eventAt)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </>
  );
}
