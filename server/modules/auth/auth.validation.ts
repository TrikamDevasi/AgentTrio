export interface AuthValidationResult<T> {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: T;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 100) {
    return 'Password must be 100 characters or fewer.';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function validateRegisterInput(
  raw: Record<string, unknown> | null | undefined
): AuthValidationResult<RegisterPayload> {
  const errors: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'Registration details are required.' } };
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (name.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  } else if (name.length > 80) {
    errors.name = 'Full name must be 80 characters or fewer.';
  }

  const email = typeof raw.email === 'string' ? normalizeEmail(raw.email) : '';
  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const password = typeof raw.password === 'string' ? raw.password : '';
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    errors.password = pwErr;
  }

  if (typeof raw.confirmPassword === 'string' && raw.confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: { name, email, password },
  };
}

export function validateLoginInput(
  raw: Record<string, unknown> | null | undefined
): AuthValidationResult<LoginPayload> {
  const errors: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'Email and password are required.' } };
  }

  const email = typeof raw.email === 'string' ? normalizeEmail(raw.email) : '';
  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const password = typeof raw.password === 'string' ? raw.password : '';
  if (!password) {
    errors.password = 'Password is required.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: { email, password },
  };
}
