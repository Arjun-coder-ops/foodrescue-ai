import { useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SHOWCASE_NGOS } from "@/data";

export function MatchingSection() {
  const [selectedNgoId, setSelectedNgoId] = useState(SHOWCASE_NGOS[1].id);
  const selectedNgo =
    SHOWCASE_NGOS.find((ngo) => ngo.id === selectedNgoId) ?? SHOWCASE_NGOS[0];

  return (
    <section
      aria-labelledby="matching-heading"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-5 lg:col-span-5">
          <h2
            id="matching-heading"
            className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
          >
            Every batch is scored across five live criteria
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            Random broadcasting wastes precious minutes. FoodRescue AI ranks
            every eligible NGO by distance, live travel time, remaining meal
            capacity, food compatibility, and remaining safe-use time.
          </p>

          <Card className="bg-muted/40 shadow-none">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Match rationale</CardTitle>
                <Badge variant="primary" className="font-mono tabular-nums">
                  {selectedNgo.overallScore.toFixed(1)} / 100
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              <span className="font-semibold text-charcoal">
                {selectedNgo.name}:{" "}
              </span>
              {selectedNgo.rationale}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-7">
          <CardHeader className="gap-3 border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold">
                Inspect NGO scoring breakdown
              </CardTitle>
              <Badge variant="secondary">Demo scoring model</Badge>
            </div>

            <Tabs
              value={selectedNgoId}
              onValueChange={setSelectedNgoId}
              className="w-full overflow-x-auto"
            >
              <TabsList aria-label="Select demo NGO candidate">
                {SHOWCASE_NGOS.map((ngo) => (
                  <TabsTrigger key={ngo.id} value={ngo.id}>
                    #{ngo.rank} {ngo.name.split(" ")[0]} {ngo.name.split(" ")[1]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {selectedNgo.criteria.map((criterion, index) => (
              <motion.div
                key={`${selectedNgo.id}-${criterion.id}`}
                initial={{ opacity: 0.6, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: index * 0.03,
                  ease: [0.19, 1, 0.22, 1],
                }}
                className="space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-charcoal">
                      {criterion.label}
                    </span>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {criterion.valueLabel}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                    <span>{criterion.weightLabel}</span>
                    <span className="font-semibold text-forest">
                      {criterion.score}%
                    </span>
                  </div>
                </div>
                <Progress
                  value={criterion.score}
                  aria-label={`${criterion.label} score ${criterion.score} percent`}
                />
              </motion.div>
            ))}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
