import { useState } from "react";
import { ArrowLeft, CheckCircle2, FileText, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { LinkButton, PageHeader, StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useFoodRescueStore } from "@/context/DemoStoreContext";

export function AdminNgosPage() {
  const { ngos, adminReviews, reviewNgoVerification } = useFoodRescueStore();
  const [notesByNgo, setNotesByNgo] = useState<Record<string, string>>({});

  return (
    <>
      <PageHeader
        title="NGO Verification Queue"
        description="Inspect submitted demo registration documents and approve, reject, or suspend NGO partners."
        action={
          <LinkButton to="/admin" variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Admin Console</span>
          </LinkButton>
        }
      />

      <div className="grid gap-5 md:grid-cols-2">
        {ngos.map((ngo) => (
          <Card key={ngo.id} className="flex flex-col justify-between">
            <CardHeader className="gap-2 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge kind="verification" status={ngo.verificationStatus} />
                <Badge variant="outline">{ngo.district}</Badge>
              </div>
              <CardTitle className="text-lg">{ngo.name}</CardTitle>
              <CardDescription>
                Coordinator: {ngo.coordinatorName} ({ngo.coordinatorPhone})
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              <div className="rounded-lg bg-muted/40 p-3 space-y-1">
                <div className="font-medium text-foreground">{ngo.address}</div>
                <div className="text-muted-foreground">
                  Capacity: {ngo.dailyMealCapacity} meals/day — Hot-hold:{" "}
                  {ngo.hotHoldingAvailable ? "Yes" : "No"} — Cold storage:{" "}
                  {ngo.coldStorageAvailable ? "Yes" : "No"}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-foreground">
                  Submitted documents (demo placeholders)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    ngo.submittedDocuments ?? [
                      "Trust Registration (Demo)",
                      "Food Hygiene Log (Demo)",
                    ]
                  ).map((doc) => (
                    <Badge key={doc} variant="secondary" className="gap-1">
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      <span>{doc}</span>
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`review-note-${ngo.id}`}
                  className="font-medium text-foreground"
                >
                  Review note
                </label>
                <Input
                  id={`review-note-${ngo.id}`}
                  value={notesByNgo[ngo.id] ?? ngo.reviewNote ?? ""}
                  onChange={(e) =>
                    setNotesByNgo((prev) => ({
                      ...prev,
                      [ngo.id]: e.target.value,
                    }))
                  }
                  placeholder="Enter verification note..."
                />
              </div>
            </CardContent>

            <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button
                type="button"
                size="sm"
                disabled={ngo.verificationStatus === "verified"}
                onClick={() => {
                  reviewNgoVerification(
                    ngo.id,
                    "verified",
                    notesByNgo[ngo.id] ?? "Approved in Admin verification demo."
                  );
                  toast.success(`${ngo.name} approved as Verified NGO`);
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Approve NGO</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={ngo.verificationStatus === "suspended"}
                onClick={() => {
                  reviewNgoVerification(
                    ngo.id,
                    "suspended",
                    notesByNgo[ngo.id] ?? "Suspended pending document re-check."
                  );
                  toast.warning(`${ngo.name} marked suspended in demo queue`);
                }}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reject / Suspend</span>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>Verification Review History (Demo)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {adminReviews.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-foreground">
                  {rev.ngoName}
                </span>
                <span className="text-muted-foreground"> — {rev.note}</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge kind="verification" status={rev.decision} />
                <span className="font-mono text-muted-foreground">
                  {rev.timestamp}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
