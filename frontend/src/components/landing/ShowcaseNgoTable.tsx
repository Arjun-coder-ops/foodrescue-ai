import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  SHOWCASE_NGOS,
  type NgoOfferState,
  type RescueStageId,
} from "@/data";
import { cn } from "@/lib/utils";

const NGO_STATE_META: Record<
  NgoOfferState,
  {
    label: string;
    variant:
      | "default"
      | "primary"
      | "secondary"
      | "warning"
      | "success"
      | "outline";
  }
> = {
  pending: { label: "Offer pending", variant: "primary" },
  timed_out: { label: "Timed out", variant: "warning" },
  escalated_offer: { label: "Escalated", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  standby: { label: "Standby", variant: "outline" },
};

export interface ShowcaseNgoTableProps {
  readonly stageId: RescueStageId;
}

export function ShowcaseNgoTable({ stageId }: ShowcaseNgoTableProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-charcoal">
          AI-ranked verified NGOs
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          5-factor weighted scoring
        </span>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>NGO Partner</TableHead>
            <TableHead>Distance</TableHead>
            <TableHead>Travel</TableHead>
            <TableHead>Capacity</TableHead>
            <TableHead className="text-right">Score</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {SHOWCASE_NGOS.map((ngo) => {
            const state = ngo.stateByStage[stageId];
            const meta = NGO_STATE_META[state];
            const isAccepted = state === "accepted";
            const isTimedOut = state === "timed_out";

            return (
              <TableRow
                key={ngo.id}
                className={cn(
                  isAccepted && "bg-emerald-tint/45 hover:bg-emerald-tint/60",
                  isTimedOut && "bg-muted/35 text-muted-foreground"
                )}
              >
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "font-medium text-charcoal",
                        isTimedOut && "line-through text-muted-foreground"
                      )}
                    >
                      {ngo.name}
                    </span>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {ngo.neighborhood}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">
                  {ngo.distanceKm}
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">
                  {ngo.travelMinutes}
                </TableCell>
                <TableCell className="text-xs tabular-nums">
                  {ngo.capacityPortions} portions
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-mono text-xs font-semibold tabular-nums",
                    isAccepted ? "text-forest" : "text-charcoal"
                  )}
                >
                  {ngo.overallScore.toFixed(1)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
