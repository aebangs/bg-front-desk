import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseConfig {
  projectId: string;
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig: FirebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));

let cachedCerts: { keys: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicKeys(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.keys;
  }

  const res = await fetch(FIREBASE_CERT_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${res.status}).`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSecs = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const keys = (await res.json()) as Record<string, string>;

  cachedCerts = {
    keys,
    expiresAt: now + Math.max(60, maxAgeSecs - 60) * 1000,
  };
  return keys;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const raw = Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
  return JSON.parse(raw) as T;
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
}

class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AuthError('Invalid authentication token format.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new AuthError('Unsupported token signing algorithm.');
  }

  const keys = await getFirebasePublicKeys();
  const cert = keys[header.kid];
  if (!cert) {
    throw new AuthError('Signing certificate not found for token.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigBuf = Buffer.from(
    sigB64.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  );
  if (!verifier.verify(cert, sigBuf)) {
    throw new AuthError('Token signature verification failed.');
  }

  const nowSecs = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;

  if (payload.aud !== firebaseConfig.projectId || payload.iss !== expectedIssuer) {
    throw new AuthError('Token project or issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new AuthError('Token subject missing.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSecs) {
    throw new AuthError('Authentication token expired. Please refresh and sign in again.');
  }
  if (!payload.email_verified) {
    throw new AuthError('Verified email account required.');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: Boolean(payload.email_verified),
  };
}

interface StaffHint {
  name: string;
  department: string;
}

interface ParsedMailDraft {
  direction: 'Incoming' | 'Outgoing';
  referenceCode: string;
  referenceMode: 'Auto' | 'Custom';
  subject: string;
  sender: string;
  recipientName: string;
  department: string;
  carrier: 'UPS' | 'FedEx' | 'DHL' | 'USPS' | 'Local Courier' | 'Internal Mail';
  packageType: 'Mail' | 'Parcel' | 'Envelope' | 'Equipment' | 'Perishable' | 'Application File';
  isJobApplication: boolean;
  applicantName: string;
  positionApplied: string;
  applicantEmail: string;
  applicantPhone: string;
  trackingCode: string;
  storageBay: string;
  arrivedAt: string;
  status: 'Received' | 'Action Required' | 'Notified' | 'Scheduled' | 'Overdue' | 'Collected' | 'Dispatched';
  requiresAction: boolean;
  notes: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/mail/parse-csv', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required to use the AI CSV import agent.' });
        return;
      }
      const idToken = authHeader.slice(7).trim();
      await verifyFirebaseIdToken(idToken);

      const body = req.body as { csvText?: unknown; staffHints?: unknown };
      if (typeof body?.csvText !== 'string' || body.csvText.trim().length < 5) {
        res.status(400).json({ error: 'Please provide non-empty CSV content to import.' });
        return;
      }

      const csvText = body.csvText.slice(0, 120_000);
      const staffHints: StaffHint[] = Array.isArray(body.staffHints)
        ? body.staffHints
            .filter(
              (item): item is StaffHint =>
                Boolean(item) &&
                typeof (item as StaffHint).name === 'string' &&
                typeof (item as StaffHint).department === 'string'
            )
            .slice(0, 50)
        : [];

      const staffDirectoryStr =
        staffHints.length > 0
          ? staffHints.map((s) => `${s.name} (${s.department})`).join('; ')
          : 'Elena Rostova (Operations); Marcus Vance (Engineering); Kenji Takahashi (Design); Priya Nair (Legal); Hannah Lindqvist (People); David Morales (Facilities)';

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Parse the following legacy mailroom CSV data into structured mail/delivery records for our front desk database.\n\nStaff Directory Hints: ${staffDirectoryStr}\n\nCSV Data:\n${csvText}`,
        config: {
          systemInstruction:
            'You are an intelligent front-desk mailroom data migration agent. ' +
            'Parse every data row (skipping header rows, up to 100 rows) from the provided CSV text. ' +
            'Rules:\n' +
            '1. Determine direction: "Incoming" or "Outgoing" based on column values (e.g. inbound/received vs outbound/sent/dispatched).\n' +
            '2. referenceMode & referenceCode: If the CSV supplies a custom reference/file/ref number, set referenceMode="Custom" and copy it to referenceCode. Otherwise set referenceMode="Auto" and generate a clean code like "BG-IMP-001", "BG-IMP-002", etc.\n' +
            '3. Write a concise, clear subject describing the mail item if the CSV lacks an explicit subject column.\n' +
            '4. Detect job-seeker application files (CV, resume, cover letter, job application, candidate dossier): set packageType="Application File", isJobApplication=true, and populate applicantName, positionApplied, applicantEmail, and applicantPhone when present (default department to "People" if unspecified).\n' +
            '5. Map carrier strictly to one of: "UPS", "FedEx", "DHL", "USPS", "Local Courier", "Internal Mail".\n' +
            '6. Map packageType strictly to one of: "Mail", "Parcel", "Envelope", "Equipment", "Perishable", "Application File".\n' +
            '7. Map status strictly to one of: "Received", "Action Required", "Notified", "Scheduled", "Overdue", "Collected", "Dispatched". If outgoing and already sent, use "Dispatched". If urgent/signature/review needed, set status="Action Required" and requiresAction=true.\n' +
            '8. Match recipientName and department against the Staff Directory Hints where possible, or infer sensible defaults ("Front Desk", "Operations"). Keep all strings concise and non-empty for required fields.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'One-sentence summary of what the AI agent extracted from the CSV.',
              },
              records: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    direction: { type: Type.STRING, enum: ['Incoming', 'Outgoing'] },
                    referenceCode: { type: Type.STRING },
                    referenceMode: { type: Type.STRING, enum: ['Auto', 'Custom'] },
                    subject: { type: Type.STRING },
                    sender: { type: Type.STRING },
                    recipientName: { type: Type.STRING },
                    department: { type: Type.STRING },
                    carrier: {
                      type: Type.STRING,
                      enum: ['UPS', 'FedEx', 'DHL', 'USPS', 'Local Courier', 'Internal Mail'],
                    },
                    packageType: {
                      type: Type.STRING,
                      enum: ['Mail', 'Parcel', 'Envelope', 'Equipment', 'Perishable', 'Application File'],
                    },
                    isJobApplication: { type: Type.BOOLEAN },
                    applicantName: { type: Type.STRING },
                    positionApplied: { type: Type.STRING },
                    applicantEmail: { type: Type.STRING },
                    applicantPhone: { type: Type.STRING },
                    trackingCode: { type: Type.STRING },
                    storageBay: { type: Type.STRING },
                    arrivedAt: { type: Type.STRING },
                    status: {
                      type: Type.STRING,
                      enum: [
                        'Received',
                        'Action Required',
                        'Notified',
                        'Scheduled',
                        'Overdue',
                        'Collected',
                        'Dispatched',
                      ],
                    },
                    requiresAction: { type: Type.BOOLEAN },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'direction',
                    'referenceCode',
                    'referenceMode',
                    'subject',
                    'sender',
                    'recipientName',
                    'department',
                    'carrier',
                    'packageType',
                    'isJobApplication',
                    'status',
                    'requiresAction',
                  ],
                },
              },
            },
            required: ['summary', 'records'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI agent returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { summary?: string; records?: ParsedMailDraft[] };
      const records = Array.isArray(parsed.records) ? parsed.records : [];
      res.json({
        summary: parsed.summary || `Extracted ${records.length} mail records.`,
        records,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process CSV with AI agent.';
      const statusCode = err instanceof AuthError ? 401 : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/ocr/scan', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required to use AI Camera OCR.' });
        return;
      }
      const idToken = authHeader.slice(7).trim();
      await verifyFirebaseIdToken(idToken);

      const body = req.body as {
        imageDataUrl?: unknown;
        mode?: unknown;
        staffHints?: unknown;
      };

      if (typeof body?.imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Please capture or upload an image first.' });
        return;
      }

      const match = body.imageDataUrl.match(
        /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Use JPEG, PNG, or WebP.' });
        return;
      }

      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const base64Data = match[2];
      const mode = body.mode === 'mail' ? 'mail' : 'document';

      const staffHints: StaffHint[] = Array.isArray(body.staffHints)
        ? body.staffHints
            .filter(
              (item): item is StaffHint =>
                Boolean(item) &&
                typeof (item as StaffHint).name === 'string' &&
                typeof (item as StaffHint).department === 'string'
            )
            .slice(0, 50)
        : [];

      const staffDirectoryStr =
        staffHints.length > 0
          ? staffHints.map((s) => `${s.name} (${s.department})`).join('; ')
          : 'Elena Rostova (Operations); Marcus Vance (Engineering); Kenji Takahashi (Design); Priya Nair (Legal); Hannah Lindqvist (People); David Morales (Facilities)';

      const ai = getAiClient();

      if (mode === 'document') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text:
                'Perform OCR and document classification on this scanned front-desk paper/image. ' +
                `Available departments: ${staffDirectoryStr}. ` +
                'Extract a clear document title, best-matching category, department, any visible reference/tracking/invoice/NDA number into linkedRef, concise summary notes, and key extracted text.',
            },
          ],
          config: {
            systemInstruction:
              'You are a front-desk document OCR assistant. Extract accurate metadata from scanned letters, NDAs, waybills, invoices, permits, or HR application files. Keep title under 120 chars and notes concise.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    'Legal & NDA',
                    'Mail & Parcel Scan',
                    'HR & Application',
                    'Invoices & Permits',
                    'Facilities & Security',
                  ],
                },
                department: { type: Type.STRING },
                linkedRef: { type: Type.STRING },
                notes: { type: Type.STRING },
                extractedText: { type: Type.STRING },
              },
              required: ['title', 'category', 'department', 'notes'],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'AI OCR returned an empty response.' });
          return;
        }
        res.json({ mode: 'document', data: JSON.parse(rawText) });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text:
              'Perform OCR on this envelope, shipping label, courier waybill, or job application cover sheet. ' +
              `Staff Directory Hints: ${staffDirectoryStr}. ` +
              'Extract sender, recipientName, department, trackingCode, carrier, packageType, subject, whether it is a job application (CV/resume/cover letter), and any handling notes.',
          },
        ],
        config: {
          systemInstruction:
            'You are a front-desk mailroom OCR agent reading shipping labels, envelopes, courier slips, and job applications. Match recipientName and department against the Staff Directory Hints when visible.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              direction: { type: Type.STRING, enum: ['Incoming', 'Outgoing'] },
              subject: { type: Type.STRING },
              sender: { type: Type.STRING },
              recipientName: { type: Type.STRING },
              department: { type: Type.STRING },
              trackingCode: { type: Type.STRING },
              carrier: {
                type: Type.STRING,
                enum: ['UPS', 'FedEx', 'DHL', 'USPS', 'Local Courier', 'Internal Mail'],
              },
              packageType: {
                type: Type.STRING,
                enum: ['Mail', 'Parcel', 'Envelope', 'Equipment', 'Perishable', 'Application File'],
              },
              isJobApplication: { type: Type.BOOLEAN },
              applicantName: { type: Type.STRING },
              positionApplied: { type: Type.STRING },
              applicantEmail: { type: Type.STRING },
              applicantPhone: { type: Type.STRING },
              requiresAction: { type: Type.BOOLEAN },
              notes: { type: Type.STRING },
              extractedText: { type: Type.STRING },
            },
            required: [
              'direction',
              'subject',
              'sender',
              'recipientName',
              'department',
              'carrier',
              'packageType',
              'isJobApplication',
              'requiresAction',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI OCR returned an empty response.' });
        return;
      }
      res.json({ mode: 'mail', data: JSON.parse(rawText) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to scan image with AI OCR.';
      const statusCode = err instanceof AuthError ? 401 : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`bg Front Desk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
