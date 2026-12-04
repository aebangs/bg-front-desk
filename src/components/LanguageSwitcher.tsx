import { Languages } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { LanguageCode } from '../i18n/translations';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { language, setLanguage, languages, t } = useI18n();

  return (
    <label
      className={
        compact
          ? 'w-full flex items-center gap-2 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus-within:ring-2 focus-within:ring-blue-600'
          : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 transition-colors focus-within:ring-2 focus-within:ring-blue-600 shrink-0'
      }
    >
      <Languages className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        aria-label={t('switchLanguageAria')}
        className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer w-full min-w-0"
      >
        {languages.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {lang.nativeName} ({lang.englishName})
          </option>
        ))}
      </select>
    </label>
  );
}
