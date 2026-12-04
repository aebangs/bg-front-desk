import { MapPin, Phone } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface DeveloperFooterProps {
  variant?: 'window' | 'report';
}

export function DeveloperFooter({ variant = 'window' }: DeveloperFooterProps) {
  const { t } = useI18n();

  const devIconUrl = '/assets/aistudio/Royal_Blue_Orbital_B_Icon_85b164ac.png';

  if (variant === 'report') {
    return (
      <div
        data-immutable-developer-contact="true"
        className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500"
      >
        <div className="flex items-center gap-1.5 font-medium text-slate-600">
          <img src={devIconUrl} alt="bg Soft" className="w-4 h-4 rounded object-contain shrink-0" />
          <span>bg Soft · {t('developerSystemImprint')}</span>
        </div>
        <span className="font-mono text-slate-600" dir="ltr">
          {t('locationLabel')} · {t('phoneWhatsappLabel')}
        </span>
      </div>
    );
  }

  return (
    <footer
      data-immutable-developer-contact="true"
      className="px-4 sm:px-8 py-3 border-t border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 shrink-0 select-none"
    >
      <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5">
          <img src={devIconUrl} alt="bg Soft" className="w-5 h-5 rounded-md object-contain shrink-0 shadow-2xs" />
          <span className="font-display font-semibold text-slate-800 dark:text-slate-200">bg Soft</span>
        </div>
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
          ·
        </span>
        <span>bg Front Desk</span>
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-500 dark:text-slate-400">{t('developerContact')}</span>
      </div>

      <div
        dir="ltr"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-300"
      >
        <span className="inline-flex items-center gap-1">
          <MapPin className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
          <span>{t('locationLabel')}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{t('phoneWhatsappLabel')}</span>
        </span>
      </div>
    </footer>
  );
}

