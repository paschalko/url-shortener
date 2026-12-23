import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

interface ErrorDetails {
  /** Messages by field name, so a form can show each one next to its input. */
  fields?: Record<string, string>;
  /** Free slugs to offer when the one they asked for is taken. */
  suggestions?: string[];
}

/** An error whose message is written for the person using the app. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ErrorDetails = {},
  ) {
    super(message);
  }
}

/** Zod can report several problems per field. The first one is enough to show. */
function fromValidation(err: ZodError): ApiError {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const field = issue.path.join(".") || "body";
    fields[field] ??= issue.message;
  }
  const firstMessage = Object.values(fields)[0] ?? "Invalid request.";
  return new ApiError(400, "VALIDATION_ERROR", firstMessage, { fields });
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof ZodError) return fromValidation(err);

  // Express has its own errors for things like broken JSON or a body that is
  // too large. They carry a 4xx status, which means the request was at fault.
  const status = (err as { status?: number } | null)?.status;
  if (status && status >= 400 && status < 500) {
    return new ApiError(status, "BAD_REQUEST", "The request could not be read.");
  }

  // Anything else is a bug or an outage. We log the details for ourselves and
  // keep them out of the response, since they could reveal how things work.
  console.error(err);
  return new ApiError(500, "INTERNAL_ERROR", "Something went wrong on our side.");
}

/**
 * Every error in the app ends up here, so they all leave in the same shape.
 * Express 5 also sends us errors thrown inside async routes, which is why the
 * routes don't need a try/catch of their own.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  // If part of the response is already sent, it's too late to change it.
  if (res.headersSent) return next(err);

  const { status, code, message, details } = toApiError(err);
  res.status(status).json({ error: { code, message, ...details } });
};
