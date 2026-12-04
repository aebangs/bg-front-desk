export function BgLogo({
  className = 'w-8 h-8',
  logoDataUrl,
  alt = 'Company logo',
}: {
  className?: string;
  logoDataUrl?: string;
  alt?: string;
}) {
  if (logoDataUrl) {
    return (
      <img
        src={logoDataUrl}
        alt={alt}
        className={`${className} rounded-lg object-contain bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-0.5`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#0F172A" />
      <rect x="2" y="2" width="32" height="32" rx="6" stroke="#1E40AF" strokeOpacity="0.45" strokeWidth="1" />
      <text
        x="18"
        y="23.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="16"
        fontWeight="700"
        letterSpacing="-0.8"
      >
        bg
      </text>
      <rect x="26" y="7" width="4" height="4" rx="1" fill="#3B82F6" />
    </svg>
  );
}
