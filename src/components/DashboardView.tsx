import { CalendarClock, Clock, Mail, Printer, TrendingUp, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../i18n/I18nContext';
import { TranslationKey } from '../i18n/translations';
import { ThemeMode } from '../lib/firestoreSync';
import { Delivery, ReportKind, Visitor } from '../types/frontdesk';

interface DashboardViewProps {
  visitors: Visitor[];
  deliveries: Delivery[];
  theme: ThemeMode;
  onOpenVisitors: () => void;
  onOpenDeliveries: () => void;
  onOpenReport: (kind: ReportKind) => void;
}

export type AnalyticsTimeframe = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annually';

const TIMEFRAME_TABS: Array<{
  id: AnalyticsTimeframe;
  labelKey: TranslationKey;
  subtitleKey: TranslationKey;
}> = [
  { id: 'daily', labelKey: 'tfDaily', subtitleKey: 'tfDailySub' },
  { id: 'weekly', labelKey: 'tfWeekly', subtitleKey: 'tfWeeklySub' },
  { id: 'monthly', labelKey: 'tfMonthly', subtitleKey: 'tfMonthlySub' },
  { id: 'quarterly', labelKey: 'tfQuarterly', subtitleKey: 'tfQuarterlySub' },
  { id: 'annually', labelKey: 'tfAnnually', subtitleKey: 'tfAnnuallySub' },
];

const HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const BASELINE_VISITOR_MATRIX: Record<(typeof WEEKDAYS)[number], number[]> = {
  Mon: [2, 6, 11, 14, 10, 5, 8, 12, 11, 7, 3, 1],
  Tue: [2, 7, 13, 17, 14, 7, 10, 15, 13, 8, 4, 1],
  Wed: [3, 8, 15, 18, 13, 6, 11, 16, 12, 9, 4, 2],
  Thu: [2, 7, 14, 16, 12, 6, 9, 14, 11, 7, 3, 1],
  Fri: [1, 5, 9, 12, 9, 5, 7, 9, 6, 4, 2, 1],
  Sat: [0, 1, 2, 3, 3, 2, 2, 2, 1, 1, 0, 0],
  Sun: [0, 0, 1, 2, 2, 1, 1, 1, 1, 0, 0, 0],
};

const BASELINE_MAIL_MATRIX: Record<(typeof WEEKDAYS)[number], number[]> = {
  Mon: [4, 9, 14, 12, 8, 6, 10, 11, 8, 5, 2, 1],
  Tue: [3, 8, 15, 14, 11, 7, 9, 13, 10, 6, 3, 1],
  Wed: [5, 10, 16, 15, 12, 8, 12, 14, 11, 7, 3, 2],
  Thu: [4, 9, 13, 13, 10, 7, 9, 12, 9, 6, 3, 1],
  Fri: [3, 7, 11, 10, 8, 5, 8, 9, 7, 4, 2, 1],
  Sat: [1, 2, 3, 2, 1, 1, 1, 1, 0, 0, 0, 0],
  Sun: [0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
};

function parseHourIndex(timeStr?: string): number {
  if (!timeStr) return 2;
  const match = timeStr.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 2;
  const hour = Number(match[1]);
  if (hour <= 7) return 0;
  if (hour >= 18) return HOURS.length - 1;
  return hour - 7;
}

export function DashboardView({
  visitors,
  deliveries,
  theme,
  onOpenVisitors,
  onOpenDeliveries,
  onOpenReport,
}: DashboardViewProps) {
  const { t } = useI18n();
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('weekly');
  const [selectedDay, setSelectedDay] = useState<'All Week' | (typeof WEEKDAYS)[number]>('All Week');

  const todayJsDay = new Date().getDay();
  const todayWeekday = WEEKDAYS[(todayJsDay + 6) % 7];
  const currentMonthIdx = new Date().getMonth();

  const analytics = useMemo(() => {
    const liveHourlyVisitors = new Array<number>(HOURS.length).fill(0);
    const liveHourlyMail = new Array<number>(HOURS.length).fill(0);

    for (const v of visitors) {
      liveHourlyVisitors[parseHourIndex(v.checkInTime || v.expectedTime)] += 1;
    }
    for (const d of deliveries) {
      liveHourlyMail[parseHourIndex(d.arrivedAt)] += 1;
    }

    // Daily (Last 7 Days / Hourly)
    const dailySeries = HOURS.map((hour, idx) => {
      const vBase =
        selectedDay === 'All Week'
          ? Math.round(
              (BASELINE_VISITOR_MATRIX.Mon[idx] +
                BASELINE_VISITOR_MATRIX.Tue[idx] +
                BASELINE_VISITOR_MATRIX.Wed[idx] +
                BASELINE_VISITOR_MATRIX.Thu[idx] +
                BASELINE_VISITOR_MATRIX.Fri[idx]) /
                5
            )
          : BASELINE_VISITOR_MATRIX[selectedDay][idx];

      const mBase =
        selectedDay === 'All Week'
          ? Math.round(
              (BASELINE_MAIL_MATRIX.Mon[idx] +
                BASELINE_MAIL_MATRIX.Tue[idx] +
                BASELINE_MAIL_MATRIX.Wed[idx] +
                BASELINE_MAIL_MATRIX.Thu[idx] +
                BASELINE_MAIL_MATRIX.Fri[idx]) /
                5
            )
          : BASELINE_MAIL_MATRIX[selectedDay][idx];

      return {
        label: hour,
        visitors: vBase + (selectedDay === 'All Week' || selectedDay === todayWeekday ? liveHourlyVisitors[idx] : 0),
        mail: mBase + (selectedDay === 'All Week' || selectedDay === todayWeekday ? liveHourlyMail[idx] : 0),
      };
    });

    // Weekly (Last 7 Days - Mon to Sun)
    const weeklySeries = WEEKDAYS.map((day) => {
      const vSum = BASELINE_VISITOR_MATRIX[day].reduce((a, b) => a + b, 0) + (day === todayWeekday ? visitors.length : 0);
      const mSum = BASELINE_MAIL_MATRIX[day].reduce((a, b) => a + b, 0) + (day === todayWeekday ? deliveries.length : 0);
      return {
        label: day,
        visitors: vSum,
        mail: mSum,
      };
    });

    // Monthly (Week 1 to Week 4)
    const monthlySeries = [
      { label: 'Week 1', visitors: 420, mail: 580 },
      { label: 'Week 2', visitors: 465, mail: 610 },
      { label: 'Week 3', visitors: 510, mail: 645 },
      { label: 'Week 4', visitors: visitors.length + 440, mail: deliveries.length + 590 },
    ];

    // Quarterly (Q1 to Q4)
    const quarterlySeries = [
      { label: 'Q1 (Jan-Mar)', visitors: 5420, mail: 7120 },
      { label: 'Q2 (Apr-Jun)', visitors: 6180, mail: 7940 },
      { label: 'Q3 (Jul-Sep)', visitors: 5890, mail: 7650 },
      { label: 'Q4 (Oct-Dec)', visitors: 6490 + visitors.length, mail: 8310 + deliveries.length },
    ];

    // Annually (Jan to Dec)
    const annualFactors = [0.88, 0.92, 1.01, 1.04, 1.08, 1.12, 0.96, 0.94, 1.06, 1.15, 1.11, 0.91];
    const annualSeries = MONTHS.map((m, idx) => {
      const f = annualFactors[idx];
      const vCount = Math.round(1800 * f) + (idx === currentMonthIdx ? visitors.length : 0);
      const mCount = Math.round(2400 * f) + (idx === currentMonthIdx ? deliveries.length : 0);
      return {
        label: m,
        visitors: vCount,
        mail: mCount,
      };
    });

    let primarySeries: Array<{ label: string; visitors: number; mail: number }> = weeklySeries;
    if (timeframe === 'daily') primarySeries = dailySeries;
    else if (timeframe === 'monthly') primarySeries = monthlySeries;
    else if (timeframe === 'quarterly') primarySeries = quarterlySeries;
    else if (timeframe === 'annually') primarySeries = annualSeries;

    const totalVisitors = primarySeries.reduce((acc, cur) => acc + cur.visitors, 0);
    const totalMail = primarySeries.reduce((acc, cur) => acc + cur.mail, 0);

    const peakPeriod = primarySeries.reduce(
      (best, cur) => (cur.visitors + cur.mail > best.visitors + best.mail ? cur : best),
      primarySeries[0]
    );

    return {
      primarySeries,
      totalVisitors,
      totalMail,
      peakPeriod,
    };
  }, [visitors, deliveries, timeframe, selectedDay, todayWeekday, currentMonthIdx]);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '8px',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
  };

  const activeTabMeta = TIMEFRAME_TABS.find((t) => t.id === timeframe) ?? TIMEFRAME_TABS[1];

  return (
    <div className="space-y-6">
      {/* Header & Timeframe Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('analyticsTitle')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t(activeTabMeta.subtitleKey)} — Visitor and Mail Traffic Analytics
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            role="tablist"
            aria-label="Analytics timeframe"
            className="inline-flex p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            {TIMEFRAME_TABS.map((tab) => {
              const active = timeframe === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTimeframe(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOpenReport('operations')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('printAnalyticsReport')}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <section
        aria-label="Summary KPI Metrics"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800"
      >
        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Visitor Volume</span>
            <Users className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {analytics.totalVisitors.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            For selected {timeframe} range
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Mail &amp; Parcels</span>
            <Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {analytics.totalMail.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Incoming &amp; outgoing correspondence
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Peak Traffic Period</span>
            <TrendingUp className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {analytics.peakPeriod?.label ?? '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Highest combined volume ({analytics.peakPeriod ? analytics.peakPeriod.visitors + analytics.peakPeriod.mail : 0})
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Live Records Synced</span>
            <CalendarClock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {visitors.length + deliveries.length} items
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Active Firestore synchronization
          </div>
        </div>
      </section>

      {/* Main Recharts Area & Bar Visualization */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Dual Area Chart: Visitor & Mail Traffic Trends */}
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Visitor &amp; Mail Traffic Trend ({timeframe.toUpperCase()})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comparative volumetric trends for front-desk visitor arrivals and mail intake.
              </p>
            </div>

            {timeframe === 'daily' && (
              <select
                value={selectedDay}
                onChange={(e) =>
                  setSelectedDay(e.target.value as 'All Week' | (typeof WEEKDAYS)[number])
                }
                aria-label="Filter daily influx by weekday"
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="All Week">Weekday Average (Mon–Fri)</option>
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d === todayWeekday ? `${d} (Today)` : d}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.primarySeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="visitorGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="mailGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area
                  type="monotone"
                  dataKey="visitors"
                  name="Visitor Influx"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="url(#visitorGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="mail"
                  name="Mail & Parcels"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#mailGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Comparative Bar Chart */}
        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Volume Comparison ({timeframe.toUpperCase()})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Side-by-side breakdown of visitor vs mail volume.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenVisitors}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                {t('fullVisitorLog')} →
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={onOpenDeliveries}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Mail Log →
              </button>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.primarySeries} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="visitors" name="Visitors" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mail" name="Mail & Parcels" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
