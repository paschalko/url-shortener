import { Link } from "react-router";

interface Props {
  title?: string;
  detail?: string;
}

export default function NotFoundPage({
  title = "Page not found",
  detail = "Check the address, or go back and start from your links.",
}: Props) {
  return (
    <div className="space-y-4">
      <h1 className="text-4xl font-semibold">{title}</h1>
      <p className="text-muted">{detail}</p>
      <Link to="/" className="button-primary">
        Back to your links
      </Link>
    </div>
  );
}
