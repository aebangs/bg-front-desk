import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

export const CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.send',
];

const calendarProvider = new GoogleAuthProvider();
for (const scope of CALENDAR_SCOPES) {
  calendarProvider.addScope(scope);
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initCalendarAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthFailure?.();
    }
  });
};

export const signInForGoogleCalendar = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, calendarProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Workspace access token was not returned.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getCalendarAccessToken = (): string | null => cachedAccessToken;

export const clearCalendarAccessToken = (): void => {
  cachedAccessToken = null;
};

export interface CalendarEventInput {
  summary: string;
  description: string;
  location?: string;
  startIso: string;
  endIso: string;
}

export interface CalendarEventResponse {
  id: string;
  htmlLink?: string;
  summary?: string;
}

export async function createGoogleCalendarEvent(
  event: CalendarEventInput
): Promise<CalendarEventResponse> {
  const token = getCalendarAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to sync events to Google Calendar.');
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: event.summary,
        description: event.description,
        location: event.location || 'bg Front Desk',
        start: {
          dateTime: event.startIso,
          timeZone,
        },
        end: {
          dateTime: event.endIso,
          timeZone,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google session expired. Please sign in with Google again.');
    }
    throw new Error(`Calendar sync failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as CalendarEventResponse;
}

export interface GmailMessageInput {
  to: string;
  cc?: string;
  subject: string;
  bodyText: string;
}

export interface GmailSendResponse {
  id: string;
  threadId?: string;
}

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function encodeUtf8ToBase64Url(text: string): string {
  return encodeUtf8ToBase64(text)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function sanitizeHeaderLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeMimeHeader(value: string): string {
  const clean = sanitizeHeaderLine(value);
  if (!clean) return '';
  const hasNonAscii = Array.from(clean).some((ch) => ch.charCodeAt(0) > 0x7f);
  if (!hasNonAscii) return clean;
  return `=?UTF-8?B?${encodeUtf8ToBase64(clean)}?=`;
}

export async function sendGmailMessage(
  input: GmailMessageInput
): Promise<GmailSendResponse> {
  const token = getCalendarAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to send host notifications via Gmail.');
  }

  const toClean = sanitizeHeaderLine(input.to);
  if (!toClean) {
    throw new Error('A valid recipient email address is required.');
  }

  const headers = [
    `To: ${toClean}`,
    input.cc && sanitizeHeaderLine(input.cc) ? `Cc: ${sanitizeHeaderLine(input.cc)}` : null,
    `Subject: ${encodeMimeHeader(input.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ]
    .filter(Boolean)
    .join('\r\n');

  const rawMime = `${headers}\r\n\r\n${input.bodyText.replace(/\r?\n/g, '\r\n')}`;
  const raw = encodeUtf8ToBase64Url(rawMime);

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 401 || res.status === 403) {
      if (res.status === 401) {
        cachedAccessToken = null;
      }
      throw new Error(
        res.status === 401
          ? 'Google session expired. Please sign in with Google again.'
          : 'Gmail permission is needed. Please reconnect your Google account and approve email sending.'
      );
    }
    throw new Error(`Gmail send failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as GmailSendResponse;
}
