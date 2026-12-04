import { CheckCircle2, FileUp, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, useState } from 'react';
import {
  DeliveryStatus,
  MailDirection,
  PackageType,
  ParsedMailDraft,
  ReferenceMode,
  StaffMember,
} from '../types/frontdesk';

interface ImportMailCsvModalProps {
  open: boolean;
  staff: StaffMember[];
  getAuthToken: () => Promise<string>;
  onClose: () => void;
  onConfirmImport: (drafts: ParsedMailDraft[]) => Promise<void>;
}

const SAMPLE_LEGACY_CSV = `Ref,Flow,Date,Subject,Sender,Recipient,Dept,Courier,Kind,Applicant,Role,Email,Status,Notes
CUSTOM-2025-881,Incoming,2025-11-18,Audited Financial Statements Binder,Grant Thornton LLP,Elena Rostova,Operations,FedEx,Envelope,,,,,Action Required,Requires manager counter-signature
,Outgoing,2025-11-19,Signed NDA & Vendor Onboarding Kit,Priya Nair,Kestrel Industrial Design,Legal,DHL,Parcel,,,,,Dispatched,Sent via DHL Express airwaybill 99102
HR-CV-409,Incoming,2025-11-20,Job Application Resume & Portfolio - Senior UX Designer,Lucas Meyer,Hannah Lindqvist,People,Local Courier,Application File,Lucas Meyer,Senior UX Designer,lucas.meyer@designmail.org,Received,Hand delivered portfolio dossier`;

export function ImportMailCsvModal({
  open,
  staff,
  getAuthToken,
  onClose,
  onConfirmImport,
}: ImportMailCsvModalProps) {
  const [csvText, setCsvText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ParsedMailDraft[]>([]);

  if (!open) return null;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      setCsvText(text.slice(0, 120_000));
    } catch {
      setError('Unable to read the selected CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!csvText.trim()) {
      setError('Upload a CSV file or paste legacy mail CSV rows first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setAiSummary(null);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/mail/parse-csv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          csvText,
          staffHints: staff.map((s) => ({ name: s.name, department: s.department })),
        }),
      });
      const data = (await res.json()) as {
        summary?: string;
        records?: ParsedMailDraft[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `AI parser returned status ${res.status}`);
      }
      const rows = Array.isArray(data.records) ? data.records : [];
      if (rows.length === 0) {
        throw new Error('No mail rows could be extracted from the CSV.');
      }
      setDrafts(rows);
      setAiSummary(data.summary || `Parsed ${rows.length} mail records.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run AI CSV import.');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateDraft = (index: number, patch: Partial<ParsedMailDraft>) => {
    setDrafts((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const removeDraft = (index: number) => {
    setDrafts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleImportAll = async () => {
    if (drafts.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      await onConfirmImport(drafts);
      setCsvText('');
      setDrafts([]);
      setAiSummary(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save imported mails.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h2 id="csv-import-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Import Old Mails from CSV (AI Agent)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Upload or paste legacy mail CSV records. The AI agent classifies incoming/outgoing mails, references, and job seeker applications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Choose CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_LEGACY_CSV);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors"
              >
                <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                Load Sample Legacy CSV
              </button>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeWithAi}
              disabled={analyzing || !csvText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {analyzing ? 'AI Agent Parsing...' : 'Populate with AI Agent'}
            </button>
          </div>

          <div>
            <label htmlFor="csv-raw-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              CSV Content
            </label>
            <textarea
              id="csv-raw-input"
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste CSV headers and rows here (e.g. Reference, Direction, Subject, Sender, Recipient, Type, Status)..."
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg"
            >
              {error}
            </div>
          )}

          {aiSummary && (
            <div className="p-3 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{aiSummary}</span>
            </div>
          )}

          {drafts.length > 0 && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
                Review AI-Extracted Mail Records ({drafts.length})
              </div>
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3">Direction</th>
                      <th className="py-2 px-3">Ref Code</th>
                      <th className="py-2 px-3">Subject</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3">Sender → Recipient</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {drafts.map((row, idx) => (
                      <tr key={`${row.referenceCode}-${idx}`}>
                        <td className="py-2 px-3">
                          <select
                            value={row.direction}
                            onChange={(e) =>
                              updateDraft(idx, { direction: e.target.value as MailDirection })
                            }
                            aria-label="Direction"
                            className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                          >
                            <option value="Incoming">Incoming</option>
                            <option value="Outgoing">Outgoing</option>
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={row.referenceCode}
                            onChange={(e) =>
                              updateDraft(idx, {
                                referenceCode: e.target.value,
                                referenceMode: 'Custom' as ReferenceMode,
                              })
                            }
                            aria-label="Reference code"
                            className="w-28 px-2 py-1 text-[11px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={row.subject}
                            onChange={(e) => updateDraft(idx, { subject: e.target.value })}
                            aria-label="Mail subject"
                            className="w-48 px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                          />
                          {row.isJobApplication && (
                            <div className="text-[10px] text-blue-700 dark:text-blue-400 mt-0.5">
                              Applicant: {row.applicantName || row.sender}
                              {row.positionApplied ? ` · ${row.positionApplied}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={row.packageType}
                            onChange={(e) => {
                              const pt = e.target.value as PackageType;
                              updateDraft(idx, {
                                packageType: pt,
                                isJobApplication: pt === 'Application File',
                              });
                            }}
                            aria-label="Mail type"
                            className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                          >
                            <option value="Mail">Mail</option>
                            <option value="Envelope">Envelope</option>
                            <option value="Parcel">Parcel</option>
                            <option value="Equipment">Equipment</option>
                            <option value="Perishable">Perishable</option>
                            <option value="Application File">Application File</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-300">
                          <div>{row.sender}</div>
                          <div className="text-slate-400">
                            → {row.recipientName} ({row.department})
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={row.status}
                            onChange={(e) => {
                              const st = e.target.value as DeliveryStatus;
                              updateDraft(idx, {
                                status: st,
                                requiresAction: st === 'Action Required',
                              });
                            }}
                            aria-label="Mail status"
                            className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                          >
                            <option value="Received">Received</option>
                            <option value="Action Required">Action Required</option>
                            <option value="Notified">Notified</option>
                            <option value="Scheduled">Scheduled</option>
                            <option value="Overdue">Overdue</option>
                            <option value="Collected">Collected</option>
                            <option value="Dispatched">Dispatched</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => removeDraft(idx)}
                            aria-label={`Remove row ${idx + 1}`}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || drafts.length === 0}
            onClick={handleImportAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 rounded-lg transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {importing
              ? 'Populating Database...'
              : `Import ${drafts.length} Record${drafts.length === 1 ? '' : 's'} to Mail DB`}
          </button>
        </div>
      </div>
    </div>
  );
}
