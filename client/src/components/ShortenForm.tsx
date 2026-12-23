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

type FieldName = keyof typeof EMPTY;
type Option = "expiry" | "seats" | "ending" | "tags";

/** The buttons under the box, and the fields that belong to each of them. */
const OPTIONS: { name: Option; label: string; fields: FieldName[] }[] = [
  { name: "expiry", label: "Set expiry", fields: ["expiresAt"] },
  { name: "seats", label: "Limit seats", fields: ["maxClicks"] },
  { name: "ending", label: "Choose the ending", fields: ["slug"] },
  { name: "tags", label: "Campaign tags", fields: ["source", "medium", "campaign"] },
];

const ALL_OFF: Record<Option, boolean> = { expiry: false, seats: false, ending: false, tags: false };

interface Props {
  onCreated: (link: ShortLink) => void;
}

/**
 * Most people only want to paste a link and press the button, so that is all
 * you have to do. The options sit right below it, and each one only shows its
 * fields once you turn it on.
 */
export default function ShortenForm({ onCreated }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [on, setOn] = useState(ALL_OFF);
  const [endingStyle, setEndingStyle] = useState<EndingStyle>("custom");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function clearErrors() {
    setErrors({});
    setSuggestions([]);
    setFormError("");
  }

  /** Changes one field. Old errors go away, since they may no longer be true. */
  function change(name: FieldName, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    clearErrors();
  }

  /** Connects an input to the field with this name. */
  const bind = (name: FieldName) => ({
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => change(name, event.target.value),
  });

  /**
   * Turning an option off also empties its fields. Otherwise a link could end up
   * with a limit that you can no longer see on the screen.
   */
  function toggle({ name, fields }: (typeof OPTIONS)[number]) {
    setOn((current) => ({ ...current, [name]: !current[name] }));
    if (on[name]) {
      const emptied = Object.fromEntries(fields.map((field) => [field, ""]));
      setValues((current) => ({ ...current, ...emptied }));
    }
    clearErrors();
  }

  // A backup page only makes sense for a link that can stop working.
  const canStopWorking = on.expiry || on.seats;

  async function submit(event: FormEvent) {
    event.preventDefault();
    clearErrors();

    const destinationUrl = parseUrlInput(values.url);
    if (!destinationUrl) return setErrors({ destinationUrl: INVALID_URL_MESSAGE });

    let fallbackUrl: string | undefined;
    if (canStopWorking && values.fallbackUrl.trim()) {
      const parsed = parseUrlInput(values.fallbackUrl);
      if (!parsed) return setErrors({ fallbackUrl: INVALID_URL_MESSAGE });
      fallbackUrl = parsed;
    }

    setSubmitting(true);
    try {
      const link = await createLink({
        destinationUrl,
        fallbackUrl,
        slug: on.ending && endingStyle === "custom" ? values.slug : undefined,
        slugStyle: on.ending && endingStyle === "friendly" ? "friendly" : "random",
        expiresAt: fromLocalInput(values.expiresAt) ?? undefined,
        maxClicks: values.maxClicks ? Number(values.maxClicks) : undefined,
        utm: { source: values.source, medium: values.medium, campaign: values.campaign },
      });
      setValues(EMPTY);
      setOn(ALL_OFF);
      setEndingStyle("custom");
      onCreated(link);
    } catch (err) {
      const { message, fields, suggestions } = toApiError(err);
      setErrors(fields);
      setSuggestions(suggestions);
      if (Object.keys(fields).length === 0) setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {/* This is a text input and not type="url", because the browser would then
          turn down "example.com" for having no https://. We add that ourselves. */}
      <div className="flex max-w-[620px] flex-col rounded-[28px] bg-white p-2 shadow-float focus-within:outline focus-within:outline-2 focus-within:outline-offset-[3px] sm:flex-row sm:rounded-full">
        <input
          aria-label="Long link"
          aria-invalid={Boolean(errors.destinationUrl)}
          aria-describedby={errors.destinationUrl ? "link-error" : undefined}
          className="h-14 min-w-0 shrink-0 rounded-full bg-transparent px-5 outline-none placeholder:text-soft sm:flex-1 sm:shrink"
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

      <div role="group" aria-label="Options" className="mt-5 flex max-w-[620px] flex-wrap gap-2">
        {OPTIONS.map((option) => (
          <button
            key={option.name}
            type="button"
            aria-pressed={on[option.name]}
            onClick={() => toggle(option)}
            className="h-11 rounded-full border border-edge px-[18px] text-[17px] font-medium transition-colors hover:border-ink hover:bg-white aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="unfold max-w-[620px]" data-open={Object.values(on).some(Boolean)}>
        <div>
          <div className="mt-5 space-y-6 rounded-[28px] bg-white p-5 sm:p-7">
            {on.expiry && (
              <Field
                label="Boards until"
                type="datetime-local"
                required
                min={toLocalInput(new Date())}
                hint="After this, the link stops working. In your time zone."
                error={errors.expiresAt}
                {...bind("expiresAt")}
              />
            )}
            {on.seats && (
              <Field
                label="Seats"
                type="number"
                required
                min={1}
                max={1_000_000}
                placeholder="50"
                hint="How many clicks to let in before the link closes."
                error={errors.maxClicks}
                {...bind("maxClicks")}
              />
            )}
            {canStopWorking && (
              <Field
                label="Send late visitors to (optional)"
                inputMode="url"
                autoCapitalize="none"
                placeholder="https://example.com/other-dates"
                hint="Without this, they see a message that the link has closed."
                error={errors.fallbackUrl}
                {...bind("fallbackUrl")}
              />
            )}
            {on.ending && (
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
            )}
            {on.tags && (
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
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
