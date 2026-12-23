import { Link } from "react-router";

interface Props {
  title?: string;
  detail?: string;
}

/**
 * For addresses that lead nowhere. The link page uses it too, with its own words,
 * for a link that was deleted or that belongs to another browser.
 */
export default function NotFoundPage({
  title = "Page not found",
  detail = "Check the address, or go back and start from your links.",
}: Props) {
  return (
    <div className="page flex min-h-[70vh] flex-col items-start justify-center gap-6">
      <h1 className="text-[clamp(3rem,6vw,5.5rem)]">{title}</h1>
      <p className="text-2xl text-soft">{detail}</p>
      <Link to="/" className="button-primary">
        Back to your links
      </Link>
    </div>
  );
}
