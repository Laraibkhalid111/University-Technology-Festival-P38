// Central error handling. Every API failure is JSON: { message, fieldErrors? }.

export class HttpError extends Error {
  constructor(status, message, fieldErrors, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.details = details;
  }
}

// Unknown /api routes must answer with JSON, never the frontend's index.html.
export function apiNotFound(req, res) {
  res.status(404).json({ message: "API route not found." });
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof HttpError) {
    const body = { message: error.message };
    if (error.fieldErrors) {
      body.fieldErrors = error.fieldErrors;
    }
    if (error.details) body.details = error.details;
    return res.status(error.status).json(body);
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "The request body is not valid JSON." });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "The request body is too large." });
  }

  console.error("Unhandled server error:", error.message);
  return res.status(500).json({ message: "Something went wrong on the server. Please try again." });
}
