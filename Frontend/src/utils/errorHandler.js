import toast from "react-hot-toast";

/**
 * User-friendly messages mapped from backend error codes.
 * Falls back to the backend message if no mapping exists.
 */
const errorMessages = {
  INVALID_CREDENTIALS: "Incorrect email or password. Please try again.",
  MISSING_FIELDS: "Please fill in all required fields.",
  VALIDATION_ERROR: "Some of your input is invalid. Please check and try again.",
  USER_NOT_FOUND: "User not found.",
  DUPLICATE_ENTRY: "An account with this email already exists.",
  AI_SERVICE_ERROR: "Face detection failed. Please try a different image.",
  AI_SERVICE_UNAVAILABLE:
    "The face detection service is temporarily unavailable. Please try again later.",
  DB_ERROR: "Something went wrong on our end. Please try again later.",
  MISSING_CONFIG: "The server is misconfigured. Please contact support.",
  INTERNAL_ERROR: "An unexpected error occurred. Please try again later.",
  RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
  UNAUTHORIZED: "You are not authorized. Please sign in again.",
  FORBIDDEN: "You do not have permission to perform this action.",
};

/**
 * Extracts a user-friendly message from a structured error response.
 */
const getUserMessage = (errorData) => {
  if (errorData?.error?.code && errorMessages[errorData.error.code]) {
    return errorMessages[errorData.error.code];
  }
  if (errorData?.error?.message) {
    return errorData.error.message;
  }
  // Legacy format — plain string response from old backend
  if (typeof errorData === "string") {
    return errorData;
  }
  return "An unexpected error occurred. Please try again later.";
};

/**
 * Wraps a fetch call with centralized error handling.
 * - Parses the response JSON.
 * - On non-ok responses, shows a toast and throws so the caller can handle it.
 * - On network errors, shows a toast and throws.
 *
 * @param {string} url
 * @param {RequestInit} options
 * @returns {Promise<any>} Parsed JSON response body
 */
const apiFetch = async (url, options = {}) => {
  let response;

  try {
    response = await fetch(url, options);
  } catch (networkError) {
    toast.error(
      "Unable to connect to the server. Please check your internet connection."
    );
    throw networkError;
  }

  let data;
try {
  data = await response.json();
} catch (parseError) {
  if (!response.ok) {
    toast.error("An unexpected server error occurred.");

    throw new Error(
      `HTTP ${response.status}: Non-JSON error response`,
      { cause: parseError }
    );
  }

  // Response was successful but had no valid JSON body.
  return null;
}

  if (!response.ok) {
    const message = getUserMessage(data);
    toast.error(message);
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

export { apiFetch, getUserMessage };
