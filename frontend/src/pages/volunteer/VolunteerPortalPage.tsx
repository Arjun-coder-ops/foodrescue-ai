import { HandHeart } from "lucide-react";
import volunteerImage from "@/assets/stitch-volunteers.jpg";
import { LocalDataNote, SectionTitle, WorkspaceHero } from "@/components/workspace";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/common";

export function VolunteerPortalPage() {
  return (
    <>
      <WorkspaceHero
        image={volunteerImage}
        alt="Volunteer carrying an insulated food container"
        title="Volunteer routes"
        description="Coordinate safe collection and delivery with local food partners."
        action={
          <LinkButton to="/pickups" variant="outline">
            Open dispatch
          </LinkButton>
        }
      />

      <LocalDataNote>
        Volunteer routes will be shared through the AWS records API once that service is selected and connected.
      </LocalDataNote>

      <section className="space-y-4">
        <SectionTitle
          title="Open routes"
          description="Routes appear here after a kitchen accepts a food listing."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-tint text-forest">
              <HandHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium">No routes are available</p>
              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                No rescue records have been shared with this account yet.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
