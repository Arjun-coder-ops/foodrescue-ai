import { Truck } from "lucide-react";
import volunteerImage from "@/assets/stitch-volunteers.jpg";
import { LocalDataNote, SectionTitle, WorkspaceHero } from "@/components/workspace";
import { Card, CardContent } from "@/components/ui/card";

export function PickupDispatchPage() {
  return (
    <>
      <WorkspaceHero
        image={volunteerImage}
        alt="A volunteer preparing food for a safe handoff"
        title="Pickup dispatch"
        description="Follow assignment, collection, and delivery once a rescue route is shared."
      />

      <LocalDataNote>
        Route records, OTP verification, and delivery proof are not connected to an AWS service yet.
      </LocalDataNote>

      <section className="space-y-4">
        <SectionTitle
          title="Current routes"
          description="Verified route data will appear here after the AWS records API is connected."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-tint text-forest">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium">No pickup routes yet</p>
              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Records stay in the creating account's browser session and are not shared across roles.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
