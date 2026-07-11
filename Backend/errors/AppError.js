class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message, { cause });

    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
