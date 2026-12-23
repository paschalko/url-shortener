import { useState, type ChangeEvent, type FormEvent } from "react";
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
  const [optionsOpen, setOptionsOpen] = useState(false);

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
    // Everything except the link itself sits in the options, and an error in
    // there would be invisible while they are closed.
    if (Object.keys(fields).some((field) => field !== "destinationUrl")) {
      setOptionsOpen(true);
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
    <form
      onSubmit={submit}
      // The browser checks some fields for us, but it can't point at a problem
      // inside closed options, and the button would seem dead. So open them.
      onInvalidCapture={() => setOptionsOpen(true)}
    >
      {/* This is a text input and not type="url", because the browser would then
          turn down "example.com" for having no https://. We add that ourselves. */}
      <div className="flex max-w-[620px] flex-col rounded-[28px] bg-white p-2 shadow-float focus-within:outline focus-within:outline-2 focus-within:outline-offset-[3px] sm:flex-row sm:rounded-full">
        <input
          aria-label="Long link"
          aria-invalid={Boolean(errors.destinationUrl)}
          aria-describedby={errors.destinationUrl ? "link-error" : undefined}
          className="h-14 min-w-0 shrink-0 rounded-full sm:flex-1 sm:shrink bg-transparent px-5 outline-none placeholder:text-soft"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste a long link"
          {...bind("url")}
        />
        <button type="submit" disabled={submitting} className="button-primary h-14 px-8">
          {submitting ? "Shortening…" : "Shorten"}
        </button>
      </div>
      {errors.destinationUrl && (
        <p id="link-error" role="alert" className="ml-5 mt-3 text-danger">
          {errors.destinationUrl}
        </p>
      )}
      {formError && (
        <p role="alert" className="ml-5 mt-3 text-danger">
          {formError}
        </p>
      )}

      <button
        type="button"
        aria-expanded={optionsOpen}
        aria-controls="link-options"
        onClick={() => setOptionsOpen(!optionsOpen)}
        className="text-link mt-6 text-left"
      >
        {optionsOpen ? "Hide options" : "Add an expiry, seats or your own ending"}
      </button>

      <div id="link-options" className="unfold max-w-[620px]" data-open={optionsOpen}>
        <div>
          <div className="mt-5 space-y-6 rounded-[28px] bg-white p-5 sm:p-7">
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

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Boards until"
                type="datetime-local"
                min={toLocalInput(new Date())}
                hint="Leave empty for no end date."
                error={errors.expiresAt}
                {...bind("expiresAt")}
              />
              <Field
                label="Seats"
                type="number"
                min={1}
                max={1_000_000}
                placeholder="Unlimited"
                hint="How many clicks to let in."
                error={errors.maxClicks}
                {...bind("maxClicks")}
              />
            </div>

            {canStopWorking && (
              <Field
                label="Send late visitors to"
                inputMode="url"
                autoCapitalize="none"
                placeholder="https://example.com/other-dates"
                hint="Without this, they see a message that the link has closed."
                error={errors.fallbackUrl}
                {...bind("fallbackUrl")}
              />
            )}

            <fieldset>
              <legend className="font-medium">Campaign tags</legend>
              <p className="text-base text-soft">
                Added to the destination, so your analytics can tell visits apart.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Field label="Source" placeholder="newsletter" maxLength={100} {...bind("source")} />
                <Field label="Medium" placeholder="email" maxLength={100} {...bind("medium")} />
                <Field label="Campaign" placeholder="summer" maxLength={100} {...bind("campaign")} />
              </div>
            </fieldset>
          </div>
        </div>
      </div>
    </form>
  );
}
