import { useEffect, useRef } from "react";
import { startSky } from "../lib/sky";

/** An aeroplane window. Raising the shade shows the whole sky. */
export default function CabinWindow({ shadeOpen }: { shadeOpen: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => (canvas.current ? startSky(canvas.current) : undefined), []);

  // It's only there to look at, so screen readers can skip it.
  return (
    <div aria-hidden="true" className="window">
      <div className="window-frame" />
      <div className="window-recess" />
      <div className="window-glass">
        <canvas ref={canvas} className="block h-full w-full" />
        <div className="window-shade" data-open={shadeOpen} />
      </div>
    </div>
  );
}
