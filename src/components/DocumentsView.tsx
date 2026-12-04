import {
  Camera,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  Printer,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { runCameraOcrScan } from '../lib/ocrClient';
import {
  AccessProfile,
  CompanyProfile,
  DocumentCategory,
  DocumentMimeType,
  DocumentSourceMethod,
  ScannedDocument,
  StaffMember,
} from '../types/frontdesk';
import { BgLogo } from './BgLogo';

interface DocumentsViewProps {
  documents: ScannedDocument[];
  staff: StaffMember[];
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  isOnline: boolean;
  hasPendingSync: boolean;
  initialSearchQuery?: string;
  getAuthToken?: () => Promise<string>;
  onCreateDocument: (docItem: ScannedDocument) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
  onOpenReport: () => void;
}

const CATEGORIES: DocumentCategory[] = [
  'Legal & NDA',
  'Mail & Parcel Scan',
  'HR & Application',
  'Invoices & Permits',
  'Facilities & Security',
];

const INPUT_CLS =
  'w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600';

const LABEL_CLS = 'block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function applyDocumentScanEnhancement(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  highContrastBw: boolean
) {
  if (!highContrastBw) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // Boost contrast for clean paper scan legibility
    const contrasted = Math.max(0, Math.min(255, (lum - 128) * 1.45 + 138));
    d[i] = contrasted;
    d[i + 1] = contrasted;
    d[i + 2] = contrasted;
  }
  ctx.putImageData(imgData, 0, 0);
}

async function compressImageDataUrl(
  rawDataUrl: string,
  highContrastBw = false
): Promise<{ dataUrl: string; mimeType: DocumentMimeType; bytes: number }> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Unable to decode image for document vault.'));
    img.src = rawDataUrl;
  });

  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
  const w = Math.max(100, Math.round((img.width || maxSide) * scale));
  const h = Math.max(100, Math.round((img.height || maxSide) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  if (highContrastBw) {
    applyDocumentScanEnhancement(ctx, w, h, true);
  }

  let quality = 0.84;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > 680000 && quality > 0.35) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > 720000) {
    // Fallback smaller resize
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.round(w * 0.7);
    smallCanvas.height = Math.round(h * 0.7);
    const sctx = smallCanvas.getContext('2d');
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      dataUrl = smallCanvas.toDataURL('image/jpeg', 0.72);
    }
  }

  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  return { dataUrl, mimeType: 'image/jpeg', bytes: approxBytes };
}

