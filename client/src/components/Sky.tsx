import { useEffect, useRef } from "react";
import { startSky } from "../lib/sky";

/** Moving clouds that fill whatever box they are put in. */
export default function Sky({ className = "" }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => (canvas.current ? startSky(canvas.current) : undefined), []);

  // It's only there to look at, so screen readers can skip it.
  return <canvas ref={canvas} aria-hidden="true" className={`block h-full w-full ${className}`} />;
}
