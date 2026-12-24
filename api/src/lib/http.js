// A safe error type and input checking.

// Throw this from a route to send a clear error to the browser.
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Checks input against a zod schema. Bad input → 400 with a readable message.
export function validate(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    const err = new HttpError(400, "invalid_input", issue.message);
    err.field = issue.path.join(".") || undefined;
    throw err;
  }
  return result.data;
}
