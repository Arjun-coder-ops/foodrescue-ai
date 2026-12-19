import { Building2 } from "lucide-react";
import ngoImage from "@/assets/stitch-ngos.jpg";
import {
  LocalDataNote,
  SectionTitle,
  WorkspaceHero,
} from "@/components/workspace";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/common";

export function NgoMarketplacePage() {
  return (
    <>
      <WorkspaceHero
        image={ngoImage}
        alt="Community kitchen staff preparing meals"
        title="Kitchen food matches"
        description="Review available food and coordinate intake with your kitchen team."
        action={
          <LinkButton to="/pickups" variant="outline">
            View dispatch
          </LinkButton>
        }
      />

      <LocalDataNote>
        Listings are local to the account that created them. Shared matching will be enabled after the AWS records API is chosen and connected.
      </LocalDataNote>

      <section className="space-y-4">
        <SectionTitle
          title="Available food"
          description="New shared listings will appear here when the records service is connected."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-tint text-forest">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium">No shared listings yet</p>
              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Donor records created in this prototype are not sent to AWS or visible to other accounts.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
