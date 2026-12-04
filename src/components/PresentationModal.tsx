import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Presentation,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildExecutiveSlideModels,
  downloadExecutivePowerPoint,
  ExecutiveDeckInput,
} from '../lib/pptxGenerator';
import { BgLogo } from './BgLogo';
import { DeveloperFooter } from './DeveloperFooter';

interface PresentationModalProps {
  open: boolean;
  deckInput: ExecutiveDeckInput;
  onClose: () => void;
  onExportComplete?: (message: string) => void;
}

export function PresentationModal({
  open,
  deckInput,
  onClose,
  onExportComplete,
}: PresentationModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slides = useMemo(() => buildExecutiveSlideModels(deckInput), [deckInput]);

  if (!open) return null;

  const currentSlide = slides[activeIndex] ?? slides[0];
  const brandName = deckInput.companyProfile.companyName || 'bg Front Desk';

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      const fileName = await downloadExecutivePowerPoint(deckInput);
      onExportComplete?.(`Downloaded "${fileName}" for top management.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PowerPoint presentation.');
    } finally {
      setDownloading(false);
    }
  };

  const accentBarClass =
    currentSlide.accentTone === 'emerald'
      ? 'bg-emerald-600'
      : currentSlide.accentTone === 'amber'
        ? 'bg-amber-600'
        : currentSlide.accentTone === 'blue'
          ? 'bg-blue-700'
          : 'bg-slate-900 dark:bg-blue-600';

  const isCover = currentSlide.index === 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 dark:bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pptx-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <Presentation className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="pptx-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                Executive Management Presentation (.pptx)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                8-slide boardroom deck populated with live {brandName} KPIs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {downloading ? 'Generating .pptx...' : 'Download PowerPoint (.pptx)'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close presentation preview"
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Body: Slide Stage + Slide Index */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950 space-y-5">
          {/* Interactive 16:9 Slide Stage */}
          <div
            className={`relative rounded-xl border overflow-hidden shadow-md flex flex-col justify-between min-h-[380px] ${
              isCover
                ? 'bg-slate-900 border-slate-800 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className={`h-1.5 w-full ${accentBarClass}`} />

            <div className="p-7 sm:p-9 space-y-6 flex-1 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div
                    className={`text-[11px] font-semibold uppercase tracking-wider ${
                      isCover ? 'text-blue-400' : 'text-blue-700'
                    }`}
                  >
                    {currentSlide.kicker}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                    {currentSlide.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm max-w-3xl ${
                      isCover ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {currentSlide.subtitle}
                  </p>
                </div>

                <BgLogo
                  className="w-11 h-11 shrink-0"
                  logoDataUrl={deckInput.companyProfile.logoDataUrl}
                  alt={brandName}
                />
              </div>

              {/* 3 KPI / Highlight Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {currentSlide.highlights.map((hl) => (
                  <div
                    key={hl.label}
                    className={`p-4 rounded-lg border ${
                      isCover
                        ? 'bg-slate-800/80 border-slate-700'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-medium ${
                        isCover ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {hl.label}
                    </div>
                    <div
                      className={`font-display text-lg font-bold mt-1 tabular-nums ${
                        isCover ? 'text-white' : 'text-blue-700'
                      }`}
                    >
                      {hl.value}
                    </div>
                    <div
                      className={`text-[11px] mt-1 ${
                        isCover ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {hl.detail}
                    </div>
                  </div>
                ))}
              </div>

              {/* Takeaways */}
              <div
                className={`p-4 rounded-lg border space-y-2 ${
                  isCover
                    ? 'bg-slate-800/50 border-slate-700/80'
                    : 'bg-white border-slate-200'
                }`}
              >
                {currentSlide.bullets.map((b) => (
                  <div key={b} className="flex items-start gap-2.5 text-xs sm:text-sm leading-snug">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isCover ? 'text-blue-400' : 'text-blue-700'
                      }`}
                      aria-hidden="true"
                    />
                    <span className={isCover ? 'text-slate-200' : 'text-slate-700'}>{b}</span>
                  </div>
                ))}
              </div>

              <div
                className={`pt-3 border-t flex items-center justify-between gap-3 text-[11px] ${
                  isCover
                    ? 'border-slate-800 text-slate-400'
                    : 'border-slate-200 text-slate-500'
                }`}
              >
                <span>{brandName} · bg Soft (+237 683768563)</span>
                <span className="font-mono tabular-nums">
                  Slide {currentSlide.index} of {slides.length}
                </span>
              </div>
            </div>
          </div>

          {/* Slide Navigation Strip */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {slides.map((s, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={s.index}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 dark:bg-blue-700 text-white border-slate-900 dark:border-blue-700'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono tabular-nums me-1.5">{String(s.index).padStart(2, '0')}</span>
                    <span className="hidden md:inline">{s.kicker.replace(/^\d+\s*·\s*/, '')}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                aria-label="Previous slide"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={activeIndex === slides.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
                aria-label="Next slide"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <DeveloperFooter variant="window" />
      </div>
    </div>
  );
}
