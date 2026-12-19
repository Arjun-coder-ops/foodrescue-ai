import { ShieldCheck } from "lucide-react";
import ngoImage from "@/assets/stitch-ngos.jpg";
import { Card, CardContent } from "@/components/ui/card";
import { LocalDataNote, SectionTitle, WorkspaceHero } from "@/components/workspace";

export function AdminReviewPage() {
  return (
    <>
      <WorkspaceHero
        image={ngoImage}
        alt="Community kitchen team organizing food"
        title="Partner review"
        description="Review partner records after the secured organization service is connected."
      />

      <LocalDataNote>
        Administrator access is restricted to accounts assigned to the Cognito admin group. No public admin signup or partner records are available.
      </LocalDataNote>

      <section className="space-y-4">
        <SectionTitle
          title="Organization reviews"
          description="Verified organization records will appear here when the AWS records API is connected."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-tint text-forest">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium">No partner reviews yet</p>
              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Review actions will be enabled only after server-side authorization and records storage are in place.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
