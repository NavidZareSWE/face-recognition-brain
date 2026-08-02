import AppError from "./AppError.js";

// Centralized error code definitions
const ErrorCodes = {
  // Authentication & Authorization
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  MISSING_FIELDS: "MISSING_FIELDS",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",

  // Validation
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INVALID_INPUT: "INVALID_INPUT",

  // Database
  DB_ERROR: "DB_ERROR",
  DB_CONNECTION_FAILED: "DB_CONNECTION_FAILED",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  DUPLICATE_ENTRY: "DUPLICATE_ENTRY",

  // AI / External Services
  AI_SERVICE_ERROR: "AI_SERVICE_ERROR",
  AI_SERVICE_UNAVAILABLE: "AI_SERVICE_UNAVAILABLE",
  EXTERNAL_SERVICE_ERROR: "EXTERNAL_SERVICE_ERROR",

  // Configuration
  MISSING_CONFIG: "MISSING_CONFIG",

  // General
  INTERNAL_ERROR: "INTERNAL_ERROR",
  NOT_FOUND: "NOT_FOUND",
  RATE_LIMITED: "RATE_LIMITED",
};

// Factory functions for common errors
const Errors = {
  missingFields: (fields) =>
    new AppError(400, ErrorCodes.MISSING_FIELDS, "Incorrect form submission.", {
      fields,
    }),

  invalidCredentials: () =>
    new AppError(400, ErrorCodes.INVALID_CREDENTIALS, "Wrong Credentials"),

  userNotFound: () =>
    new AppError(404, ErrorCodes.USER_NOT_FOUND, "No such user"),

  duplicateEntry: (field) =>
    new AppError(409, ErrorCodes.DUPLICATE_ENTRY, "Unable to Register", {
      field,
    }),

  dbError: (operation) =>
    new AppError(500, ErrorCodes.DB_ERROR, "A database error occurred.", {
      operation,
    }),

  aiServiceError: (detail) =>
    new AppError(
      502,
      ErrorCodes.AI_SERVICE_ERROR,
      "AI service request failed.",
      { detail }
    ),

  aiServiceUnavailable: () =>
    new AppError(
      503,
      ErrorCodes.AI_SERVICE_UNAVAILABLE,
      "AI service is currently unavailable. Please try again later."
    ),

  internalError: () =>
    new AppError(
      500,
      ErrorCodes.INTERNAL_ERROR,
      "An unexpected error occurred. Please try again later."
    ),

  invalidInput: (detail) =>
    new AppError(400, ErrorCodes.VALIDATION_ERROR, "Invalid input.", {
      detail,
    }),

  missingConfig: (keys) =>
    new AppError(
      500,
      ErrorCodes.MISSING_CONFIG,
      "Server configuration error.",
      { keys }
    ),
};

export { ErrorCodes, Errors };
