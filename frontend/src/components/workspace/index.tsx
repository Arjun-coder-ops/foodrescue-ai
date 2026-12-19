import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Clock3,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { formatWeightKg, FOOD_CATEGORY_LABELS } from "@/lib/formatters";
import type { FoodListing } from "@/types";

export function PageIntro({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl space-y-2">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}

export function LocalDataNote({ children }: { children: ReactNode }) {
  return (
    <Alert variant="info" className="flex items-start gap-3 border-primary/20 bg-primary/5">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

export function WorkspaceHero({
  image,
  alt,
  title,
  description,
  action,
}: {
  image: string;
  alt: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="relative isolate flex min-h-56 items-end overflow-hidden rounded-xl border border-border bg-charcoal px-5 py-6 text-primary-foreground sm:min-h-64 sm:px-8 sm:py-8 lg:min-h-72 lg:px-10">
      <img
        src={image}
        alt={alt}
        className="absolute inset-0 -z-20 h-full w-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-charcoal/65" aria-hidden="true" />
      <div className="flex w-full flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-primary-foreground/90 sm:text-base">
            {description}
          </p>
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      </div>
    </section>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function FormField({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "forest",
}: {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  tone?: "forest" | "amber" | "red" | "sage";
}) {
  const toneClass = {
    forest: "bg-sage-tint text-forest",
    amber: "bg-warning/10 text-warning",
    red: "bg-destructive/10 text-destructive",
    sage: "bg-secondary text-muted-foreground",
  }[tone];

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0 space-y-2">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="font-display text-3xl font-medium tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const variant = /rescued|delivered|accepted|verified|complete/.test(normalized)
    ? "success"
    : /expired|declined|suspended|issue|critical/.test(normalized)
      ? "destructive"
      : /urgent|en route|transit|scheduled|recommended|pending/.test(normalized)
        ? "warning"
        : "secondary";

  return <Badge variant={variant}>{status}</Badge>;
}

export function DeadlineBadge({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    updateTime();
    const intervalId = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  if (now === null) {
    return <Badge variant="secondary">Checking safe-use window</Badge>;
  }

  const remainingMs = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remainingMs)) {
    return <Badge variant="secondary">Deadline not set</Badge>;
  }
  if (remainingMs <= 0) {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Window passed
      </Badge>
    );
  }

  const remainingMinutes = Math.ceil(remainingMs / 60_000);
  const label =
    remainingMinutes < 60
      ? `${remainingMinutes} min left`
      : `${Math.floor(remainingMinutes / 60)} hr ${remainingMinutes % 60} min left`;

  return (
    <Badge variant={remainingMinutes < 60 ? "warning" : "secondary"} className="gap-1">
      <Clock3 className="h-3 w-3" aria-hidden="true" />
      {label}
    </Badge>
  );
}

export function ListingTable({ listings }: { listings: FoodListing[] }) {
  if (listings.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="font-medium text-foreground">No food batches yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a listing when surplus food is ready to share.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="normal-case tracking-normal">Food batch</TableHead>
          <TableHead className="normal-case tracking-normal">Type</TableHead>
          <TableHead className="normal-case tracking-normal">Amount</TableHead>
          <TableHead className="normal-case tracking-normal">Safe-use window</TableHead>
          <TableHead className="normal-case tracking-normal">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {listings.map((listing) => (
          <TableRow key={listing.id}>
            <TableCell className="min-w-52">
              <p className="font-medium text-foreground">{listing.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{listing.donorName}</p>
            </TableCell>
            <TableCell className="min-w-36 text-muted-foreground">
              {FOOD_CATEGORY_LABELS[listing.category]}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <span className="font-medium text-foreground">{formatWeightKg(listing.quantityKg)}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {listing.estimatedMeals} portions
              </span>
            </TableCell>
            <TableCell className="min-w-36">
              <DeadlineBadge expiresAt={listing.expiresAt} />
            </TableCell>
            <TableCell>
              <StatusBadge status={listing.status.replaceAll("_", " ")} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function SurfaceCard({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <CardTitle>{title}</CardTitle>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function formatLocalTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time not set";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time not set";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
