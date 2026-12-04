import { CompanyProfile } from '../types/frontdesk';

export function buildCompanyCsvBanner(
  company: CompanyProfile,
  reportTitle: string
): Array<Array<string>> {
  return [
    ['Company Name', company.companyName || 'bg Front Desk'],
    ['Registration No.', company.registrationNumber || '—'],
    ['Address', company.address || '—'],
    ['Contact Phone', company.phone || '—', 'Email', company.email || '—', 'Website', company.website || '—'],
    ['Report', reportTitle, 'Generated At', new Date().toLocaleString()],
    [],
  ];
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | undefined | null>>,
  preambleRows: Array<Array<string | number | boolean | undefined | null>> = []
): void {
  const escapeCell = (value: string | number | boolean | undefined | null): string => {
    const str = value === undefined || value === null ? '' : String(value);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const lines = [
    ...preambleRows.map((row) => row.map(escapeCell).join(',')),
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const csvContent = lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
