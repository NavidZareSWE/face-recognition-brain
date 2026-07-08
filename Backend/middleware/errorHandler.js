import AppError from "../errors/AppError.js";

/**
 * Centralized error handler middleware.
 * - Operational errors (AppError): returns structured JSON with the error's own status/code/message.
 * - Unexpected errors: logs the full stack for debugging, returns a generic 500 response.
 * - Never exposes stack traces or internal details to the client.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  // Prevent sending a response if headers are already sent
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError && err.isOperational) {
    // Known operational error — safe to expose message to client
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  // Unexpected / programming error — log full details, send generic response
  console.error("[Unhandled Error]", {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again later.",
    },
  });
};

export default errorHandler;
