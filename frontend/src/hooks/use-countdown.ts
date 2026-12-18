import { useEffect, useState } from "react";

export interface CountdownParts {
  hours: string;
  minutes: string;
  seconds: string;
  totalSeconds: number;
}

/** Formats a positive second count into zero-padded hh/mm/ss strings. */
function formatParts(totalSeconds: number): CountdownParts {
  const clamped = Math.max(0, totalSeconds);
  const hours = String(Math.floor(clamped / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((clamped % 3600) / 60)).padStart(2, "0");
  const seconds = String(clamped % 60).padStart(2, "0");
  return { hours, minutes, seconds, totalSeconds: clamped };
}

/**
 * Counts down once per second from `initialSeconds` for illustrative demo timers.
 * Resets immediately when `initialSeconds` changes and pauses when `active` is false.
 */
export function useCountdown(
  initialSeconds: number,
  active = true
): CountdownParts {
  const [tick, setTick] = useState({ base: initialSeconds, elapsed: 0 });

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => {
      setTick((prev) =>
        prev.base === initialSeconds
          ? { base: initialSeconds, elapsed: prev.elapsed + 1 }
          : { base: initialSeconds, elapsed: 1 }
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, initialSeconds]);

  const elapsed = tick.base === initialSeconds ? tick.elapsed : 0;
  return formatParts(Math.max(0, initialSeconds - elapsed));
}
