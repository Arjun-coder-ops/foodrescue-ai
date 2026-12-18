import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Flag, Search } from "lucide-react";
import { toast } from "sonner";
import {
  LinkButton,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { formatMeals, formatWeightKg } from "@/lib/formatters";

type AdminListingTab = "all" | "active" | "expired" | "flagged" | "rescued";

export function AdminListingsPage() {
  const { listings, updateListingFlag } = useFoodRescueStore();
  const [tab, setTab] = useState<AdminListingTab>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (q) {
        const hay = `${l.title} ${l.donorName} ${l.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (tab === "active")
        return l.status !== "rescued" && l.status !== "expired";
      if (tab === "expired") return l.status === "expired";
      if (tab === "flagged") return Boolean(l.flaggedReason);
      if (tab === "rescued") return l.status === "rescued";
      return true;
    });
  }, [listings, tab, query]);

  return (
    <>
      <PageHeader
        title="Admin Listing Management"
        description="Audit active, expired, disputed, and completed surplus rescue records across the demo network."
        action={
          <LinkButton to="/admin" variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Admin Console</span>
          </LinkButton>
        }
      />

      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as AdminListingTab)}
          className="w-full overflow-x-auto md:w-auto"
        >
          <TabsList aria-label="Filter admin listings">
            <TabsTrigger value="all">All ({listings.length})</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="expired">Expired</TabsTrigger>
            <TabsTrigger value="flagged">Flagged</TabsTrigger>
            <TabsTrigger value="rescued">Rescued</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full md:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search listings..."
            aria-label="Search admin listings"
            className="pl-9"
          />
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Listing &amp; Donor</TableHead>
            <TableHead>District</TableHead>
            <TableHead>Volume</TableHead>
            <TableHead>Safe Window</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Audit Flag</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((listing) => (
            <TableRow key={listing.id}>
              <TableCell>
                <Link
                  to={`/donor/listings/${listing.id}`}
                  className="font-medium text-foreground hover:text-forest hover:underline"
                >
                  {listing.title}
                </Link>
                <div className="text-xs text-muted-foreground">
                  {listing.donorName}
                </div>
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {listing.district}
              </TableCell>
              <TableCell className="text-xs tabular-nums">
                {formatMeals(listing.estimatedMeals)} (
                {formatWeightKg(listing.quantityKg)})
              </TableCell>
              <TableCell>
                <SafeWindowCountdown
                  expiresAt={listing.expiresAt}
                  status={listing.status}
                />
              </TableCell>
              <TableCell>
                <StatusBadge kind="listing" status={listing.status} />
              </TableCell>
              <TableCell>
                {listing.flaggedReason ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="warning">{listing.flaggedReason}</Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        updateListingFlag(listing.id, null);
                        toast.success("Listing flag cleared in demo audit log");
                      }}
                    >
                      Clear
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      updateListingFlag(
                        listing.id,
                        "Flagged for temperature log review"
                      );
                      toast.warning("Listing flagged for admin review");
                    }}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Flag</span>
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
