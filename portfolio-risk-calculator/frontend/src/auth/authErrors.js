// Turns Supabase Auth errors into messages for the user.

const BY_CODE = {
  invalid_credentials: 'The email or password is incorrect.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_exists: 'An account with this email already exists. Sign in instead.',
  weak_password: 'Choose a stronger password: at least 8 characters, mixing letters and numbers.',
  email_address_invalid: 'That email address isn’t valid.',
  email_not_confirmed: 'Confirm your email address first, using the link we sent you.',
  over_email_send_rate_limit: 'Too many emails have been sent recently. Try again in about an hour.',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  same_password: 'The new password must be different from the current one.',
  signup_disabled: 'New sign-ups are turned off for this site.',
  session_expired: 'Your session has expired. Sign in again.',
};

export function authMessage(error) {
  if (!error) return null;
  if (BY_CODE[error.code]) return BY_CODE[error.code];
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'Couldn’t reach the sign-in service. Check your connection and try again.';
  return error.message || 'Something went wrong. Please try again.';
}

export const MIN_PASSWORD_LENGTH = 8;

/** Client-side checks before calling Supabase. Returns a message or null. */
export function checkPassword(password, confirm) {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Use both letters and numbers.';
  if (confirm !== undefined && password !== confirm) return 'The two passwords don’t match.';
  return null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;