export function DocumentsView({
  documents,
  staff,
  companyProfile,
  activeProfile,
  isOnline,
  hasPendingSync,
  initialSearchQuery = '',
  getAuthToken,
  onCreateDocument,
  onDeleteDocument,
  onOpenReport,
}: DocumentsViewProps) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [categoryFilter, setCategoryFilter] = useState<'All' | DocumentCategory>('All');
  const [previewDoc, setPreviewDoc] = useState<ScannedDocument | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  // Scanner / Upload Modal State
  const [captureMode, setCaptureMode] = useState<'upload' | 'camera'>('upload');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [enhanceScanBw, setEnhanceScanBw] = useState(true);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Legal & NDA');
  const [department, setDepartment] = useState(
    staff[0]?.department || activeProfile.department || 'Operations'
  );
  const [linkedRef, setLinkedRef] = useState('');
  const [notes, setNotes] = useState('');
  const [sourceMethod, setSourceMethod] = useState<DocumentSourceMethod>('File Upload');
  const [draftMime, setDraftMime] = useState<DocumentMimeType>('image/jpeg');
  const [draftFileName, setDraftFileName] = useState('');
  const [draftSizeBytes, setDraftSizeBytes] = useState(0);
  const [draftDataUrl, setDraftDataUrl] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatusNote, setOcrStatusNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!scanModalOpen) {
      stopCamera();
    }
  }, [scanModalOpen]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const departments = useMemo(() => {
    const set = new Set(staff.map((s) => s.department));
    set.add('Operations');
    set.add('Administration');
    return Array.from(set);
  }, [staff]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((docItem) => {
      if (categoryFilter !== 'All' && docItem.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        docItem.title.toLowerCase().includes(q) ||
        docItem.referenceCode.toLowerCase().includes(q) ||
        docItem.department.toLowerCase().includes(q) ||
        docItem.category.toLowerCase().includes(q) ||
        docItem.uploadedBy.toLowerCase().includes(q) ||
        (docItem.linkedRef ?? '').toLowerCase().includes(q)
      );
    });
  }, [documents, categoryFilter, searchQuery]);

  const startCamera = async () => {
    setCameraError(null);
    setCaptureMode('camera');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera capture is unavailable in this browser context. Use File Upload or device camera file picker below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera access denied or unavailable (${err.message}). Use File Upload instead.`
          : 'Unable to access camera. Use File Upload instead.'
      );
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setFormError(null);

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    try {
      const rawUrl = canvas.toDataURL('image/jpeg', 0.92);
      const compressed = await compressImageDataUrl(rawUrl, enhanceScanBw);
      setSourceMethod('Camera Scan');
      setDraftDataUrl(compressed.dataUrl);
      setDraftMime(compressed.mimeType);
      setDraftSizeBytes(compressed.bytes);
      setDraftFileName(`scan-${Date.now()}.jpg`);
      if (!title.trim()) {
        setTitle(`Scanned Document (${new Date().toLocaleDateString()})`);
      }
      stopCamera();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to capture document image.');
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);

    const isPdf = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');
    if (!isPdf && !isImage) {
      setFormError('Supported formats: PNG, JPEG, WebP images or PDF files.');
      return;
    }

    const reader = new FileReader();
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsDataURL(file);
    });

    if (isPdf) {
      if (rawDataUrl.length > 740000) {
        setFormError(
          'PDF exceeds the 520KB direct document storage limit. Compress the PDF or scan as an image.'
        );
        return;
      }
      setSourceMethod('File Upload');
      setDraftDataUrl(rawDataUrl);
      setDraftMime('application/pdf');
      setDraftFileName(file.name.slice(0, 180));
      setDraftSizeBytes(file.size);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 160));
      }
      return;
    }

    try {
      const compressed = await compressImageDataUrl(rawDataUrl, enhanceScanBw);
      setSourceMethod(captureMode === 'camera' ? 'Camera Scan' : 'File Upload');
      setDraftDataUrl(compressed.dataUrl);
      setDraftMime(compressed.mimeType);
      setDraftFileName(file.name.slice(0, 180));
      setDraftSizeBytes(compressed.bytes);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 160));
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const resetModal = () => {
    stopCamera();
    setTitle('');
    setLinkedRef('');
    setNotes('');
    setDraftDataUrl('');
    setDraftFileName('');
    setDraftSizeBytes(0);
    setOcrStatusNote(null);
    setOcrLoading(false);
    setFormError(null);
    setCameraError(null);
  };

  const handleRunDocumentOcr = async () => {
    if (!draftDataUrl || draftMime === 'application/pdf' || !getAuthToken) return;
    setOcrLoading(true);
    setOcrStatusNote(null);
    setFormError(null);
    try {
      const result = await runCameraOcrScan({
        imageDataUrl: draftDataUrl,
        mode: 'document',
        staff,
        getAuthToken,
      });
      if (result.title) setTitle(result.title.slice(0, 160));
      if (CATEGORIES.includes(result.category)) setCategory(result.category);
      if (result.department) {
        const matchedDept = departments.find(
          (d) => d.toLowerCase() === result.department.toLowerCase()
        );
        if (matchedDept) setDepartment(matchedDept);
      }
      if (result.linkedRef) setLinkedRef(result.linkedRef.slice(0, 64));
      if (result.notes) setNotes(result.notes.slice(0, 500));
      setOcrStatusNote('AI OCR extracted document title, category, and reference.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to extract text with AI OCR.');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveDocument = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('Please provide a document title.');
      return;
    }
    if (!draftDataUrl) {
      setFormError('Please scan with your camera or upload an image/PDF file first.');
      return;
    }

    setSubmitting(true);
    try {
      const ts = Date.now();
      const refNum = 101 + documents.length;
      const newDoc: ScannedDocument = {
        id: `doc-${ts}`,
        referenceCode: `DOC-2026-${String(refNum).padStart(3, '0')}`,
        title: title.trim().slice(0, 160),
        category,
        sourceMethod,
        mimeType: draftMime,
        fileName: draftFileName || `scan-${ts}.jpg`,
        fileSizeBytes: draftSizeBytes || Math.round((draftDataUrl.length * 3) / 4),
        fileDataUrl: draftDataUrl,
        department,
        uploadedBy: activeProfile.userName,
        scannedAt: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        linkedRef: linkedRef.trim().slice(0, 64) || undefined,
        notes: notes.trim().slice(0, 500) || undefined,
      };
      await onCreateDocument(newDoc);
      resetModal();
      setScanModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to archive document.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadDocument = (docItem: ScannedDocument) => {
    const a = document.createElement('a');
    a.href = docItem.fileDataUrl;
    a.download = docItem.fileName || `${docItem.referenceCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('documentsVaultTitle')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('documentsVaultDesc')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
              !isOnline
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : hasPendingSync
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                {t('statusOffline')}
              </>
            ) : hasPendingSync ? (
              <>
                <ScanLine className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                {t('statusSyncing')}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t('statusSynced')}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t('printRegister')}
          </button>

          <button
            type="button"
            onClick={() => {
              resetModal();
              setCaptureMode('camera');
              setScanModalOpen(true);
              startCamera();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            {t('scanWithCamera')}
          </button>

          <button
            type="button"
            onClick={() => {
              resetModal();
              setCaptureMode('upload');
              setScanModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
            {t('uploadFile')}
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['All', ...CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  active
                    ? 'bg-slate-900 dark:bg-blue-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'All' ? t('all') : cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchDocsPlaceholder')}
            className="w-full ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Document Cards / Grid */}
      {filteredDocuments.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-3">
          <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No documents found in this category
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Use &ldquo;Scan Document&rdquo; with your device camera or &ldquo;Upload File&rdquo; to archive important records into Firestore cloud storage.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocuments.map((docItem) => {
            const isPdf = docItem.mimeType === 'application/pdf';
            return (
              <article
                key={docItem.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {docItem.referenceCode}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                          {docItem.category}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">
                        {docItem.title}
                      </h3>
                    </div>

                    <div className="w-12 h-12 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      {isPdf ? (
                        <FileText className="w-5 h-5 text-red-600 dark:text-red-400" aria-hidden="true" />
                      ) : (
                        <img
                          src={docItem.fileDataUrl}
                          alt={docItem.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>
                      <span className="text-slate-400 dark:text-slate-500">Dept:</span>{' '}
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {docItem.department}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      {formatBytes(docItem.fileSizeBytes)}
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500">Source:</span>{' '}
                      <span>{docItem.sourceMethod}</span>
                    </div>
                    <div className="text-right font-mono">{docItem.scannedAt}</div>
                  </div>

                  {docItem.linkedRef && (
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded px-2 py-1">
                      Linked Ref: {docItem.linkedRef}
                    </div>
                  )}

                  {docItem.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-snug">
                      {docItem.notes}
                    </p>
                  )}
                </div>

                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    By {docItem.uploadedBy}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(docItem)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      Preview
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadDocument(docItem)}
                      aria-label={`Download ${docItem.title}`}
                      className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteDocument(docItem.id)}
                      aria-label={`Delete ${docItem.title}`}
                      className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Scan & Upload Modal */}
      {scanModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h2
                  id="scan-modal-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Scan or Upload Important Document
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Stored securely in Firestore online vault · Works offline and auto-syncs
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setScanModalOpen(false);
                }}
                aria-label="Close scanner modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDocument} className="p-6 space-y-4 overflow-y-auto">
              {/* Mode Switcher */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setCaptureMode('upload');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      captureMode === 'upload'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    File Upload (Image / PDF)
                  </button>
                  <button
                    type="button"
                    onClick={startCamera}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      captureMode === 'camera'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    Live Camera Scanner
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enhanceScanBw}
                    onChange={(e) => setEnhanceScanBw(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  High-Contrast Document Scan
                </label>
              </div>

              {/* Camera Viewport or File Picker */}
              {captureMode === 'camera' && (
                <div className="space-y-3">
                  {cameraError ? (
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 space-y-2">
                      <div>{cameraError}</div>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-md text-xs font-medium cursor-pointer">
                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                        Capture via Device Camera Picker
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleFileSelected}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  ) : cameraActive ? (
                    <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-64 object-contain"
                      />
                      <div className="p-3 bg-slate-900/90 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-300">
                          Align document flat inside frame and click Capture Scan
                        </span>
                        <button
                          type="button"
                          onClick={handleCaptureCameraFrame}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                        >
                          <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('captureScan')}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {(captureMode === 'upload' || !cameraActive) && (
                <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-lg p-5 text-center cursor-pointer bg-slate-50/70 dark:bg-slate-950/50 transition-colors">
                  <FileUp className="w-6 h-6 text-slate-400 mx-auto mb-1.5" aria-hidden="true" />
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Click to select PNG, JPEG, WebP, or PDF (or take a photo on mobile)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Images are automatically compressed &amp; optimized for cloud storage
                  </div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={handleFileSelected}
                    className="sr-only"
                  />
                </label>
              )}

              {/* Draft Preview */}
              {draftDataUrl && (
                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-14 h-14 rounded border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                        {draftMime === 'application/pdf' ? (
                          <FileText className="w-6 h-6 text-red-600" aria-hidden="true" />
                        ) : (
                          <img src={draftDataUrl} alt="Captured scan preview" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                          Ready: {draftFileName}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                          {sourceMethod} · {draftMime} · {formatBytes(draftSizeBytes)}
                        </div>
                      </div>
                    </div>

                    {draftMime !== 'application/pdf' && getAuthToken && (
                      <button
                        type="button"
                        onClick={handleRunDocumentOcr}
                        disabled={ocrLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        {ocrLoading ? 'Reading OCR...' : 'AI OCR Auto-Fill'}
                      </button>
                    )}
                  </div>
                  {ocrStatusNote && (
                    <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                      {ocrStatusNote}
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              {/* Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="doc-title" className={LABEL_CLS}>
                    Document Title *
                  </label>
                  <input
                    id="doc-title"
                    required
                    maxLength={160}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Signed Vendor NDA / Delivery Waybill / Candidate Passport"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="doc-cat" className={LABEL_CLS}>
                    Category
                  </label>
                  <select
                    id="doc-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className={INPUT_CLS}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-dept" className={LABEL_CLS}>
                    Department
                  </label>
                  <select
                    id="doc-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className={INPUT_CLS}
                  >
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-ref" className={LABEL_CLS}>
                    Linked Mail / Visitor Reference (Optional)
                  </label>
                  <input
                    id="doc-ref"
                    maxLength={64}
                    type="text"
                    value={linkedRef}
                    onChange={(e) => setLinkedRef(e.target.value)}
                    placeholder="BG-IN-2602 or BG-4812"
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="doc-notes" className={LABEL_CLS}>
                    Archive Notes
                  </label>
                  <input
                    id="doc-notes"
                    maxLength={500}
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Verified original hardcopy stored in Cabinet B"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setScanModalOpen(false);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting || !draftDataUrl}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {submitting ? t('statusSyncing') : t('saveToVault')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview Modal (with Company Watermark Print Option) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-doc-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                  {previewDoc.referenceCode} · {previewDoc.category}
                </div>
                <h2
                  id="preview-doc-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
                >
                  {previewDoc.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950 flex flex-col items-center">
              <div
                id="printable-report"
                className="relative bg-white text-slate-900 border border-slate-200 rounded-lg p-6 w-full max-w-2xl shadow-xs overflow-hidden space-y-4"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
                >
                  {companyProfile.logoDataUrl ? (
                    <img
                      src={companyProfile.logoDataUrl}
                      alt=""
                      className="w-72 h-72 object-contain opacity-[0.06]"
                    />
                  ) : (
                    <BgLogo className="w-72 h-72 opacity-[0.05]" />
                  )}
                </div>

                <div className="relative z-10 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <BgLogo
                        className="w-8 h-8 shrink-0"
                        logoDataUrl={companyProfile.logoDataUrl}
                        alt={companyProfile.companyName || 'bg Front Desk'}
                      />
                      <div>
                        <div className="font-display font-bold text-slate-900">
                          {companyProfile.companyName || 'bg Front Desk'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {previewDoc.referenceCode} · {previewDoc.department}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-slate-500">
                      <div>{previewDoc.scannedAt}</div>
                      <div>{previewDoc.uploadedBy}</div>
                    </div>
                  </div>

                  {previewDoc.mimeType === 'application/pdf' ? (
                    <div className="p-8 text-center border border-slate-200 rounded-lg bg-slate-50 space-y-3">
                      <FileText className="w-10 h-10 text-red-600 mx-auto" aria-hidden="true" />
                      <div className="text-sm font-semibold text-slate-900">
                        {previewDoc.fileName}
                      </div>
                      <p className="text-xs text-slate-500">
                        PDF Document ({formatBytes(previewDoc.fileSizeBytes)}) stored safely in online vault.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDownloadDocument(previewDoc)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Download PDF
                      </button>
                    </div>
                  ) : (
                    <img
                      src={previewDoc.fileDataUrl}
                      alt={previewDoc.title}
                      className="w-full max-h-[520px] object-contain rounded border border-slate-200 bg-white"
                    />
                  )}

                  {previewDoc.notes && (
                    <p className="text-xs text-slate-600 border-t border-slate-200 pt-3">
                      Notes: {previewDoc.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadDocument(previewDoc)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Copy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
