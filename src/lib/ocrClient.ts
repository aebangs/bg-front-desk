import {
  Carrier,
  DocumentCategory,
  MailDirection,
  PackageType,
  StaffMember,
} from '../types/frontdesk';

export interface DocumentOcrResult {
  title: string;
  category: DocumentCategory;
  department: string;
  linkedRef?: string;
  notes: string;
  extractedText?: string;
}

export interface MailOcrResult {
  direction: MailDirection;
  subject: string;
  sender: string;
  recipientName: string;
  department: string;
  trackingCode?: string;
  carrier: Carrier;
  packageType: PackageType;
  isJobApplication: boolean;
  applicantName?: string;
  positionApplied?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  requiresAction: boolean;
  notes?: string;
  extractedText?: string;
}

export async function runCameraOcrScan(params: {
  imageDataUrl: string;
  mode: 'document';
  staff: StaffMember[];
  getAuthToken: () => Promise<string>;
}): Promise<DocumentOcrResult>;
export async function runCameraOcrScan(params: {
  imageDataUrl: string;
  mode: 'mail';
  staff: StaffMember[];
  getAuthToken: () => Promise<string>;
}): Promise<MailOcrResult>;
export async function runCameraOcrScan({
  imageDataUrl,
  mode,
  staff,
  getAuthToken,
}: {
  imageDataUrl: string;
  mode: 'document' | 'mail';
  staff: StaffMember[];
  getAuthToken: () => Promise<string>;
}): Promise<DocumentOcrResult | MailOcrResult> {
  if (!navigator.onLine) {
    throw new Error('AI OCR requires an active internet connection. You can still enter fields manually offline.');
  }

  const token = await getAuthToken();
  const res = await fetch('/api/ocr/scan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      imageDataUrl,
      mode,
      staffHints: staff.map((s) => ({ name: s.name, department: s.department })),
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: string;
    data?: DocumentOcrResult | MailOcrResult;
  };

  if (!res.ok || !payload.data) {
    throw new Error(payload.error || 'Unable to scan image with AI OCR.');
  }

  return payload.data;
}

export async function compressScanImageDataUrl(rawDataUrl: string): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Unable to decode image for OCR scan.'));
    img.src = rawDataUrl;
  });

  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
  const w = Math.max(80, Math.round((img.width || maxSide) * scale));
  const h = Math.max(80, Math.round((img.height || maxSide) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  return canvas.toDataURL('image/jpeg', 0.85);
}
