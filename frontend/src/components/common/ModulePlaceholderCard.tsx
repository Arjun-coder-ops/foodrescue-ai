import type { ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ModulePlaceholderCardProps {
  title: string;
  summary: string;
  ownerScope: string;
  plannedTasks: string[];
  icon: ComponentType<{ className?: string }>;
}

/** Structured starter notice for placeholder routes prior to full module buildout. */
export function ModulePlaceholderCard({
  title,
  summary,
  ownerScope,
  plannedTasks,
  icon: Icon,
}: ModulePlaceholderCardProps) {
  return (
    <Card className="border-dashed border-border bg-card/80">
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-forest">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            <CardDescription>{summary}</CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="shrink-0">
          {ownerScope}
        </Badge>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          {plannedTasks.map((task) => (
            <li key={task} className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald"
                aria-hidden="true"
              />
              <span>{task}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
