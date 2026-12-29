export const REQUEST_MIN_LENGTH = 20;
export const REQUEST_MAX_LENGTH = 5000;

/** Returns an error message, or true when the request can be analysed. */
export function validateRequest(value: string): true | string {
  const length = value.trim().length;

  if (length === 0) return "Paste the client's request before analysing it.";
  if (length < REQUEST_MIN_LENGTH) {
    return `This is too short to check. Add at least ${REQUEST_MIN_LENGTH} characters.`;
  }
  if (value.length > REQUEST_MAX_LENGTH) {
    return `This is too long. Shorten it to ${REQUEST_MAX_LENGTH.toLocaleString("en-US")} characters or fewer.`;
  }
  return true;
}
