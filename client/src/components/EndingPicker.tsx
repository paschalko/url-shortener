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
      <legend className="mb-2 font-medium">Link ending</legend>

      {/* These are ordinary radio buttons underneath, so the arrow keys and
          screen readers work the way people expect. */}
      <div className="grid grid-cols-3 rounded-2xl bg-wall p-1">
        {STYLES.map(({ value, label, example }) => (
          <label
            key={value}
            className="cursor-pointer rounded-xl px-2 py-2.5 text-center transition-colors has-[:checked]:bg-white has-[:checked]:shadow-float has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
          >
            <input
              type="radio"
              name="ending-style"
              className="sr-only"
              checked={style === value}
              onChange={() => onStyleChange(value)}
            />
            <span className="block font-semibold">{label}</span>
            <span className="block truncate text-[15px] text-soft">{example}</span>
          </label>
        ))}
      </div>

      {style === "custom" && (
        <div className="mt-4">
          <Field
            label="Your ending"
            placeholder="summer-sale"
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
                  className="rounded-full bg-wall px-4 py-2 text-base font-semibold hover:bg-line"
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
