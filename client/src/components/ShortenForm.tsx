import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createLink, toApiError, type FieldErrors, type ShortLink } from "../lib/api";
import { fromLocalInput, toLocalInput } from "../lib/dates";
import { INVALID_URL_MESSAGE, parseUrlInput } from "../lib/url";
import EndingPicker, { type EndingStyle } from "./EndingPicker";
import Field from "./Field";

const EMPTY = {
  url: "",
  slug: "",
  expiresAt: "",
  maxClicks: "",
  fallbackUrl: "",
  source: "",
  medium: "",
  campaign: "",
};

/** What the server calls the fields inside the "Limits" section. */
const LIMIT_FIELDS = ["expiresAt", "maxClicks", "fallbackUrl"];

interface Props {
  onCreated: (link: ShortLink) => void;
}

/**
 * Most people only want to paste a link and press the button, so that is all
 * you have to do. Everything else is optional and stays folded away.
 */
export default function ShortenForm({ onCreated }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [endingStyle, setEndingStyle] = useState<EndingStyle>("random");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const limits = useRef<HTMLDetailsElement>(null);

  function clearErrors() {
    setErrors({});
    setSuggestions([]);
    setFormError("");
  }

  /** Changes one field. Old errors go away, since they may no longer be true. */
  function change(name: keyof typeof EMPTY, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    clearErrors();
  }

  /** Connects an input to the field with this name. */
  const bind = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => change(name, event.target.value),
  });

  function showErrors(fields: FieldErrors) {
    setErrors(fields);
    // An error inside a closed section would be invisible, so open it.
    if (limits.current && LIMIT_FIELDS.some((field) => field in fields)) {
      limits.current.open = true;
    }
  }

  // A backup page only makes sense for a link that can stop working.
  const canStopWorking = Boolean(values.expiresAt || values.maxClicks);

  async function submit(event: FormEvent) {
    event.preventDefault();
    clearErrors();

    const destinationUrl = parseUrlInput(values.url);
    if (!destinationUrl) return showErrors({ destinationUrl: INVALID_URL_MESSAGE });

    let fallbackUrl: string | undefined;
    if (canStopWorking && values.fallbackUrl.trim()) {
      const parsed = parseUrlInput(values.fallbackUrl);
      if (!parsed) return showErrors({ fallbackUrl: INVALID_URL_MESSAGE });
      fallbackUrl = parsed;
    }

    setSubmitting(true);
    try {
      const link = await createLink({
        destinationUrl,
        fallbackUrl,
        slug: endingStyle === "custom" ? values.slug : undefined,
        slugStyle: endingStyle === "friendly" ? "friendly" : "random",
        expiresAt: fromLocalInput(values.expiresAt) ?? undefined,
        maxClicks: values.maxClicks ? Number(values.maxClicks) : undefined,
        utm: { source: values.source, medium: values.medium, campaign: values.campaign },
      });
      setValues(EMPTY);
      // Someone who likes friendly endings probably wants another one, but a
      // custom ending can't be used twice.
      if (endingStyle === "custom") setEndingStyle("random");
      onCreated(link);
    } catch (err) {
      const { message, fields, suggestions } = toApiError(err);
      showErrors(fields);
      setSuggestions(suggestions);
      if (Object.keys(fields).length === 0) setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel space-y-6">
      {/* This is a text input and not type="url", because the browser would then
          turn down "example.com" for having no https://. We add that ourselves. */}
      <Field
        label="Long URL"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        placeholder="https://example.com/a/very/long/address"
        autoFocus
        error={errors.destinationUrl}
        {...bind("url")}
      />

      <EndingPicker
        style={endingStyle}
        onStyleChange={(style) => {
          setEndingStyle(style);
          clearErrors();
        }}
        slug={values.slug}
        onSlugChange={(slug) => change("slug", slug)}
        error={errors.slug}
        suggestions={suggestions}
      />

      {/* If the browser finds a problem in here while the section is closed, it
          has nowhere to show its message and the button seems dead. Opening the
          section first avoids that. */}
      <details
        ref={limits}
        onInvalidCapture={(event) => {
          event.currentTarget.open = true;
        }}
      >
        <summary className="w-fit cursor-pointer font-medium">Limits: expiry and seats</summary>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field
            label="Boards until"
            type="datetime-local"
            min={toLocalInput(new Date())}
            hint="In your time zone. Leave empty for no end date."
            error={errors.expiresAt}
            {...bind("expiresAt")}
          />
          <Field
            label="Seats"
            type="number"
            min={1}
            max={1_000_000}
            placeholder="50"
            hint="How many clicks to let in. Leave empty for no limit."
            error={errors.maxClicks}
            {...bind("maxClicks")}
          />
          {canStopWorking && (
            <div className="sm:col-span-2">
              <Field
                label="Send late visitors to"
                inputMode="url"
                autoCapitalize="none"
                placeholder="https://example.com/other-dates"
                hint="Optional. Without this, they see a message that the link has closed."
                error={errors.fallbackUrl}
                {...bind("fallbackUrl")}
              />
            </div>
          )}
        </div>
      </details>

      <details>
        <summary className="w-fit cursor-pointer font-medium">Campaign tags</summary>
        <p className="mt-3 text-muted">
          We add these to the destination, so your analytics can tell where visits came from.
        </p>
        <div className="mt-3 grid gap-5 sm:grid-cols-3">
          <Field label="Source" placeholder="newsletter" maxLength={100} {...bind("source")} />
          <Field label="Medium" placeholder="email" maxLength={100} {...bind("medium")} />
          <Field label="Campaign" placeholder="summer" maxLength={100} {...bind("campaign")} />
        </div>
      </details>

      {formError && (
        <p role="alert" className="text-danger">
          {formError}
        </p>
      )}
      <button type="submit" disabled={submitting} className="button-primary w-full sm:w-auto">
        {submitting ? "Shortening…" : "Shorten link"}
      </button>
    </form>
  );
}
