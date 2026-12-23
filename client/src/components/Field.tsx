import { useId, type InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Help that is always there, such as what to type. */
  hint?: string;
  /** What went wrong. It takes the place of the hint until it's fixed. */
  error?: string;
}

/**
 * A text box with its label, its hint and its error message.
 *
 * Every form uses this one, so they all look and behave the same. Anything else
 * you pass in, such as a placeholder, goes straight to the input.
 */
export default function Field({ label, hint, error, ...input }: Props) {
  // The label and the message need an id to point at. React makes up a unique one,
  // so we can use this component many times on the same page.
  const id = useId();
  const message = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={id}
        className="input"
        // These two tell a screen reader that something is wrong, and what.
        aria-invalid={Boolean(error)}
        aria-describedby={message ? `${id}-message` : undefined}
        {...input}
      />
      {message && (
        <p id={`${id}-message`} className={`mt-1.5 text-base ${error ? "text-danger" : "text-soft"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
