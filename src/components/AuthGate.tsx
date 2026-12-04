import { BarChart3, Box, CheckCircle2, Clock, Mail, Moon, ScanLine, Shield, Sun } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ThemeMode } from '../lib/firestoreSync';
import { BgLogo } from './BgLogo';
import { DeveloperFooter } from './DeveloperFooter';
import { GoogleSignInButton } from './GoogleSignInButton';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  loading: boolean;
  errorMessage: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignIn: () => void;
}

export function AuthGate({
  loading,
  errorMessage,
  theme,
  onToggleTheme,
  onSignIn,
}: AuthGateProps) {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors duration-150">
      <header className="h-16 px-4 sm:px-10 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <BgLogo className="w-8 h-8 shrink-0" />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t('appName')}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <LanguageSwitcher />
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t('lightMode') : t('darkMode')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">{t('lightMode')}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">{t('darkMode')}</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="max-w-3xl w-full grid grid-cols-1 md:grid-cols-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="md:col-span-7 p-8 sm:p-10 space-y-6 border-b md:border-b-0 md:border-e border-slate-200 dark:border-slate-800">
            <div className="space-y-2">
              <div className="text-xs font-mono uppercase tracking-wider text-blue-700 dark:text-blue-400 font-semibold">
                {t('authKicker')}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('authTitle')}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {t('authSubtitle')}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Clock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('authFeat1')}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('authFeat2')}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <ScanLine className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('authFeat3')}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Box className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('authFeat4')}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t('authFeat5')}</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 p-8 sm:p-10 bg-slate-50/70 dark:bg-slate-950/50 flex flex-col justify-center space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {t('authGoogleBadge')}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('authWorkspaceDesc')}
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg"
              >
                {errorMessage}
              </div>
            )}

            <div className="pt-1">
              <GoogleSignInButton
                onClick={onSignIn}
                loading={loading}
                label={t('authContinueGoogle')}
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              {t('authEncryptedFooter')}
            </div>
          </div>
        </div>
      </main>

      <DeveloperFooter variant="window" />
    </div>
  );
}
