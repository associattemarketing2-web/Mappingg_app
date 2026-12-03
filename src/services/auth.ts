import type { SessionUser } from '@/types/models';
import { apiRequest } from './api/client';
import { ApiError } from './api/errors';

// Sign-in / sign-up / password reset against the website's existing routes
// (app/api/auth/*). The server issues the mg_session cookie exactly as it does
// for the website; the app captures it from Set-Cookie.

export type SignupRole = 'buyer' | 'developer' | 'agent';

export interface BuyerProfileInput {
  area: string;
  configuration: string;
  budget: string;
  timeline: string;
  purpose: string;
  /** Plan picked on the sign-up form (a plan code; '' = Free). Paid plans start only after checkout. */
  plan?: string;
}
export interface DeveloperProfileInput {
  company: string;
  designation: string;
  activeProjects: string;
  reraProject: string;
  website: string;
  plan?: string;
}
export interface AgentProfileInput {
  agency: string;
  reraAgent: string;
  areas: string;
  plan?: string;
}

export type SignupInput = {
  name: string;
  email: string;
  mobile: string;
  password: string;
  otp: string;
  ticket: string;
} & (
  | { role: 'buyer'; profile: BuyerProfileInput }
  | { role: 'developer'; profile: DeveloperProfileInput }
  | { role: 'agent'; profile: AgentProfileInput }
);

/** Choices offered by the website's sign-up form (components/landing/body.ts). */
export const SIGNUP_OPTIONS = {
  configuration: ['1 BHK', '2 BHK', '3 BHK', '4+ BHK', 'Plot / Villa'],
  budget: ['Under 1 Cr', '75L - 1.5 Cr', '1.5Cr - 2.5 Cr', '3Cr +'],
  timeline: ['Within 3 months', '3–6 months', '6–12 months', 'Just exploring'],
  purpose: ['Self use', 'Investment', 'Both'],
  designation: ['Owner / Director', 'Sales head', 'Marketing head', 'Other'],
  activeProjects: ['1', '2–5', '6–10', '10+'],
} as const;

interface RawUser {
  id?: string;
  email?: string;
  role?: string;
  name?: string;
  verified?: boolean;
  mobile?: string;
  needsMobile?: boolean;
}

function toUser(u: RawUser): SessionUser {
  return {
    id: String(u.id || ''),
    email: String(u.email || ''),
    role: String(u.role || 'buyer'),
    name: String(u.name || ''),
    verified: u.verified !== false,
    mobile: String(u.mobile || ''),
    needsMobile: u.needsMobile === true,
  };
}

/** Requires a session cookie in the response; without it the app could not stay signed in. */
function requireSession(session: string | null): string {
  if (!session) {
    throw new ApiError(
      'parse',
      'Signed in, but the session could not be saved on this device. Please try again or update the app.',
    );
  }
  return session;
}

export async function login(email: string, password: string): Promise<{ token: string; user: SessionUser }> {
  let session: string | null = null;
  const res = await apiRequest<{ user: RawUser }>('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
    onSession: (t) => {
      session = t;
    },
  });
  return { token: requireSession(session), user: toUser(res.user || {}) };
}

export async function signup(input: SignupInput): Promise<{ token: string; user: SessionUser }> {
  let session: string | null = null;
  const res = await apiRequest<{ user: RawUser }>('/api/auth/signup', {
    method: 'POST',
    body: input,
    onSession: (t) => {
      session = t;
    },
  });
  return { token: requireSession(session), user: toUser(res.user || {}) };
}

/** Who a code is for: sign-up sends both, login a mobile, reset either one. */
export type OtpIdentity = { email: string; mobile?: string } | { email?: undefined; mobile: string };

export type OtpChannel = 'whatsapp' | 'email';

/**
 * Sends a 6-digit code (same as the website's /api/auth/otp) and returns the
 * signed ticket to send back with it, plus where it went (masked). Codes go on
 * WhatsApp; password-reset codes go by email unless `channel` asks for WhatsApp.
 */
export async function requestOtp(
  identity: OtpIdentity,
  purpose: 'signup' | 'reset' | 'login' | 'quick',
  name?: string,
  channel?: OtpChannel,
): Promise<{ ticket: string; to: string; channel: OtpChannel }> {
  const res = await apiRequest<{ data?: { sent?: boolean; ticket?: string; to?: string; channel?: string } }>('/api/auth/otp', {
    method: 'POST',
    body: {
      ...(identity.email ? { email: identity.email.trim() } : {}),
      ...(identity.mobile ? { mobile: identity.mobile } : {}),
      purpose,
      ...(name ? { name } : {}),
      ...(channel ? { channel } : {}),
    },
  });
  const ticket = res?.data?.ticket;
  if (!ticket) throw new ApiError('parse', 'Could not send the code. Please try again.');
  const sentBy: OtpChannel = res.data?.channel === 'email' ? 'email' : 'whatsapp';
  return { ticket, to: String(res.data?.to || (sentBy === 'email' ? identity.email : identity.mobile) || ''), channel: sentBy };
}

/** Sign in with the WhatsApp number + code (website's /api/auth/otp-login). */
export async function otpLogin(mobile: string, otp: string, ticket: string): Promise<{ token: string; user: SessionUser }> {
  let session: string | null = null;
  const res = await apiRequest<{ user: RawUser }>('/api/auth/otp-login', {
    method: 'POST',
    body: { mobile, otp, ticket },
    onSession: (t) => {
      session = t;
    },
  });
  return { token: requireSession(session), user: toUser(res.user || {}) };
}

/**
 * "Create account with WhatsApp OTP" (website's /api/auth/otp-quick, code from
 * purpose 'quick'): signs in when an account already has the number, otherwise
 * creates a buyer account with just the number. `created` tells which.
 */
export async function otpQuick(mobile: string, otp: string, ticket: string): Promise<{ token: string; user: SessionUser; created: boolean }> {
  let session: string | null = null;
  const res = await apiRequest<{ user: RawUser; created?: boolean }>('/api/auth/otp-quick', {
    method: 'POST',
    body: { mobile, otp, ticket },
    onSession: (t) => {
      session = t;
    },
  });
  return { token: requireSession(session), user: toUser(res.user || {}), created: res.created === true };
}

/** Returns the account email (the reset may have been requested by mobile number). */
export async function resetPassword(input: OtpIdentity & { otp: string; ticket: string; password: string }): Promise<string> {
  const res = await apiRequest<{ data?: { email?: string } }>('/api/auth/reset-password', { method: 'POST', body: input });
  return String(res?.data?.email || input.email || '');
}

/** The current session, or null when signed out. The server also renews the cookie here. */
export async function fetchSession(): Promise<SessionUser | null> {
  const res = await apiRequest<{ session: { user: RawUser; home?: string } | null }>('/api/auth/session', { auth: true });
  if (!res?.session?.user) return null;
  const user = toUser(res.session.user);
  if (typeof res.session.home === 'string') user.home = res.session.home;
  return user;
}

/**
 * Whether WhatsApp codes are on (server OTP_ENABLED). The website reads it from
 * the signed-out /api/auth/session answer; older servers don't send it (= on).
 */
export async function otpEnabled(): Promise<boolean> {
  const res = await apiRequest<{ otp?: boolean }>('/api/auth/session');
  return res?.otp !== false;
}

export async function logout(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST', auth: true });
}
