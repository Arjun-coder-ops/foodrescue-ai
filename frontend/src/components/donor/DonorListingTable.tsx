import { StatusBadge } from "@/components/common";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  STORAGE_LABELS,
  formatMeals,
  formatTimeWindow,
  formatWeightKg,
} from "@/lib/formatters";
import type { FoodListing } from "@/types";

interface DonorListingTableProps {
  listings: FoodListing[];
}

/** Reusable tabular view of surplus listings built on the design-system Table. */
export function DonorListingTable({ listings }: DonorListingTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="normal-case tracking-normal">Surplus batch</TableHead>
          <TableHead className="normal-case tracking-normal">District</TableHead>
          <TableHead className="normal-case tracking-normal">Thermal spec</TableHead>
          <TableHead className="normal-case tracking-normal text-right">Volume</TableHead>
          <TableHead className="normal-case tracking-normal">Pickup window</TableHead>
          <TableHead className="normal-case tracking-normal">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {listings.map((item) => (
          <TableRow key={item.id}>
            <TableCell>
              <div className="font-medium text-foreground">{item.title}</div>
              <div className="text-xs text-muted-foreground">{item.donorName}</div>
            </TableCell>
            <TableCell className="text-muted-foreground">{item.district}</TableCell>
            <TableCell className="text-muted-foreground">
              {STORAGE_LABELS[item.storage]}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              <div className="font-medium text-foreground">
                {formatMeals(item.estimatedMeals)}
              </div>
              <div className="text-xs text-muted-foreground">
                {formatWeightKg(item.quantityKg)}
              </div>
            </TableCell>
            <TableCell className="tabular-nums text-muted-foreground">
              {formatTimeWindow(item.pickupWindowStart, item.pickupWindowEnd)}
            </TableCell>
            <TableCell>
              <StatusBadge kind="listing" status={item.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
