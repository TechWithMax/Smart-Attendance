export class HttpError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (m, code, d) => new HttpError(400, m, code, d);
export const unauthorized = (m = 'Authentication required', code = 'unauthorized') => new HttpError(401, m, code);
export const forbidden = (m = 'Not allowed', code = 'forbidden') => new HttpError(403, m, code);
export const notFound = (m = 'Not found') => new HttpError(404, m, 'not_found');
export const conflict = (m, code = 'conflict') => new HttpError(409, m, code);
export const tooMany = (m, code = 'too_many_attempts') => new HttpError(429, m, code);
