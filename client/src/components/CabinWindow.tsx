import Sky from "./Sky";

/** An aeroplane window. Raising the shade shows the whole sky. */
export default function CabinWindow({ shadeOpen }: { shadeOpen: boolean }) {
  return (
    <div aria-hidden="true" className="window">
      <div className="window-frame" />
      <div className="window-recess" />
      <div className="window-glass">
        <Sky />
        <div className="window-shade" data-open={shadeOpen} />
      </div>
    </div>
  );
}
