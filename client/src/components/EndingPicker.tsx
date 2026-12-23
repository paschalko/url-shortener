import Field from "./Field";

export type EndingStyle = "random" | "friendly" | "custom";

const STYLES: { value: EndingStyle; label: string; example: string }[] = [
  { value: "random", label: "Random", example: "x7kq2m9p" },
  { value: "friendly", label: "Friendly", example: "cosy-lisbon-427" },
  { value: "custom", label: "My own", example: "summer-sale" },
];

interface Props {
  style: EndingStyle;
  onStyleChange: (style: EndingStyle) => void;
  slug: string;
  onSlugChange: (slug: string) => void;
  error?: string;
  /** Endings that are free, for when the one they wanted is taken. */
  suggestions: string[];
}

/** Chooses what comes after the slash. */
export default function EndingPicker({
  style,
  onStyleChange,
  slug,
  onSlugChange,
  error,
  suggestions,
}: Props) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">Link ending</legend>

      {/* These are ordinary radio buttons underneath, so the arrow keys and
          screen readers work the way people expect. */}
      <div className="grid gap-2 sm:grid-cols-3">
        {STYLES.map(({ value, label, example }) => (
          <label
            key={value}
            className="flex cursor-pointer items-baseline justify-between gap-3 rounded-md border border-muted/60 px-3 py-2.5 hover:bg-page has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink sm:block"
          >
            <input
              type="radio"
              name="ending-style"
              className="sr-only"
              checked={style === value}
              onChange={() => onStyleChange(value)}
            />
            <span className="font-medium">{label}</span>
            <span className="block font-mono text-sm">{example}</span>
          </label>
        ))}
      </div>

      {style === "custom" && (
        <div className="mt-4">
          <Field
            label="Your ending"
            placeholder="summer-sale"
            autoFocus
            required
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            hint="3 to 32 letters, numbers, hyphens or underscores."
            error={error}
            value={slug}
            onChange={(event) => onSlugChange(event.target.value)}
          />
          {suggestions.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span>These are free:</span>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onSlugChange(suggestion)}
                  className="rounded-md bg-sign px-3 py-1.5 font-mono text-base hover:bg-sign-dark"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </fieldset>
  );
}
