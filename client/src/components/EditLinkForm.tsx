import { useState, type FormEvent } from "react";
import { toApiError, updateLink, type FieldErrors, type LinkChanges, type ShortLink } from "../lib/api";
import { fromLocalInput, toLocalInput } from "../lib/dates";
import { INVALID_URL_MESSAGE, parseUrlInput } from "../lib/url";
import Field from "./Field";

interface Props {
  link: ShortLink;
  onSaved: (link: ShortLink) => void;
  onCancel: () => void;
}

/** Changes where a link goes and when it ends. The ending itself is fixed. */
export default function EditLinkForm({ link, onSaved, onCancel }: Props) {
  const initialExpiry = link.expiresAt ? toLocalInput(new Date(link.expiresAt)) : "";
  const [url, setUrl] = useState(link.destinationUrl);
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [fallback, setFallback] = useState(link.fallbackUrl ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setFormError("");

    const destinationUrl = parseUrlInput(url);
    if (!destinationUrl) return setErrors({ destinationUrl: INVALID_URL_MESSAGE });

    const fallbackUrl = fallback.trim() ? parseUrlInput(fallback) : null;
    if (fallback.trim() && !fallbackUrl) return setErrors({ fallbackUrl: INVALID_URL_MESSAGE });

    // We only send what changed. The server refuses dates in the past, so if we
    // sent everything, you couldn't fix the address of a link that has expired.
    const changes: LinkChanges = {};
    if (destinationUrl !== link.destinationUrl) changes.destinationUrl = destinationUrl;
    if (fallbackUrl !== link.fallbackUrl) changes.fallbackUrl = fallbackUrl;
    if (expiresAt !== initialExpiry) changes.expiresAt = fromLocalInput(expiresAt);
    if (Object.keys(changes).length === 0) return onCancel();

    setSaving(true);
    try {
      onSaved(await updateLink(link.slug, changes));
    } catch (err) {
      const { message, fields } = toApiError(err);
      setErrors(fields);
      if (Object.keys(fields).length === 0) setFormError(message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-[620px] space-y-5 rounded-[28px] bg-white p-5 sm:p-7">
      <Field
        label="Destination"
        inputMode="url"
        autoCapitalize="none"
        autoFocus
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        error={errors.destinationUrl}
      />
      <Field
        label="Boards until"
        type="datetime-local"
        value={expiresAt}
        onChange={(event) => setExpiresAt(event.target.value)}
        hint="In your time zone. Clear it for no end date."
        error={errors.expiresAt}
      />
      <Field
        label="Send late visitors to"
        inputMode="url"
        autoCapitalize="none"
        value={fallback}
        onChange={(event) => setFallback(event.target.value)}
        hint="Used once the link has expired or filled up."
        error={errors.fallbackUrl}
      />
      {formError && (
        <p role="alert" className="text-danger">
          {formError}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="button-primary">
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onCancel} className="button-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
