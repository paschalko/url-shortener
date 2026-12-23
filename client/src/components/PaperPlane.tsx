/** Flies across the screen once, then waits off screen until it is replaced. */
export default function PaperPlane() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 64"
      className="plane-crosses pointer-events-none fixed left-0 top-1/3 z-20 w-28 drop-shadow-xl"
    >
      <path d="M2 22 118 4 46 38Z" fill="#fff" />
      <path d="M46 38 118 4 58 60Z" fill="#d3d8de" />
      <path d="M46 38 118 4 50 60Z" fill="#aab1ba" />
      <path d="M118 4 58 60 53 44Z" fill="#f3f4f6" />
    </svg>
  );
}
