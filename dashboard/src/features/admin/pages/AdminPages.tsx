import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, Database, Download, Edit2, Key, Lock, Play, Plus, Shield, Trash2, Unlock, UserPlus, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { downloadReportWhenReady } from '../../operations/api/operations.hooks';
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from '../../../lib/toast';
import { errorMessage } from '../../../lib/api/errors';
import { formatClassLabel } from '../../../lib/classLabel';
import { buildCreateTermPayload } from '../utils/termPayload';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import {
  Activity, BarChart3, Bell, Building2,
  GraduationCap, RefreshCw, ShieldAlert, TrendingDown, TrendingUp,
  UserCheck, Users,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart as RBarChart, CartesianGrid, Cell,
  ComposedChart, Legend, Line, LineChart, Pie, PieChart as RPieChart,
  PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useAdminDashboardAnalytics } from '../api/admin.hooks';
import {
  adminAuditEvents, adminClasses, adminStudents, adminSubjects,
  adminUsers, assessmentTypes, classPathways, gradingScales, notificationLogs,
  notificationTemplates, reportJobs,
  subjectCombinations,
} from '../api/adminApi';
import {
  useAdminAuditEvents,
  useAdminClasses,
  useAdminStudent,
  useAdminReportJobs,
  useAdminStudentsPage,
  useClassStudents,
  useAdminSubjects,
  useAdminUsers,
  useAdminUser,
  useAdminUsersPage,
  useAcademicYears,
  useTerms,
  useAssessmentTypes,
  useClassPathways,
  useGradingScales,
  useNotificationLogs,
  useNotificationTemplates,
  useServiceHealth,
  useSystemSettings,
  useUpdateSystemSettingsMutation,
  useReportCardPolicy,
  useReportCardRecalculationPreview,
  useUpdateReportCardPolicyMutation,
  useRecalculateReportCardsMutation,
  useSubjectCombinations,
  useDeactivateUserMutation,
  useActivateUserMutation,
  useResetUserPwMutation,
  useRevealTemporaryPasswordMutation,
  useChangeUserRoleMutation,
  useUserMemberships,
  useUserUsage,
  useAddMembershipMutation,
  useRemoveMembershipMutation,
  useMoveUserSchoolMutation,
  useDeleteUserMutation,
  useCreateUserMutation,
  useCreateStudentMutation,
  useCreateClassMutation,
  useCreateClassPathwayMutation,
  useCreateGradingScaleMutation,
  useUpdateGradingScaleMutation,
  useActivateGradingScaleMutation,
  useSaveAssessmentTypesMutation,
  useBulkPromoteMutation,
  useCreateCombinationMutation,
  useDeleteCombinationMutation,
  useSeedPredefinedCombinationsMutation,
  useCreateSubjectMutation,
  useUpdateUserMutation,
  useRunEngineAdminMutation,
  useSendManualNotificationMutation,
  useCreateAcademicYearMutation,
  useCreateTermMutation,
  useDeleteAcademicYearMutation,
  useDeleteTermMutation,
  useDeleteClassMutation,
  useDeleteSubjectMutation,
  useDeleteGradingScaleMutation,
  useUpdateSubjectMutation,
  useUpdateClassMutation,
  useUpdateNotificationTemplateMutation,
  useStudentGuardians,
  useStudentAttendance,
  useStudentPerformance,
  useStudentFinance,
  useStudentDiscipline,
  useUpdateStudentMutation,
  useAddGuardianMutation,
  useStudentPortalInviteMutation,
  useStudentPortalPasswordResetMutation,
  useClearCacheMutation,
  useCancelAnnouncementMutation,
  useCreateAnnouncementAdminMutation,
  useDeleteFeeCategoryMutation,
  useCreateFeeCategoryMutation,
  useUpdateFeeCategoryMutation,
  useAssignSubjectToClassMutation,
  useUnassignSubjectFromClassMutation,
  useClassSubjects,
  useUpdateClassSubjectMutation,
  useTeachingStaff,
  useDepartments,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentHods,
  useDepartmentByUser,
  useAssignHodMutation,
  useRemoveHodMutation,
} from '../api/admin.hooks';
import { useAuthStore } from '../../../lib/auth/authStore';
import { ResidenceCard } from '../../residence/components/ResidenceCard';
import { ResidenceChoice } from '../../residence/components/ResidenceChoice';
import type { ResidenceType } from '../../residence/api/residence.hooks';
import { useSchoolStore } from '../../../lib/school/schoolStore';
import { useFeeCategories } from '../../finance/api/finance.hooks';
import { useAnnouncements } from '../../common/common.hooks';
import {
  AdminDataTable, AdminFormSection, AdminMetricStrip, AdminQuickCard,
  AdminShell, AssessmentTypeEditor, CsvImportZone,
  DangerActionDialog, FeatureToggle, Field, GradingBoundaryEditor,
  NotificationTemplateEditor,
  SelectField, Td,
} from '../components/AdminConsole';
import { assessmentWeightsTotal, roleRisk } from '../utils/adminValidation';
import { DEPARTMENT_REQUIRED_ROLES, GROUP_ROLE_OPTIONS, canGrantGroupRoles, departmentOptionsForRole } from '../utils/userForm';
import { useSchools } from '../../manager/api/manager.hooks';
import { DataError } from '../../../components/feedback/DataError';
import { EmptyState } from '../../../components/feedback/EmptyState';
import { useTableControls, TableToolbar, SortHeader, DataPagination } from '../../../components/common/table';
import { SkeletonTable } from '../../../components/common/SkeletonTable';
import { ConfirmDialog } from '../../../components/feedback/ConfirmDialog';
import { BulkUserEditDialog } from '../components/BulkUserEditDialog';
import { ReportWorkflow } from '../../../components/reports/ReportWorkflowDialog';
import { StudentLifecyclePanel } from '../components/StudentLifecyclePanel';

// ─── Admin Dashboard helpers ────────────────────────────────────────────────
const KILI = {
  indigo: '#4338CA', navy: '#1E1B4B', slate: '#64748B',
  emerald: '#10B981', amber: '#F59E0B', rose: '#F43F5E',
  sky: '#0EA5E9', violet: '#8B5CF6', teal: '#14B8A6', fuchsia: '#D946EF',
};
const STAGE_COLORS: Record<string, string> = {
  NURSERY: KILI.teal, PRIMARY: KILI.emerald, O_LEVEL: KILI.indigo, A_LEVEL: KILI.amber,
};
const STATUS_COLORS: Record<string, string> = {
  ACTIVE: KILI.emerald, INACTIVE: KILI.slate, LOCKED: KILI.amber,
  TRANSFERRED: KILI.sky, GRADUATED: KILI.violet,
  UNCLASSIFIED: KILI.fuchsia, BOARDING: KILI.indigo, DAY_SCHOLAR: KILI.teal,
};
const toneFor = (v: number, good = 80, warn = 60) =>
  v >= good ? KILI.emerald : v >= warn ? KILI.amber : KILI.rose;

const titleCase = (s: string) =>
  s.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const monthLabel = (iso: string) => {
  const [y, m] = iso.split('-');
  if (!y || !m) return iso;
  return new Date(Number(y), Number(m) - 1, 1)
    .toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
};
const pct = (n: number) => `${Math.round(n * 10) / 10}%`;
const num = (n: number) => n.toLocaleString();

function DashCard({ title, subtitle, action, children, className = '' }: {
  title: string; subtitle?: string; action?: React.ReactNode;
  children: React.ReactNode; className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-black text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs font-semibold text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function ChartFrame({ height = 260, empty, children }: {
  height?: number; empty?: boolean; children?: React.ReactNode;
}) {
  if (empty) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs font-semibold text-slate-400"
        style={{ height }}>
        No data recorded for this period yet.
      </div>
    );
  }
  return <div style={{ width: '100%', height }}>{children}</div>;
}

const KiliTooltip = ({ active, payload, label, suffix = '' }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
      {label !== undefined && (
        <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
          {typeof label === 'string' ? titleCase(label) : label}
        </p>
      )}
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.fill }} />
          {titleCase(String(p.name ?? ''))}:
          <span className="font-mono font-black text-slate-900">
            {typeof p.value === 'number' ? num(p.value) : String(p.value)}{suffix}
          </span>
        </p>
      ))}
    </div>
  );
};

function KpiCard({ label, value, detail, tone = KILI.indigo, icon, trend, spark }: {
  label: string; value: string; detail?: string; tone?: string;
  icon?: React.ReactNode; trend?: { value: string; up: boolean };
  spark?: number[];
}) {
  const sparkData = (spark ?? []).map((v, i) => ({ i, v }));
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-15 blur-2xl transition group-hover:opacity-25"
        style={{ background: tone }} />
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          {icon && (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm" style={{ background: tone }}>
              {icon}
            </span>
          )}
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{label}</p>
        </div>
        {trend && (
          <span className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-black ${
            trend.up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {trend.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {trend.value}
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-black text-slate-900">{value}</p>
      {detail && <p className="mt-0.5 text-xs font-semibold text-slate-500">{detail}</p>}
      {sparkData.length > 1 && (
        <div className="mt-3 h-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`spark-${label.replace(/\s/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tone} stopOpacity={0.55} />
                  <stop offset="100%" stopColor={tone} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={tone} strokeWidth={2}
                fill={`url(#spark-${label.replace(/\s/g, '-')})`} isAnimationActive />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function Donut3D({ data, height = 240 }: { data: Array<{ name: string; value: number; color?: string }>; height?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <ChartFrame height={height} empty />;
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RPieChart>
          <defs>
            <filter id="donut-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.18" />
            </filter>
          </defs>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%"
            paddingAngle={2} stroke="#fff" strokeWidth={2} filter="url(#donut-shadow)" isAnimationActive>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color ?? Object.values(KILI)[i % Object.keys(KILI).length]} />
            ))}
          </Pie>
          <Tooltip content={<KiliTooltip />} />
        </RPieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <p className="font-display text-2xl font-black text-slate-900">{num(total)}</p>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total</p>
      </div>
    </div>
  );
}

function Legend2({ items }: { items: Array<{ name: string; color: string; value?: string }> }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <span key={it.name} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: it.color }} />
          {titleCase(it.name)}{it.value ? ` · ${it.value}` : ''}
        </span>
      ))}
    </div>
  );
}

// â"€â"€â"€ Home â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function AdminHomePage() {
  // ── Filters ──────────────────────────────────────────────────────────────
  const { data: years = [] } = useAcademicYears();
  const { data: terms = [] } = useTerms();
  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');

  const activeSchool = useSchoolStore((s) => s.activeSchool);
  const { data, isLoading, isError, isFetching, refetch } =
    useAdminDashboardAnalytics({ academicYearId: academicYearId || undefined, termId: termId || undefined });

  const scope = data?.scope;
  const partial = data?.meta.partial ?? false;
  const warnings = data?.meta.warnings ?? [];

  // Term list filtered to selected year
  const termOptions = useMemo(() => {
    const list = (terms as any[]).filter((t) =>
      !academicYearId || String(t.academicYearId) === String(academicYearId));
    return list.map((t) => ({ value: String(t.id), label: String(t.name ?? t.term ?? t.id) }));
  }, [terms, academicYearId]);

  // ── Chart-ready derived data (memoized; never fabricates points) ─────────
  const roleData = useMemo(() => {
    if (!data?.users?.byRole) return [];
    return Object.entries(data.users.byRole)
      .map(([role, count]) => ({ name: titleCase(role), value: Number(count) }))
      .sort((a, b) => b.value - a.value);
  }, [data?.users?.byRole]);

  const createdByMonth = useMemo(
    () => (data?.users?.createdByMonth ?? []).map((p) => ({ month: monthLabel(p.month), users: p.users })),
    [data?.users?.createdByMonth],
  );

  const statusData = useMemo(() => {
    if (!data?.students?.students?.byStatus) return [];
    return Object.entries(data.students.students.byStatus)
      .map(([name, v]) => ({ name: titleCase(name), value: Number(v), color: STATUS_COLORS[name.toUpperCase()] }));
  }, [data?.students?.students?.byStatus]);

  const genderData = useMemo(() => {
    if (!data?.students?.students?.byGender) return [];
    return Object.entries(data.students.students.byGender)
      .map(([name, v]) => ({ name: titleCase(name), value: Number(v) }));
  }, [data?.students?.students?.byGender]);

  const residenceData = useMemo(() => {
    if (!data?.students?.students?.byResidenceType) return [];
    // Keep UNCLASSIFIED visible, never merged
    return Object.entries(data.students.students.byResidenceType)
      .map(([name, v]) => ({
        name: titleCase(name),
        value: Number(v),
        color: STATUS_COLORS[name.toUpperCase()] ?? KILI.slate,
      }))
      .sort((a, b) => b.value - a.value);
  }, [data?.students?.students?.byResidenceType]);

  const classCapacity = useMemo(() => {
    const rows = data?.students?.enrolment?.byClass ?? [];
    return rows
      .slice()
      .sort((a, b) => b.enrolled - a.enrolled)
      .slice(0, 10)
      .map((c) => ({
        name: `${c.className}${c.stream ? ` ${c.stream}` : ''}`,
        enrolled: c.enrolled,
        capacity: c.capacity,
        utilization: c.utilizationPercent,
        over: c.utilizationPercent >= 100,
      }));
  }, [data?.students?.enrolment?.byClass]);

  const stageData = useMemo(() => {
    const rows = data?.students?.enrolment?.byStage ?? {};
    return Object.entries(rows).map(([name, v]) => ({
      name: titleCase(name), value: Number(v), color: STAGE_COLORS[name.toUpperCase()] ?? KILI.slate,
    }));
  }, [data?.students?.enrolment?.byStage]);

  const admissionsTrend = useMemo(
    () => (data?.students?.enrolment?.monthlyAdmissions ?? []).map((p) => ({ month: monthLabel(p.month), admissions: p.admissions })),
    [data?.students?.enrolment?.monthlyAdmissions],
  );

  const attendanceByMonth = useMemo(
    () => (data?.attendance?.byMonth ?? []).map((p) => ({ month: monthLabel(p.month), rate: p.rate })),
    [data?.attendance?.byMonth],
  );

  const attendanceByClass = useMemo(() => {
    const rows = data?.attendance?.byClass ?? [];
    return rows
      .slice()
      .sort((a, b) => a.attendanceRate - b.attendanceRate)
      .slice(0, 8)
      .map((c) => ({
        name: `${c.className}${c.stream ? ` ${c.stream}` : ''}`,
        rate: c.attendanceRate,
        below80: c.studentsBelow80,
        color: toneFor(c.attendanceRate),
      }));
  }, [data?.attendance?.byClass]);

  const attendanceByDay = useMemo(
    () => (data?.attendance?.byDay ?? []).map((p) => ({ day: titleCase(p.dayOfWeek), rate: p.rate })),
    [data?.attendance?.byDay],
  );

  const gradeData = useMemo(() => {
    const rows = data?.academics?.gradeDistribution ?? {};
    return Object.entries(rows)
      .map(([name, v]) => ({ grade: name, count: Number(v) }))
      .sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }));
  }, [data?.academics?.gradeDistribution]);

  const subjectRank = useMemo(
    () => (data?.academics?.subjectRankings ?? []).slice(0, 8).map((s) => ({
      name: s.subjectName, average: s.average, passRate: s.passRate,
    })),
    [data?.academics?.subjectRankings],
  );

  const classRank = useMemo(
    () => (data?.academics?.classRankings ?? []).slice(0, 8).map((c) => ({
      name: c.className, average: c.average, passRate: c.passRate,
    })),
    [data?.academics?.classRankings],
  );

  const termComparison = useMemo(
    () => (data?.academics?.termOverTermComparison ?? []).map((t) => ({
      term: t.termName, average: t.schoolAverage, passRate: t.passRate,
    })),
    [data?.academics?.termOverTermComparison],
  );

  const channelData = useMemo(() => {
    const rows = data?.notifications?.byChannel ?? {};
    return Object.entries(rows).map(([name, v]) => ({ name: titleCase(name), value: Number(v) }));
  }, [data?.notifications?.byChannel]);

  const notifStatus = useMemo(() => {
    const rows = data?.notifications?.byStatus ?? {};
    return Object.entries(rows).map(([name, v]) => ({ name: titleCase(name), value: Number(v) }));
  }, [data?.notifications?.byStatus]);

  const healthEntries = useMemo(() => {
    if (!data?.systemHealth) return [];
    return Object.entries(data.systemHealth).map(([k, v]) => ({ name: k, value: v }));
  }, [data?.systemHealth]);

  // ── KPI values ──────────────────────────────────────────────────────────
  const usersSpark = createdByMonth.map((p) => p.users);
  const attendanceSpark = attendanceByMonth.map((p) => p.rate);

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <AdminShell title="System Control Center" eyebrow="Admin operations console">
      {/* Context bar: school + filters + refresh */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: KILI.indigo }}>
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Scope</p>
            <p className="text-sm font-black text-slate-900">
              {scope?.type === 'GROUP' ? 'Group-wide (all schools)' : (activeSchool?.name ?? 'School')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={academicYearId}
            onChange={(e) => { setAcademicYearId(e.target.value); setTermId(''); }}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none focus:border-[#4338CA]"
          >
            <option value="">All years</option>
            {(years as any[]).map((y) => (
              <option key={y.id} value={String(y.id)}>{String(y.name ?? y.year ?? y.id)}</option>
            ))}
          </select>
          <select
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none focus:border-[#4338CA]"
          >
            <option value="">All terms</option>
            {termOptions.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#4338CA] px-3 text-xs font-black text-white hover:bg-[#3730a3]"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {/* Partial-data warning */}
      {partial && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p>Some data is temporarily unavailable. Showing what we have.</p>
            {warnings.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs font-semibold text-amber-800">
                {warnings.slice(0, 3).map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Loading / error */}
      {isLoading && <SkeletonTable cols={4} />}
      {isError && !data && (
        <DataError onRetry={refetch} />
      )}

      {data && (
        <>
          {/* ── KPI STRIP ─────────────────────────────────────────────── */}
          <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <KpiCard
              label="Users"
              value={num(data.users.total)}
              detail={`${data.users.active} active · ${data.users.locked} locked`}
              tone={KILI.indigo}
              icon={<Users className="h-4 w-4" />}
              spark={usersSpark}
            />
            <KpiCard
              label="Students"
              value={num(data.students.students.total)}
              detail={`${Object.keys(data.students.students.byStatus).length} lifecycle states`}
              tone={KILI.emerald}
              icon={<GraduationCap className="h-4 w-4" />}
            />
            <KpiCard
              label="Attendance"
              value={pct(data.attendance.schoolAttendanceRate)}
              detail="School-wide average"
              tone={toneFor(data.attendance.schoolAttendanceRate)}
              icon={<UserCheck className="h-4 w-4" />}
              spark={attendanceSpark}
            />
            <KpiCard
              label="Academic Avg"
              value={pct(data.academics.schoolAverage)}
              detail={`Pass rate ${pct(data.academics.passRate)}`}
              tone={KILI.violet}
              icon={<BarChart3 className="h-4 w-4" />}
            />
            <KpiCard
              label="At Risk"
              value={num(data.academics.atRiskStudents)}
              detail="Students below threshold"
              tone={KILI.rose}
              icon={<ShieldAlert className="h-4 w-4" />}
            />
            <KpiCard
              label="Notif Failed (24h)"
              value={num(data.notifications.last24Hours.failed)}
              detail={`Delivery ${pct(data.notifications.deliveryRate)}`}
              tone={data.notifications.last24Hours.failed > 0 ? KILI.rose : KILI.emerald}
              icon={<Bell className="h-4 w-4" />}
              trend={{ value: `${data.notifications.last24Hours.sent} sent`, up: data.notifications.last24Hours.failed === 0 }}
            />
          </section>

          {/* ── TOP ANALYTICS ROW ─────────────────────────────────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-3">
            <DashCard
              title="Staff by role"
              subtitle="Distribution across the current user directory"
              className="xl:col-span-2"
            >
              <ChartFrame height={300} empty={roleData.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={roleData} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <defs>
                      <linearGradient id="role-bar" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={KILI.indigo} stopOpacity={0.9} />
                        <stop offset="100%" stopColor={KILI.violet} stopOpacity={0.9} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis type="category" dataKey="name" width={130}
                      tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Bar dataKey="value" fill="url(#role-bar)" radius={[0, 8, 8, 0]} />
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Account creation" subtitle="Rolling 12 months">
              <ChartFrame height={300} empty={createdByMonth.length === 0}>
                <ResponsiveContainer>
                  <AreaChart data={createdByMonth}>
                    <defs>
                      <linearGradient id="area-users" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={KILI.indigo} stopOpacity={0.55} />
                        <stop offset="100%" stopColor={KILI.indigo} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Area type="monotone" dataKey="users" stroke={KILI.indigo} strokeWidth={2.5}
                      fill="url(#area-users)" isAnimationActive />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── STUDENT INSIGHT ROW (donut + grouped + residence) ─────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-3">
            <DashCard title="Student lifecycle" subtitle="Status distribution">
              <Donut3D data={statusData} />
              <Legend2 items={statusData.map((d) => ({ name: d.name, color: d.color ?? KILI.indigo, value: num(d.value) }))} />
            </DashCard>

            <DashCard title="Gender" subtitle="Active enrolment">
              <ChartFrame height={240} empty={genderData.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={genderData}>
                    <defs>
                      <linearGradient id="gender-bar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={KILI.sky} />
                        <stop offset="100%" stopColor={KILI.indigo} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Bar dataKey="value" fill="url(#gender-bar)" radius={[8, 8, 0, 0]} maxBarSize={56} />
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Residence type" subtitle="Boarding vs. day (UNCLASSIFIED retained)">
              <ChartFrame height={240} empty={residenceData.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={residenceData} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis type="category" dataKey="name" width={110}
                      tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                      {residenceData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Bar>
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── CLASS CAPACITY MIXED + ADMISSIONS AREA ───────────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-2">
            <DashCard
              title="Class capacity & utilization"
              subtitle="Columns = enrolled · Line = capacity · Red = over capacity"
            >
              <ChartFrame height={320} empty={classCapacity.length === 0}>
                <ResponsiveContainer>
                  <ComposedChart data={classCapacity}>
                    <defs>
                      <linearGradient id="enrolled-bar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={KILI.indigo} />
                        <stop offset="100%" stopColor={KILI.violet} stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={60}
                      tick={{ fontSize: 10, fill: '#475569', fontWeight: 800 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis yAxisId="right" orientation="right"
                      tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                    <Bar yAxisId="left" dataKey="enrolled" name="Enrolled" fill="url(#enrolled-bar)"
                      radius={[8, 8, 0, 0]} maxBarSize={38}>
                      {classCapacity.map((c, i) => (
                        <Cell key={i} fill={c.over ? KILI.rose : 'url(#enrolled-bar)'} />
                      ))}
                    </Bar>
                    <Line yAxisId="right" type="monotone" dataKey="capacity" name="Capacity"
                      stroke={KILI.amber} strokeWidth={2.5} dot={{ r: 3, fill: KILI.amber }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Monthly admissions" subtitle="Trend by admission date">
              <ChartFrame height={320} empty={admissionsTrend.length === 0}>
                <ResponsiveContainer>
                  <AreaChart data={admissionsTrend}>
                    <defs>
                      <linearGradient id="area-adm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={KILI.emerald} stopOpacity={0.55} />
                        <stop offset="100%" stopColor={KILI.emerald} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Area type="monotone" dataKey="admissions" stroke={KILI.emerald} strokeWidth={2.5}
                      fill="url(#area-adm)" isAnimationActive />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── STAGE STACKED + ATTENDANCE (line + bars) ──────────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-2">
            <DashCard title="Enrolment by stage" subtitle="Nursery · Primary · O-Level · A-Level">
              <ChartFrame height={300} empty={stageData.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={[stageData.reduce((acc, d) => ({ ...acc, [d.name]: d.value }), {} as Record<string, number>)]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey={() => ''} hide />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                    {stageData.map((d) => (
                      <Bar key={d.name} dataKey={d.name} stackId="a" fill={d.color} radius={[6, 6, 0, 0]} maxBarSize={80} />
                    ))}
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Attendance long-term trend" subtitle="Monthly school-wide rate">
              <ChartFrame height={300} empty={attendanceByMonth.length === 0}>
                <ResponsiveContainer>
                  <LineChart data={attendanceByMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip suffix="%" />} />
                    <Line type="monotone" dataKey="rate" stroke={KILI.teal} strokeWidth={3}
                      dot={{ r: 4, fill: KILI.teal }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── ATTENDANCE BY CLASS (risk callout) + BY DAY ───────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-3">
            <DashCard title="Attendance by class" subtitle="Lowest performers first" className="xl:col-span-2">
              <ChartFrame height={320} empty={attendanceByClass.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={attendanceByClass} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} unit="%"
                      tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <YAxis type="category" dataKey="name" width={130}
                      tick={{ fontSize: 10, fill: '#475569', fontWeight: 800 }} />
                    <Tooltip content={<KiliTooltip suffix="%" />} />
                    <Bar dataKey="rate" radius={[0, 8, 8, 0]} maxBarSize={26}>
                      {attendanceByClass.map((c, i) => <Cell key={i} fill={c.color} />)}
                    </Bar>
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
              {attendanceByClass.some((c) => c.below80 > 0) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {attendanceByClass.filter((c) => c.below80 > 0).slice(0, 4).map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-700">
                      <AlertTriangle className="h-3 w-3" /> {c.name}: {c.below80} below 80%
                    </span>
                  ))}
                </div>
              )}
            </DashCard>

            <DashCard title="Attendance by day" subtitle="Weekly pattern">
              <ChartFrame height={320} empty={attendanceByDay.length === 0}>
                <ResponsiveContainer>
                  <RadarChart data={attendanceByDay} outerRadius="78%">
                    <PolarGrid stroke="#E2E8F0" />
                    <PolarAngleAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: '#94A3B8' }} />
                    <Radar dataKey="rate" stroke={KILI.indigo} fill={KILI.indigo} fillOpacity={0.35} strokeWidth={2} />
                    <Tooltip content={<KiliTooltip suffix="%" />} />
                  </RadarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── ACADEMICS: grade histogram + subject rankings ─────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-3">
            <DashCard title="Grade distribution" subtitle="School-wide histogram">
              <ChartFrame height={300} empty={gradeData.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={gradeData}>
                    <defs>
                      <linearGradient id="grade-bar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={KILI.violet} />
                        <stop offset="100%" stopColor={KILI.indigo} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="grade" tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Bar dataKey="count" fill="url(#grade-bar)" radius={[8, 8, 0, 0]} maxBarSize={42} />
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Subject rankings" subtitle="Average vs. pass rate" className="xl:col-span-2">
              <ChartFrame height={300} empty={subjectRank.length === 0}>
                <ResponsiveContainer>
                  <ComposedChart data={subjectRank}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="name" interval={0} angle={-18} textAnchor="end" height={50}
                      tick={{ fontSize: 10, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                    <Bar dataKey="average" name="Average" fill={KILI.indigo} radius={[8, 8, 0, 0]} maxBarSize={30} />
                    <Line type="monotone" dataKey="passRate" name="Pass rate" stroke={KILI.amber} strokeWidth={2.5}
                      dot={{ r: 3, fill: KILI.amber }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── CLASS RANKINGS + TERM COMPARISON ──────────────────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-2">
            <DashCard title="Class rankings" subtitle="Average and pass rate by class">
              <ChartFrame height={320} empty={classRank.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={classRank}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={60}
                      tick={{ fontSize: 10, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                    <Bar dataKey="average" name="Average" fill={KILI.indigo} radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="passRate" name="Pass rate" fill={KILI.teal} radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="Term-over-term" subtitle="School average and pass rate">
              <ChartFrame height={320} empty={termComparison.length === 0}>
                <ResponsiveContainer>
                  <LineChart data={termComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="term" tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                    <Line type="monotone" dataKey="average" name="Average" stroke={KILI.indigo} strokeWidth={3}
                      dot={{ r: 4, fill: KILI.indigo }} />
                    <Line type="monotone" dataKey="passRate" name="Pass rate" stroke={KILI.emerald} strokeWidth={3}
                      dot={{ r: 4, fill: KILI.emerald }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>
          </section>

          {/* ── NOTIFICATIONS + SYSTEM HEALTH ─────────────────────────── */}
          <section className="mb-5 grid gap-gutter xl:grid-cols-3">
            <DashCard title="Notifications by channel" subtitle="Delivery mix">
              <Donut3D data={channelData.map((c, i) => ({ ...c, color: [KILI.indigo, KILI.teal, KILI.amber, KILI.violet, KILI.rose][i % 5] }))} />
              <Legend2 items={channelData.map((c, i) => ({ name: c.name, color: [KILI.indigo, KILI.teal, KILI.amber, KILI.violet, KILI.rose][i % 5], value: num(c.value) }))} />
            </DashCard>

            <DashCard title="Notification status" subtitle="Operational status breakdown">
              <ChartFrame height={240} empty={notifStatus.length === 0}>
                <ResponsiveContainer>
                  <RBarChart data={notifStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 700 }} />
                    <Tooltip content={<KiliTooltip />} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
                      {notifStatus.map((s, i) => (
                        <Cell key={i} fill={s.name.toLowerCase().includes('fail') ? KILI.rose : s.name.toLowerCase().includes('deliver') ? KILI.emerald : KILI.indigo} />
                      ))}
                    </Bar>
                  </RBarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </DashCard>

            <DashCard title="System health" subtitle="Live service indicators">
              {healthEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-semibold text-slate-400">
                  Health data unavailable.
                </div>
              ) : (
                <div className="space-y-2">
                  {healthEntries.map(({ name, value }) => {
                    const raw = typeof value === 'string' ? value : JSON.stringify(value);
                    const ok = /ok|up|healthy|operational/i.test(raw);
                    const warn = /warn|degraded/i.test(raw);
                    const tone = ok ? KILI.emerald : warn ? KILI.amber : KILI.rose;
                    return (
                      <div key={name} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                        <span className="text-xs font-black text-slate-700">{titleCase(name)}</span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-black text-white" style={{ background: tone }}>
                          <Activity className="h-3 w-3" />
                          {raw.length > 24 ? raw.slice(0, 24) + '…' : raw}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </DashCard>
          </section>

          {/* ── QUICK ACCESS + RECENT AUDIT ───────────────────────────── */}
          <section className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-4">
              <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-400">Quick Access</p>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <AdminQuickCard title="Create User" detail="Role-bound account with linked profile." to="/admin/users/create" icon="shield" />
                <AdminQuickCard title="Enrol Student" detail="Manual enrolment and class-list import." to="/admin/students/enrol" />
                <AdminQuickCard title="Academic Setup" detail="Years, terms, classes, subjects, grading." to="/admin/academic/setup" />
                <AdminQuickCard title="Notification Templates" detail="Edit and preview SMS / email / push templates." to="/admin/notifications/templates" />
                <AdminQuickCard title="Run Engine" detail="Performance engine thresholds and manual run." to="/admin/performance/engine" />
                <AdminQuickCard title="System Audit" detail="Security and settings events." to="/admin/audit/system" icon="eye" />
                <AdminQuickCard title="System Status" detail="Live service health and incident surface." to="/admin/system-status" icon="eye" />
                <AdminQuickCard title="System Settings" detail="Providers, versions, feature flags." to="/admin/settings/system" />
                <AdminQuickCard title="Departments" detail="Department registry, HOD assignments." to="/admin/departments" icon="shield" />
              </div>
            </div>
            <div className="space-y-4">
              <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-400">Service Health</p>
              <div className="space-y-2.5">
                {healthEntries.map(({ name, value }) => {
                  const raw = typeof value === 'string' ? value : JSON.stringify(value);
                  return (
                    <div key={name} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                      <span className="text-xs font-black text-slate-700">{titleCase(name)}</span>
                      <span className="text-[11px] font-bold text-slate-500">{raw}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="mt-6 space-y-4">
            <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-400">Recent Audit Events</p>
            <AuditPanel />
          </div>
        </>
      )}
    </AdminShell>
  );
}

// â"€â"€â"€ Users â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function AdminUsersPage() {
  const [searchParams] = useSearchParams();
  const roleFilter = searchParams.get('role') === 'TEACHER' ? 'TEACHER' : '';
  const requestedCategory = searchParams.get('category');
  const category = roleFilter === 'TEACHER'
    ? 'TEACHERS'
    : ['ALL', 'STAFF', 'TEACHERS', 'STUDENTS', 'PARENTS_GUARDIANS'].includes(requestedCategory ?? '')
      ? requestedCategory!
      : 'ALL';
  const categoryTabs = [
    { value: 'ALL', label: 'All users', to: '/admin/users' },
    { value: 'STAFF', label: 'All staff', to: '/admin/users?category=STAFF' },
    { value: 'TEACHERS', label: 'Teachers', to: '/admin/users?category=TEACHERS' },
    { value: 'STUDENTS', label: 'Students', to: '/admin/users?category=STUDENTS' },
    { value: 'PARENTS_GUARDIANS', label: 'Parents / Guardians', to: '/admin/users?category=PARENTS_GUARDIANS' },
  ];
  return (
    <AdminShell title="User Directory" eyebrow="Accounts, roles, security">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ks-muted">Find and manage staff, students, parents, and guardians within your current school access.</p>
        <NavLink
          to="/admin/users/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-[#3730a3]"
        >
          <UserPlus className="h-4 w-4" />
          Register New User
        </NavLink>
      </div>
      <nav aria-label="User directory views" className="my-4 flex flex-wrap gap-2">
        {categoryTabs.map((tab) => (
          <NavLink
            key={tab.value}
            to={tab.to}
            end={tab.value === 'ALL'}
            className={() => `rounded-xl border px-4 py-2 text-sm font-black ${category === tab.value ? 'border-[#4338CA] bg-indigo-50 text-[#4338CA]' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
          >{tab.label}</NavLink>
        ))}
      </nav>
      <p className="mb-3 text-xs font-semibold text-slate-500">The importer below creates new staff accounts. Use Bulk Edit Users in the directory toolbar to update existing accounts.</p>
      <CsvImportZone entity="staff user" />
      <UsersTable key={`${category}-${roleFilter}`} initialRole={roleFilter} initialCategory={category} />
    </AdminShell>
  );
}

function UsersTable({ initialRole = '', initialCategory = 'ALL' }: { initialRole?: string; initialCategory?: string }) {
  const t = useTableControls({ initialLimit: 20, initialFilters: { ...(initialRole ? { role: initialRole } : {}), category: initialCategory } });
  const { data, isLoading, isError, refetch } = useAdminUsersPage(t.params) as unknown as {
    data?: { users: typeof adminUsers; meta?: { total?: number } };
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
  };
  const apiUsers = data?.users ?? ([] as typeof adminUsers);
  const total = Number(data?.meta?.total ?? apiUsers.length);
  const deactivateMutation = useDeactivateUserMutation();
  const activateMutation = useActivateUserMutation();
  const resetPwMutation = useResetUserPwMutation();
  const [pending, setPending] = useState<Record<string, string>>({});
  const [resetResult, setResetResult] = useState<{ name: string; email: string; password: string } | null>(null);

  const handleToggle = (id: string, currentStatus: string) => {
    setPending((p) => ({ ...p, [id]: 'toggle' }));
    if (currentStatus === 'ACTIVE') {
      deactivateMutation.mutate(id, {
        onSuccess: () => { toast('User locked successfully', 'warning'); setPending((p) => { const n = { ...p }; delete n[id]; return n; }); },
        onError: () => { toast('Failed to lock user', 'error'); setPending((p) => { const n = { ...p }; delete n[id]; return n; }); },
      });
    } else {
      activateMutation.mutate(id, {
        onSuccess: () => { toast('User unlocked successfully', 'success'); setPending((p) => { const n = { ...p }; delete n[id]; return n; }); },
        onError: () => { toast('Failed to unlock user', 'error'); setPending((p) => { const n = { ...p }; delete n[id]; return n; }); },
      });
    }
  };

  const handleResetPw = (id: string, name: string, email: string) => {
    setPending((p) => ({ ...p, [id]: 'reset' }));
    resetPwMutation.mutate(id, {
      onSuccess: (result: any) => {
        const tempPassword = String(result?.temporaryPassword ?? '');
        setPending((p) => { const n = { ...p }; delete n[id]; return n; });
        setResetResult({ name, email, password: tempPassword });
      },
      onError: () => {
        setPending((p) => { const n = { ...p }; delete n[id]; return n; });
        toast('Failed to reset password', 'error');
      },
    });
  };

  const pageUsers = apiUsers;

  const toolbar = (
    <TableToolbar
      search={t.search}
      onSearch={t.setSearch}
      placeholder="Search by name, email or reg. no…"
      total={total}
      unit="users"
    >
      <select
        value={t.filters.role ?? ''}
        onChange={(e) => t.setFilter('role', e.target.value)}
        className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-600 outline-none transition hover:border-slate-300 focus:border-[#4338CA]"
      >
        <option value="">All roles</option>
        {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select
        value={t.filters.isActive ?? ''}
        onChange={(e) => t.setFilter('isActive', e.target.value)}
        className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-600 outline-none transition hover:border-slate-300 focus:border-[#4338CA]"
      >
        <option value="">Any status</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </select>
      <BulkUserEditDialog params={t.params} total={total} onCompleted={() => { void refetch(); }} />
    </TableToolbar>
  );

  return (
    <div className="space-y-4">
      {toolbar}
      {isLoading ? (
        <SkeletonTable cols={7} />
      ) : isError ? (
        <DataError onRetry={refetch} />
      ) : !apiUsers.length ? (
        <EmptyState
          title={t.debouncedSearch || t.filters.role || t.filters.isActive ? 'No matching users' : 'No users found'}
          description={t.debouncedSearch || t.filters.role || t.filters.isActive ? 'Try a different search or filter.' : 'Create the first user account to get started.'}
        />
      ) : (
      <>
      {resetResult && (
        <div className="flex items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex-1">
            <p className="text-sm font-black text-amber-900">Password reset — share these credentials with {resetResult.name}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-amber-200 bg-white px-4 py-2.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Email</p>
                <p className="mt-0.5 font-mono text-sm font-black text-slate-800">{resetResult.email}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white px-4 py-2.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Temporary Password</p>
                <p className="mt-0.5 font-mono text-sm font-black text-slate-800">{resetResult.password}</p>
              </div>
            </div>
            <p className="mt-2 text-xs font-semibold text-amber-700">The user will be asked to change this password on first login.</p>
          </div>
          <button onClick={() => setResetResult(null)} className="shrink-0 text-amber-400 hover:text-amber-600">✕</button>
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" style={{ minWidth: 980 }}>
            <thead className="sticky top-0 bg-[#1E1B4B] text-[11px] font-black uppercase tracking-widest text-white">
              <tr>
                <SortHeader label="Name" column="name" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                <SortHeader label="Email" column="email" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                <SortHeader label="Role" column="role" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                <SortHeader label="Status" column="status" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                <th className="px-5 py-4">Linked Entity</th>
                <SortHeader label="Last Login" column="lastLoginAt" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
        {pageUsers.map((user) => (
          <tr key={user.id} className="hover:bg-slate-50">
            <Td>
              <p className="font-black text-slate-900">{user.name}</p>
            </Td>
            <Td className="text-slate-500">{user.email}</Td>
            <Td>
              <Badge tone={user.role === 'SYSTEM_ADMIN' || user.role === 'ADMIN' ? 'rose' : 'blue'}>{roleLabel(user.role)}</Badge>
            </Td>
            <Td>
              <Badge tone={user.status === 'ACTIVE' ? 'emerald' : user.status === 'LOCKED' ? 'amber' : 'slate'}>
                {user.status}
              </Badge>
            </Td>
            <Td className="text-slate-500">{user.linked}</Td>
            <Td className="text-xs text-slate-400">{String(user.lastLogin ?? '').slice(0, 10)}</Td>
            <Td>
              <div className="flex items-center gap-3">
                <NavLink className="text-xs font-black text-[#4338CA] hover:underline" to={`/admin/users/${user.id}`}>Open</NavLink>
                <button
                  disabled={!!pending[user.id]}
                  onClick={() => handleToggle(user.id, user.status)}
                  className="text-xs font-black text-slate-500 transition hover:text-slate-900 disabled:opacity-40"
                >
                  {pending[user.id] === 'toggle' ? '…' : user.status === 'LOCKED' ? 'Unlock' : 'Lock'}
                </button>
                <button
                  disabled={!!pending[user.id]}
                  onClick={() => handleResetPw(user.id, user.name, user.email)}
                  className="text-xs font-black text-slate-400 transition hover:text-slate-700 disabled:opacity-40"
                >
                  {pending[user.id] === 'reset' ? '…' : 'Reset PW'}
                </button>
              </div>
            </Td>
          </tr>
        ))}
            </tbody>
          </table>
        </div>
      </div>
      <DataPagination
        page={t.page}
        pageSize={t.limit}
        total={total}
        onPageChange={t.setPage}
        onPageSizeChange={t.setLimit}
        unit="users"
      />
      </>
      )}
    </div>
  );
}

// â"€â"€â"€ Create / Edit user â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const ROLE_LABELS: Record<string, string> = {
  BOARD_DIRECTOR:     'Board Director',
  MANAGING_DIRECTOR: 'Managing Director',
  TEACHER:            'Teacher',
  HEAD_OF_DEPARTMENT: 'Head of Department',
  ACADEMIC_QA:        'AQA Officer',
  FINANCE:            'Finance Officer',
  PRINCIPAL:          'Head master / Head of School',
  SYSTEM_ADMIN:       'System Admin',
  ADMISSIONS:         'Admissions Officer',
  MATRON:             'Matron',
  PATRON:             'Patron',
  STUDENT:            'Student',
  PARENT:             'Parent / Guardian',
  MANAGER:            'Manager',
  HEAD_OF_SCHOOL:     'Head of School',
  HEAD_OF_FINANCE:    'Head of Finance',
};

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

const ROLE_OPTIONS = [
  { value: 'TEACHER',            label: 'Teacher'                       },
  { value: 'HEAD_OF_DEPARTMENT', label: 'Head of Department'            },
  { value: 'ACADEMIC_QA',        label: 'AQA Officer'                   },
  { value: 'FINANCE',            label: 'Finance Officer'               },
  { value: 'ADMISSIONS',         label: 'Admissions Officer'            },
  { value: 'MATRON',             label: 'Matron'                         },
  { value: 'PATRON',             label: 'Patron'                         },
  { value: 'PRINCIPAL',          label: 'Head master / Head of School'  },
  { value: 'SYSTEM_ADMIN',       label: 'System Admin'                  },
];

const STATUS_OPTIONS = [
  { value: 'ACTIVE',   label: 'Active'   },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'PENDING',  label: 'Pending'  },
];

function rolePermissions(role: string): string[] {
  const map: Record<string, string[]> = {
    TEACHER: ['Marks entry and attendance', 'Class analytics', 'Announcements inbox'],
    HEAD_OF_DEPARTMENT: ['Marks approval queue', 'Department analytics', 'Teacher performance view'],
    ACADEMIC_QA: ['Performance engine access', 'Academic alerts', 'Exam & moderation tools'],
    FINANCE: ['Invoice management', 'Payment recording', 'Fee structure management'],
    ADMISSIONS: ['Inquiries, applicants and enrolment', 'Marks students in campus or off campus', 'Creates student and parent accounts'],
    MATRON: ['Assigned dormitory roster', 'Roll call', 'Student leave and returns'],
    PATRON: ['Assigned dormitory roster', 'Roll call', 'Student leave and returns'],
    PRINCIPAL: ['School health dashboard', 'Executive approvals', 'Full analytics read'],
    SYSTEM_ADMIN: ['User management', 'System settings', 'All modules - read / write'],
    MANAGER: ['All-school overview and reports', 'Fund-request approvals', 'Appoints the Head of Finance'],
    HEAD_OF_FINANCE: ['Consolidated finance across all schools', 'Invoice, payment and fee oversight', 'One appointment for the whole group'],
  };
  return map[role] ?? ['Standard workspace access'];
}

export function CreateUserPage() {
  const navigate = useNavigate();
  const createMutation = useCreateUserMutation();
  const { data: rawDepts = [] } = useDepartments();
  const depts = rawDepts as { name: string }[];
  const session = useAuthStore((state) => state.session);
  const roleOptions = canGrantGroupRoles(session) ? [...ROLE_OPTIONS, ...GROUP_ROLE_OPTIONS] : ROLE_OPTIONS;
  const [role, setRole] = useState('TEACHER');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    linked: '',
    status: 'ACTIVE',
  });
  // Group-wide roles belong to no single school, so they never take a department.
  const showDepartment = !GROUP_ROLE_OPTIONS.some((o) => o.value === role);
  const [createdPassword, setCreatedPassword] = useState('');
  const isPrivileged = roleRisk(role) === 'high';

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleRoleChange = (nextRole: string) => {
    setRole(nextRole);
    setForm((f) => ({ ...f, linked: '' }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { toast('Name and email are required', 'warning'); return; }
    if (DEPARTMENT_REQUIRED_ROLES.includes(role) && !form.linked) { toast(`Select the department this ${roleLabel(role)} leads`, 'warning'); return; }

    const names = form.name.trim().split(/\s+/);
    const firstName = names[0] ?? form.name.trim();
    const lastName = names.slice(1).join(' ') || firstName;

    createMutation.mutate({
      email: form.email.trim().toLowerCase(),
      role,
      firstName,
      lastName,
      phoneNumber: form.phone.trim() || undefined,
      department: showDepartment && form.linked ? form.linked : undefined,
      isActive: form.status === 'ACTIVE',
    }, {
      onSuccess: (created: any) => {
        const tempPassword = String(created?.temporaryPassword ?? '');
        setCreatedPassword(tempPassword);
        toast(tempPassword ? `User created. First password: ${tempPassword}` : 'User created successfully', 'success');
      },
      onError: (error) => toast(errorMessage(error, 'Failed to create user.'), 'error', 5500),
    });
  };

  return (
    <AdminShell title="Create User" eyebrow="Identity and role provisioning">
      <form onSubmit={handleSubmit}>
        <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-gutter">
            <AdminFormSection title="Identity" subtitle="Staff name, email address, and contact number">
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Full Name" value={form.name} onChange={set('name')} placeholder="e.g. Amina Rashidi" />
                <Field label="Email Address" type="email" value={form.email} onChange={set('email')} placeholder="name@school.ac.tz" />
                <Field label="Phone Number" type="tel" value={form.phone} onChange={set('phone')} placeholder="+255 7XX XXX XXX" />
              </div>
            </AdminFormSection>

            <AdminFormSection title="Role & Access" subtitle="Role determines the workspace and permission set assigned">
              <div className="grid gap-4 md:grid-cols-3">
                <SelectField label="Role" options={roleOptions} value={role} onChange={handleRoleChange} />
                {showDepartment && (
                  <SelectField
                    key={`department-${role}`}
                    label={DEPARTMENT_REQUIRED_ROLES.includes(role) ? 'Department (required)' : 'Linked Entity / Department (optional)'}
                    options={departmentOptionsForRole(role, depts)}
                    value={form.linked}
                    onChange={(value) => setForm((f) => ({ ...f, linked: value }))}
                  />
                )}
                <SelectField label="Account Status" options={STATUS_OPTIONS} value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} />
              </div>
              {role === 'TEACHER' && !form.linked && (
                <p className="mt-3 text-xs font-semibold text-slate-500">
                  Without a department, this teacher will not appear in a Head of Department&apos;s department view.
                </p>
              )}
              {isPrivileged && (
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <p className="text-sm font-semibold text-amber-800">
                    <span className="font-black">{roleLabel(role)}</span> is a privileged role with elevated system access.
                    Confirm this assignment is authorised before creating.
                  </p>
                </div>
              )}
            </AdminFormSection>

            <div className="flex gap-3">
              <Button type="submit" className="rounded-xl bg-[#4338CA]" disabled={createMutation.isPending}>
                <UserPlus className="h-4 w-4" /> {createMutation.isPending ? 'Creating...' : 'Create User'}
              </Button>
              <Button type="button" variant="secondary" className="rounded-xl" onClick={() => navigate('/admin/users')}>
                Cancel
              </Button>
            </div>
            {createdPassword && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-black text-emerald-900">User created successfully</p>
                <p className="mt-1 text-sm font-semibold text-emerald-800">
                  First login password: <span className="font-mono font-black">{createdPassword}</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                  The user must change this password after first login.
                </p>
              </div>
            )}
          </div>

          {/* Permissions preview sidebar */}
          <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Permissions for {roleLabel(role)}</p>
            <ul className="mt-4 space-y-2.5">
              {rolePermissions(role).map((perm) => (
                <li key={perm} className="flex items-start gap-2 text-sm font-semibold text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  {perm}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </form>
    </AdminShell>
  );
}

export function UserDetailPage() {
  const { loading, user } = useUser();
  const navigate = useNavigate();
  const deactivateMutation = useDeactivateUserMutation();
  const activateMutation = useActivateUserMutation();
  const resetPwMutation = useResetUserPwMutation();
  const revealTemporaryPassword = useRevealTemporaryPasswordMutation();
  const deleteUserMutation = useDeleteUserMutation();
  const moveSchoolMutation = useMoveUserSchoolMutation();
  const { data: membershipsRaw } = useUserMemberships(user?.id);
  const memberships = (membershipsRaw ?? []) as any[];
  const { data: usageRaw } = useUserUsage(user?.id);
  const usage = usageRaw as any;
  const addMembership = useAddMembershipMutation();
  const removeMembership = useRemoveMembershipMutation();
  const { data: schools = [] as any[] } = useSchools();
  const [addSchool, setAddSchool] = React.useState('');
  const [pending, setPending] = React.useState<string | null>(null);
  const [resetResult, setResetResult] = React.useState<string | null>(null);
  const [temporaryPasswordReason, setTemporaryPasswordReason] = React.useState<string | null>(null);
  const [showTemporaryPassword, setShowTemporaryPassword] = React.useState(false);
  const [dangerInput, setDangerInput] = React.useState('');
  const [dangerNote, setDangerNote] = React.useState('');
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [moveTo, setMoveTo] = React.useState('');

  if (loading) return <AdminShell title="Loading…" eyebrow="User detail"><SkeletonTable cols={4} /></AdminShell>;
  if (!user) return <AdminShell title="Not Found" eyebrow="User detail"><EmptyState title="User not found" description="This user account does not exist." /></AdminShell>;

  const handleToggle = () => {
    setPending('toggle');
    if (user.status === 'ACTIVE' || user.status === 'INACTIVE') {
      deactivateMutation.mutate(user.id, {
        onSuccess: () => { toast('User locked', 'warning'); setPending(null); },
        onError: () => { toast('Failed to lock user', 'error'); setPending(null); },
      });
    } else {
      activateMutation.mutate(user.id, {
        onSuccess: () => { toast('User unlocked', 'success'); setPending(null); },
        onError: () => { toast('Failed to unlock user', 'error'); setPending(null); },
      });
    }
  };

  const handleResetPw = () => {
    setPending('reset');
    resetPwMutation.mutate(user.id, {
      onSuccess: (result: any) => {
        setResetResult(String(result?.temporaryPassword ?? '(check email)'));
        setTemporaryPasswordReason(null);
        setShowTemporaryPassword(true);
        setPending(null);
      },
      onError: () => { toast('Failed to reset password', 'error'); setPending(null); },
    });
  };

  const handleRevealTemporaryPassword = () => {
    setTemporaryPasswordReason(null);
    revealTemporaryPassword.mutate(user.id, {
      onSuccess: (result: any) => {
        if (result?.available && result?.temporaryPassword) {
          setResetResult(String(result.temporaryPassword));
          setShowTemporaryPassword(true);
          return;
        }
        setResetResult(null);
        setTemporaryPasswordReason(String(result?.reason ?? 'NOT_AVAILABLE'));
      },
      onError: (error: any) => toast(error?.response?.data?.message ?? 'Unable to retrieve temporary password', 'error'),
    });
  };

  const handleCopyTemporaryPassword = async () => {
    if (!resetResult) return;
    try {
      await navigator.clipboard.writeText(resetResult);
      toast('Temporary password copied', 'success');
    } catch {
      toast('Could not copy the password', 'error');
    }
  };

  const handleDeactivate = () => {
    if (dangerInput !== 'DEACTIVATE') return;
    setPending('deactivate');
    deactivateMutation.mutate(user.id, {
      onSuccess: () => { toast('User deactivated', 'warning'); navigate('/admin/users'); },
      onError: () => { toast('Failed to deactivate', 'error'); setPending(null); },
    });
  };

  const handleDelete = () => {
    setDeleteError(null);
    setPending('delete');
    deleteUserMutation.mutate(user.id, {
      onSuccess: () => { toast('User deleted', 'warning'); navigate('/admin/users'); },
      onError: (e: any) => {
        setDeleteError(e?.response?.data?.message ?? e?.message ?? 'Delete blocked. Deactivate the account instead.');
        setPending(null);
      },
    });
  };

  const handleMove = () => {
    if (!moveTo) return;
    setPending('move');
    moveSchoolMutation.mutate({ userId: user.id, toSchoolId: moveTo }, {
      onSuccess: () => { toast('User moved to the selected school', 'success'); setPending(null); setMoveTo(''); },
      onError: (e: any) => { toast(e?.response?.data?.message ?? 'Failed to move user', 'error'); setPending(null); },
    });
  };

  const schoolName = (id?: string | null) => (id ? ((schools as any[]).find((s) => s.id === id)?.name ?? id) : 'All Schools (group)');
  const activeMemberships = (memberships as any[]).filter((m) => m.isActive);
  const isLocked = user.status === 'LOCKED';

  return (
    <AdminShell title={user.name} eyebrow="User detail and security">
      <NavLink to="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Users
      </NavLink>

      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-gutter">
          {/* Identity card */}
          <AdminFormSection title="Identity" subtitle="Staff identity and access details">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Full Name</p>
                <p className="mt-1 font-black text-slate-900">{user.name}</p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Email Address</p>
                <p className="mt-1 font-mono text-sm text-slate-700">{user.email}</p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Role</p>
                <div className="mt-1">
                  <Badge tone={user.role === 'SYSTEM_ADMIN' || user.role === 'ADMIN' ? 'rose' : 'blue'}>{roleLabel(user.role)}</Badge>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Account Status</p>
                <div className="mt-1">
                  <Badge tone={user.status === 'ACTIVE' ? 'emerald' : user.status === 'LOCKED' ? 'amber' : 'slate'}>{user.status}</Badge>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Linked Department</p>
                <p className="mt-1 text-sm font-semibold text-slate-700">{user.linked || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Last Login</p>
                <p className="mt-1 text-sm font-semibold text-slate-500">{user.lastLogin ? String(user.lastLogin).slice(0, 10) : 'Never'}</p>
              </div>
            </div>
            <NavLink
              to={`/admin/users/${user.id}/edit`}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-[#3730a3]"
            >
              <Edit2 className="h-4 w-4" /> Edit User
            </NavLink>
            {String(user.role).toUpperCase() === 'TEACHER' && (
              <NavLink
                to={`/admin/academic/class-subjects?teacherId=${encodeURIComponent(user.id)}`}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50 sm:ml-2"
              >
                <Database className="h-4 w-4" /> Assign Class Subjects
              </NavLink>
            )}
          </AdminFormSection>

          {/* Security Actions */}
          <AdminFormSection title="Security Actions" subtitle="Account lock state and password management">
            <div className="flex flex-wrap gap-3">
              <button
                disabled={!!pending}
                onClick={handleToggle}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black shadow-sm transition disabled:opacity-40 ${
                  isLocked ? 'bg-emerald-500 text-white hover:bg-emerald-600' : 'bg-amber-500 text-white hover:bg-amber-600'
                }`}
              >
                {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {pending === 'toggle' ? 'Processing…' : isLocked ? 'Unlock Account' : 'Lock Account'}
              </button>
              <button
                disabled={!!pending}
                onClick={handleResetPw}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
              >
                <Key className="h-4 w-4" />
                {pending === 'reset' ? 'Resetting…' : 'Reset Password'}
              </button>
              {user.mustChangePassword && !resetResult && (
                <button
                  disabled={revealTemporaryPassword.isPending}
                  onClick={handleRevealTemporaryPassword}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-black text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-40"
                >
                  <Eye className="h-4 w-4" />
                  {revealTemporaryPassword.isPending ? 'Retrieving…' : 'Show Default Password'}
                </button>
              )}
            </div>
            {resetResult && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-black text-amber-900">Temporary password — share with {user.name}</p>
                  <button onClick={() => setResetResult(null)}><X className="h-4 w-4 text-amber-400" /></button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 rounded-lg bg-white px-3 py-2 font-mono text-lg font-black text-amber-900">
                    {showTemporaryPassword ? resetResult : '••••••••••••'}
                  </p>
                  <button
                    onClick={() => setShowTemporaryPassword((value) => !value)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 text-xs font-black text-amber-800 hover:bg-amber-100"
                  >
                    {showTemporaryPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {showTemporaryPassword ? 'Hide' : 'Show'}
                  </button>
                  <button
                    onClick={handleCopyTemporaryPassword}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-black text-white hover:bg-amber-800"
                  >
                    <Copy className="h-4 w-4" /> Copy Password
                  </button>
                </div>
                <p className="mt-1 text-xs font-semibold text-amber-700">User must change this on first login.</p>
              </div>
            )}
            {!user.mustChangePassword && (
              <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
                This user has set a permanent password. It cannot be viewed by administrators.
              </p>
            )}
            {temporaryPasswordReason === 'NOT_RECORDED' && (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                This account was created before recoverable temporary passwords were enabled. Reset the password to issue a new one that can be copied later.
              </p>
            )}
          </AdminFormSection>

          {/* Linked records — explains why delete/move may be restricted */}
          <AdminFormSection title="Linked Records" subtitle="What this account is connected to, and what that allows">
            {!usage ? (
              <p className="text-sm font-semibold text-slate-500">Loading linkage…</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  {usage.isStudent && <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-700">Student profile</span>}
                  {usage.isGuardian && <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-700">Guardian of {usage.activeChildren}</span>}
                  {usage.isClassTeacher && <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-700">Class teacher of {usage.classTeacherOf}</span>}
                  {usage.isGroupRole && <span className="rounded-lg bg-indigo-100 px-2.5 py-1 text-indigo-700">Group-wide role</span>}
                  {!usage.isStudent && !usage.isGuardian && !usage.isClassTeacher && !usage.isGroupRole && <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-700">No blocking links</span>}
                </div>
                <div className="flex flex-wrap gap-4 text-xs font-bold">
                  <span className={usage.canHardDelete ? 'text-emerald-600' : 'text-rose-600'}>{usage.canHardDelete ? '✓ Can hard-delete' : '✗ Hard-delete blocked'}</span>
                  <span className={usage.canMoveSchool ? 'text-emerald-600' : 'text-slate-500'}>{usage.canMoveSchool ? '✓ Can move school' : '✗ School move not applicable'}</span>
                  {!usage.usageCheckAvailable && <span className="text-amber-600">⚠ student-service check unavailable</span>}
                </div>
                {usage.restrictions?.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs font-semibold text-slate-600">
                    {usage.restrictions.map((r: string, i: number) => <li key={i}>{r}</li>)}
                  </ul>
                )}
              </div>
            )}
          </AdminFormSection>

          {/* School Memberships */}
          <AdminFormSection title="School Memberships" subtitle="Schools this user belongs to (add, remove, move) and history">
            {usage?.isGroupRole && (
              <p className="mb-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">Group-wide role — access spans all schools; single-school memberships are optional.</p>
            )}
            {memberships.length === 0 ? (
              <p className="text-sm font-semibold text-slate-500">No school memberships on record.</p>
            ) : (
              <div className="space-y-2">
                {(memberships as any[]).map((m: any) => (
                  <div key={m.id} className={`flex items-center justify-between rounded-xl border px-4 py-2.5 ${m.isActive ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50'}`}>
                    <div>
                      <p className={`font-black ${m.isActive ? 'text-slate-800' : 'text-slate-400'}`}>{schoolName(m.schoolId)}</p>
                      <p className="text-[11px] font-semibold text-slate-400">
                        {roleLabel(m.role)} · {m.isActive ? `since ${String(m.assignedAt ?? '').slice(0, 10)}` : `removed ${String(m.removedAt ?? '').slice(0, 10)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={m.isActive ? 'emerald' : 'slate'}>{m.isActive ? 'Active' : 'Ended'}</Badge>
                      {m.isActive && (
                        <button
                          onClick={() => removeMembership.mutate({ membershipId: m.id, userId: user.id }, { onSuccess: () => toast('Membership removed', 'warning'), onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to remove', 'error') })}
                          className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-black text-rose-600 hover:bg-rose-50"
                        >Remove</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add membership (uses the user's existing school-role) */}
            {!usage?.isGroupRole && !['STUDENT', 'PARENT'].includes(String(user.role)) && (() => {
              const backendRole = activeMemberships[0]?.role ?? (memberships as any[])[0]?.role;
              const usedSchools = new Set(activeMemberships.map((m: any) => m.schoolId));
              const addable = (schools as any[]).filter((s) => !usedSchools.has(s.id));
              return (
                <div className="mt-4 space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1">
                      <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Add membership</p>
                      <select value={addSchool} onChange={(e) => setAddSchool(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-indigo-400">
                        <option value="">— Choose a school —</option>
                        {addable.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <button
                      disabled={!addSchool || !backendRole || addMembership.isPending}
                      onClick={() => addMembership.mutate({ authUserId: user.id, schoolId: addSchool, role: backendRole }, { onSuccess: () => { toast('Membership added', 'success'); setAddSchool(''); }, onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to add', 'error') })}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                    >{addMembership.isPending ? 'Adding…' : 'Add'}</button>
                    <div className="flex-1">
                      <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Move to school</p>
                      <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-indigo-400">
                        <option value="">— Choose destination —</option>
                        {(schools as any[]).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <button disabled={!moveTo || pending === 'move'} onClick={handleMove} className="rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#3730a3] disabled:opacity-40">
                      {pending === 'move' ? 'Moving…' : 'Move'}
                    </button>
                  </div>
                  {!backendRole && <p className="text-[11px] font-semibold text-amber-600">This user has no school-role yet; use Move to place them in a school first.</p>}
                  <p className="text-[11px] font-semibold text-slate-400">Add = keep current schools and add another (multi-school). Move = end current memberships and place in one school.</p>
                </div>
              );
            })()}
          </AdminFormSection>
        </div>

        {/* Danger Zone */}
        <div className="h-fit rounded-2xl border border-rose-200 bg-rose-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <h3 className="font-display text-lg font-black text-rose-800">Danger Zone</h3>
              <p className="mt-1 text-sm font-semibold text-rose-700">Permanently deactivate this account. Action is logged in the audit trail.</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <input
              value={dangerInput}
              onChange={(e) => setDangerInput(e.target.value)}
              placeholder="Type DEACTIVATE to confirm"
              className="h-10 w-full rounded-xl border border-rose-200 bg-white px-3 font-mono text-sm font-black outline-none focus:border-rose-400"
            />
            <textarea
              value={dangerNote}
              onChange={(e) => setDangerNote(e.target.value)}
              placeholder="Audit note required…"
              className="h-20 w-full rounded-xl border border-rose-200 bg-white p-3 text-sm font-semibold outline-none focus:border-rose-400"
            />
            <button
              disabled={dangerInput !== 'DEACTIVATE' || !!pending}
              onClick={handleDeactivate}
              className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-black text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              {pending === 'deactivate' ? 'Deactivating…' : 'Deactivate Account'}
            </button>

            <div className="border-t border-rose-200 pt-3">
              <p className="text-xs font-bold text-rose-700">Hard delete removes the account entirely. Blocked automatically when the user has linked students, guardians or class assignments — deactivate instead.</p>
              <button
                disabled={pending === 'delete'}
                onClick={handleDelete}
                className="mt-2 w-full rounded-xl border border-rose-300 bg-white py-2.5 text-sm font-black text-rose-700 transition hover:bg-rose-100 disabled:opacity-40"
              >
                {pending === 'delete' ? 'Deleting…' : 'Delete Account (if safe)'}
              </button>
              {deleteError && (
                <p className="mt-2 rounded-lg bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-800">{deleteError}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export function EditUserPage() {
  const { loading, user } = useUser();
  const navigate = useNavigate();
  const updateMutation = useUpdateUserMutation();
  const changeRoleMutation = useChangeUserRoleMutation();
  const { data: rawDepts = [] } = useDepartments();
  const depts = rawDepts as { name: string }[];
  const [role, setRole] = useState('');
  const [linked, setLinked] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (!user) return;
    setRole(user.role);
    setName(user.name ?? '');
    setEmail(user.email ?? '');
    setPhone(user.phoneNumber ?? '');
    // Keep the real department field (or none). `linked` is a display fallback that can be a
    // phone number or "Portal account", so it must never be written back as a department.
    setLinked(user.department ?? '');
  }, [user?.id, depts.length]);

  const isPrivileged = roleRisk(role) === 'high';
  // Changing the role keeps the saved department; the "(current)" option stops the select dropping it.
  const handleRoleChange = (nextRole: string) => { setRole(nextRole); };

  if (loading) return <AdminShell title="Loading…" eyebrow="Account update"><SkeletonTable cols={3} /></AdminShell>;
  if (!user) return <AdminShell title="Not Found" eyebrow="Account update"><EmptyState title="User not found" description="This user account does not exist." /></AdminShell>;

  const handleSave = async () => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) return toast('Full name is required', 'error');
    if (DEPARTMENT_REQUIRED_ROLES.includes(role) && !linked) return toast(`Select the department this ${roleLabel(role)} leads`, 'error');
    const emailOptional = role === 'STUDENT' || role === 'PARENT';
    if ((!cleanEmail && !emailOptional) || (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))) {
      return toast('Enter a valid email address', 'error');
    }
    const parts = cleanName.split(/\s+/);
    const lastName = parts.length > 1 ? parts.pop()! : (user.lastName ?? 'User');
    const firstName = parts.join(' ') || cleanName;

    try {
      await updateMutation.mutateAsync({
        id: user.id,
        body: {
          firstName,
          lastName,
          email: cleanEmail || null,
          phoneNumber: phone.trim() || null,
          department: linked || null,
        },
      });
      if (role !== user.role) await changeRoleMutation.mutateAsync({ id: user.id, role });
      toast('User updated successfully. New sign-ins must use the updated email.', 'success');
      navigate(`/admin/users/${user.id}`);
    } catch (error: any) {
      toast(error?.response?.data?.message ?? 'Failed to update user. Please try again.', 'error');
    }
  };

  return (
    <AdminShell title={`Edit ${user.name}`} eyebrow="Account update">
      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-gutter">
          <AdminFormSection title="Identity" subtitle="Name, email, and contact details">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Full Name" value={name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)} />
              <Field label="Email Address (login username)" type="email" value={email} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)} />
              <Field label="Phone Number" type="tel" value={phone} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" />
            </div>
          </AdminFormSection>
          <AdminFormSection title="Role & Access" subtitle="Role and linked entity assignment">
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField
                key={`edit-role-${role}`}
                label="Role"
                options={ROLE_OPTIONS.some((o) => o.value === role) || !role ? ROLE_OPTIONS : [...ROLE_OPTIONS, { value: role, label: roleLabel(role) }]}
                value={role}
                onChange={handleRoleChange}
              />
              {!GROUP_ROLE_OPTIONS.some((o) => o.value === role) && (
                <SelectField key={`edit-department-${role}-${user.id}`} label={DEPARTMENT_REQUIRED_ROLES.includes(role) ? 'Department (required)' : 'Linked Entity / Department (optional)'} options={departmentOptionsForRole(role, depts, user.department)} value={linked} onChange={setLinked} />
              )}
            </div>
            {isPrivileged && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <p className="text-sm font-semibold text-amber-800"><span className="font-black">{roleLabel(role)}</span> is a privileged role. Confirm authorisation before saving.</p>
              </div>
            )}
          </AdminFormSection>
          <Button className="rounded-xl bg-[#4338CA]" disabled={updateMutation.isPending || changeRoleMutation.isPending} onClick={handleSave}>
            {updateMutation.isPending || changeRoleMutation.isPending ? 'Saving…' : 'Save User'}
          </Button>
        </div>
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Permissions for {roleLabel(role)}</p>
          <ul className="mt-4 space-y-2.5">
            {rolePermissions(role).map((perm) => (
              <li key={perm} className="flex items-start gap-2 text-sm font-semibold text-slate-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{perm}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Academic setup hub â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function AcademicSetupHubPage() {
  const { data: apiPathways = [] as typeof classPathways } = useClassPathways() as unknown as { data: typeof classPathways };
  const { data: apiYears = [] } = useAcademicYears();
  const { data: apiTerms = [] } = useTerms();
  const cards: [string, string, string][] = [
    ['Academic Years',        `/admin/academic/years`,                  `${(apiYears as any[]).length} year${(apiYears as any[]).length !== 1 ? 's' : ''} configured`],
    ['Terms',                 `/admin/academic/terms`,                  `${(apiTerms as any[]).length} term${(apiTerms as any[]).length !== 1 ? 's' : ''} configured`],
    ['Mixed School Classes',  '/admin/classes',                         'Manage classes & streams'],
    ['Stage Subjects',        '/admin/subjects',                        'Subjects by education stage'],
    ['Teaching Assignments',  '/admin/academic/class-subjects',         'Assign class subjects to active teachers'],
    ['Grading Scales',        '/admin/grading',                        'Grade boundaries & scales'],
    ['Assessment Types',      '/admin/assessment-types',                'CAT, exam, assignment weights'],
    ['Stage Configuration',   '/admin/academic/stage-config',           'Stage rules & terminal years'],
    ['Cross-Stage Promotion', '/admin/academic/promotion/cross-stage',  'Promotion & graduation rules'],
  ];
  return (
    <AdminShell title="Academic Setup Hub" eyebrow="School academic structure">
      <AdminMetricStrip items={[
        { label: 'Primary', value: 'Class 1-6/7', detail: 'Configurable terminal year', tone: 'green' },
        { label: 'O-Level', value: 'Form 1-4', detail: 'Core secondary track', tone: 'blue' },
        { label: 'A-Level', value: 'Form 5-6', detail: 'Combination-based subjects', tone: 'amber' },
        { label: 'Pathways', value: String(apiPathways.length), detail: 'Promotion and graduation map', tone: 'rose' },
      ]} />
      <div className="grid gap-gutter md:grid-cols-2 xl:grid-cols-4">
        {cards.map(([title, to, detail]) => (
          <AdminQuickCard key={title} title={title} detail={detail} to={to} />
        ))}
      </div>
    </AdminShell>
  );
}

// ─── Academic Years ───────────────────────────────────────────────────────────

export function AcademicYearsPage() {
  const { data: apiYears = [] } = useAcademicYears();
  const { data: apiTerms = [] } = useTerms();
  const createYearMutation = useCreateAcademicYearMutation();
  const deleteYearMutation = useDeleteAcademicYearMutation();
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', isCurrent: false });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const termsFor = (yearId: string) =>
    (apiTerms as any[]).filter((t: any) => String(t.academicYearId) === String(yearId));

  const submit = () => {
    if (!form.name || !form.startDate || !form.endDate) {
      toast('Name, start date and end date are required.', 'warning'); return;
    }
    createYearMutation.mutate(
      { name: form.name, startDate: form.startDate, endDate: form.endDate, isCurrent: form.isCurrent },
      {
        onSuccess: () => { toast('Academic year created.', 'success'); setForm({ name: '', startDate: '', endDate: '', isCurrent: false }); },
        onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to create academic year.', 'error'),
      },
    );
  };

  const startDelete = (id: string) => { setPendingDeleteId(id); setDeleteError(null); };
  const cancelDelete = () => { setPendingDeleteId(null); setDeleteError(null); };
  const confirmDelete = (id: string) => {
    deleteYearMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteId(null); setDeleteError(null); toast('Academic year deleted.', 'success'); },
      onError: (e: any) => setDeleteError(e?.response?.data?.message ?? 'Failed to delete academic year.'),
    });
  };

  const years = (apiYears as any[]).slice().sort((a: any, b: any) =>
    String(b.name ?? b.year ?? '').localeCompare(String(a.name ?? a.year ?? '')));

  return (
    <AdminShell title="Academic Years" eyebrow="Academic Setup">
      <AdminFormSection title="Create Academic Year" subtitle="Define the start and end of a school year.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Year Name" value={form.name} placeholder="e.g. 2027 Academic Year"
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Field label="Start Date" type="date" value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
          <Field label="End Date" type="date" value={form.endDate}
            onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
          <div className="flex items-end pb-1">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 hover:border-slate-300">
              <input type="checkbox" checked={form.isCurrent}
                onChange={(e) => setForm((f) => ({ ...f, isCurrent: e.target.checked }))}
                className="h-4 w-4 rounded accent-[#4338CA]" />
              <span className="text-sm font-black text-slate-800">Set as current year</span>
            </label>
          </div>
        </div>
        <div className="mt-4">
          <Button className="rounded-xl bg-[#4338CA]" loading={createYearMutation.isPending} onClick={submit}>
            Create Academic Year
          </Button>
        </div>
      </AdminFormSection>

      <AdminFormSection title="All Academic Years" subtitle={`${years.length} year${years.length !== 1 ? 's' : ''} in the system`}>
        {years.length === 0 ? (
          <p className="py-4 text-sm font-semibold text-slate-500">No academic years yet. Create one above.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1E1B4B] text-[11px] font-black uppercase tracking-widest text-white">
                <tr>
                  {['Year Name', 'Start Date', 'End Date', 'Terms', 'Status', ''].map((h) => (
                    <th key={h} className="px-5 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {years.map((year: any) => {
                  const terms = termsFor(year.id);
                  const isCurrent = year.isCurrent === true || year.isActive === true;
                  const isPending = pendingDeleteId === year.id;
                  return (
                    <tr key={year.id} className={isPending ? 'bg-red-50' : 'hover:bg-slate-50'}>
                      <Td><span className="font-black text-slate-900">{year.name ?? year.year}</span></Td>
                      <Td>{year.startDate ? new Date(year.startDate).toLocaleDateString() : '—'}</Td>
                      <Td>{year.endDate ? new Date(year.endDate).toLocaleDateString() : '—'}</Td>
                      <Td>{terms.length} term{terms.length !== 1 ? 's' : ''}</Td>
                      <Td>
                        {isCurrent
                          ? <Badge tone="emerald">Current</Badge>
                          : <Badge tone="slate">Past</Badge>}
                      </Td>
                      <Td>
                        {isPending ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => confirmDelete(year.id)}
                                disabled={deleteYearMutation.isPending}
                                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {deleteYearMutation.isPending ? 'Deleting…' : 'Yes, delete'}
                              </button>
                              <button
                                onClick={cancelDelete}
                                className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-black text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                            {deleteError && (
                              <p className="flex items-start gap-1 text-[11px] font-semibold leading-tight text-red-600">
                                <AlertTriangle className="mt-px h-3 w-3 shrink-0" />{deleteError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            onClick={isCurrent ? undefined : () => startDelete(year.id)}
                            disabled={isCurrent}
                            title={isCurrent ? 'Cannot delete the current academic year — set another year as current first' : 'Delete this year'}
                            className={`rounded-lg p-1.5 transition-colors ${isCurrent ? 'cursor-not-allowed text-slate-300' : 'text-slate-400 hover:bg-red-50 hover:text-red-600'}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminFormSection>
    </AdminShell>
  );
}

// ─── Terms ────────────────────────────────────────────────────────────────────

export function TermsPage() {
  const { data: apiYears = [] } = useAcademicYears();
  const { data: apiTerms = [] } = useTerms();
  const createTermMutation = useCreateTermMutation();
  const deleteTermMutation = useDeleteTermMutation();

  const currentYear = (apiYears as any[]).find((y: any) => y.isCurrent === true || y.isActive === true)
    ?? (apiYears as any[])[0];

  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', academicYearId: '' });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (currentYear && !form.academicYearId) {
      setForm((f) => ({ ...f, academicYearId: String(currentYear.id) }));
    }
  }, [currentYear?.id]);

  const yearOptions = (apiYears as any[]).map((y: any) => ({ value: String(y.id), label: String(y.name ?? y.year) }));

  const submit = () => {
    if (!form.name || !form.startDate || !form.endDate || !form.academicYearId) {
      toast('All fields are required.', 'warning'); return;
    }
    createTermMutation.mutate(
      buildCreateTermPayload(form),
      {
        onSuccess: () => { toast('Term created.', 'success'); setForm((f) => ({ ...f, name: '', startDate: '', endDate: '' })); },
        onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to create term.', 'error'),
      },
    );
  };

  const startDelete = (id: string) => { setPendingDeleteId(id); setDeleteError(null); };
  const cancelDelete = () => { setPendingDeleteId(null); setDeleteError(null); };
  const confirmDelete = (id: string) => {
    deleteTermMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteId(null); setDeleteError(null); toast('Term deleted.', 'success'); },
      onError: (e: any) => setDeleteError(e?.response?.data?.message ?? 'Failed to delete term.'),
    });
  };

  const terms = (apiTerms as any[]).slice().sort((a: any, b: any) =>
    String(a.academicYearId).localeCompare(String(b.academicYearId)) ||
    String(a.startDate ?? '').localeCompare(String(b.startDate ?? '')));

  const yearName = (yearId: string) => {
    const y = (apiYears as any[]).find((y: any) => String(y.id) === String(yearId));
    return y ? String(y.name ?? y.year) : '—';
  };

  return (
    <AdminShell title="Terms" eyebrow="Academic Setup">
      <AdminFormSection title="Create Term" subtitle="Add a term to an academic year.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Term Name" value={form.name} placeholder="e.g. Term 1"
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <SelectField label="Academic Year" value={form.academicYearId}
            onChange={(v) => setForm((f) => ({ ...f, academicYearId: v }))}
            options={yearOptions.length ? yearOptions : [{ value: '', label: 'No years yet' }]} />
          <Field label="Start Date" type="date" value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
          <Field label="End Date" type="date" value={form.endDate}
            onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
        </div>
        <div className="mt-4">
          <Button className="rounded-xl bg-[#4338CA]" loading={createTermMutation.isPending} onClick={submit}>
            Create Term
          </Button>
        </div>
      </AdminFormSection>

      <AdminFormSection title="All Terms" subtitle={`${terms.length} term${terms.length !== 1 ? 's' : ''} across all years`}>
        {terms.length === 0 ? (
          <p className="py-4 text-sm font-semibold text-slate-500">No terms yet. Create one above.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1E1B4B] text-[11px] font-black uppercase tracking-widest text-white">
                <tr>
                  {['Term', 'Academic Year', 'Start Date', 'End Date', 'Status', ''].map((h) => (
                    <th key={h} className="px-5 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {terms.map((term: any) => {
                  const now = new Date();
                  const start = term.startDate ? new Date(term.startDate) : null;
                  const end = term.endDate ? new Date(term.endDate) : null;
                  const isCurrent = term.isCurrent === true;
                  const status = isCurrent ? 'Active'
                    : !start ? 'Unknown'
                    : now < start ? 'Upcoming'
                    : end && now > end ? 'Ended'
                    : 'Active';
                  const statusTone = status === 'Active' ? 'emerald' : status === 'Upcoming' ? 'sky' : 'slate';
                  const isPending = pendingDeleteId === term.id;
                  return (
                    <tr key={term.id} className={isPending ? 'bg-red-50' : 'hover:bg-slate-50'}>
                      <Td><span className="font-black text-slate-900">{term.name}</span></Td>
                      <Td>{yearName(term.academicYearId)}</Td>
                      <Td>{start ? start.toLocaleDateString() : '—'}</Td>
                      <Td>{end ? end.toLocaleDateString() : '—'}</Td>
                      <Td><Badge tone={statusTone as any}>{status}</Badge></Td>
                      <Td>
                        {isPending ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => confirmDelete(term.id)}
                                disabled={deleteTermMutation.isPending}
                                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {deleteTermMutation.isPending ? 'Deleting…' : 'Yes, delete'}
                              </button>
                              <button
                                onClick={cancelDelete}
                                className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-black text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                            {deleteError && (
                              <p className="flex items-start gap-1 text-[11px] font-semibold leading-tight text-red-600">
                                <AlertTriangle className="mt-px h-3 w-3 shrink-0" />{deleteError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            onClick={isCurrent ? undefined : () => startDelete(term.id)}
                            disabled={isCurrent}
                            title={isCurrent ? 'Cannot delete the current term — set another term as current first' : 'Delete this term'}
                            className={`rounded-lg p-1.5 transition-colors ${isCurrent ? 'cursor-not-allowed text-slate-300' : 'text-slate-400 hover:bg-red-50 hover:text-red-600'}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminFormSection>
    </AdminShell>
  );
}

// ─── Class Subjects ───────────────────────────────────────────────────────────

export function ClassSubjectsPage() {
  const { classId: routeClassId } = useParams();
  const [searchParams] = useSearchParams();
  const teacherContextId = searchParams.get('teacherId') ?? '';
  const session = useAuthStore((state) => state.session);
  const activeSchool = useSchoolStore((state) => state.activeSchool);
  const currentUser = session?.user as any;
  const isHodUser = String(currentUser?.role ?? '').toUpperCase() === 'HOD' || String(currentUser?.role ?? '').toUpperCase() === 'HEAD_OF_DEPARTMENT';
  const { data: myDept } = useDepartmentByUser(isHodUser ? currentUser?.id : undefined);
  const { data: apiClasses = [] as typeof adminClasses, isLoading: classesLoading } = useAdminClasses() as unknown as { data: typeof adminClasses; isLoading: boolean };
  const { data: apiSubjects = [] as typeof adminSubjects } = useAdminSubjects() as unknown as { data: typeof adminSubjects };
  const { data: apiTeachingStaff = [] } = useTeachingStaff() as unknown as { data: Array<any> };
  const { data: apiYears = [] } = useAcademicYears();
  const { data: apiClassSubjects = [] } = useClassSubjects();
  const assignMutation = useAssignSubjectToClassMutation();
  const unassignMutation = useUnassignSubjectFromClassMutation();
  const updateMutation = useUpdateClassSubjectMutation();
  const [selectedClassId, setSelectedClassId] = useState(routeClassId ?? '');
  const [pendingUnassignId, setPendingUnassignId] = useState<string | null>(null);
  const [assignSubjectId, setAssignSubjectId] = useState('');
  const [assignTeacherId, setAssignTeacherId] = useState('');

  useEffect(() => {
    setSelectedClassId(routeClassId ?? '');
    setAssignSubjectId('');
    setAssignTeacherId('');
  }, [routeClassId]);

  const scopedClasses = activeSchool
    ? (apiClasses as any[]).filter((klass: any) => String(klass.schoolId ?? '') === String(activeSchool.id))
    : [];
  const sortedClasses = scopedClasses.slice().sort((a: any, b: any) =>
    String(a.name ?? '').localeCompare(String(b.name ?? '')));
  const classOptions = sortedClasses.map((c: any) => ({
    value: String(c.id), label: formatClassLabel(c.name, c.stream, ' — '),
  }));

  const selectedClass = scopedClasses.find((c: any) => String(c.id) === selectedClassId);
  const currentYear = (apiYears as any[]).find((y: any) => y.isCurrent) ?? (apiYears as any[])[0];
  const selectedAcademicYearId = String((selectedClass as any)?.academicYearId ?? (currentYear as any)?.id ?? '');
  const selectedAcademicYear = (apiYears as Array<{ id: string; name?: string; year?: string | number }>).find((year) => String(year.id) === selectedAcademicYearId);
  const teacherOptions = (apiTeachingStaff as any[])
    .sort((a: any, b: any) => String(a.name ?? '').localeCompare(String(b.name ?? '')))
    .map((user: any) => {
      const departmentNames = new Set<string>();
      (apiClassSubjects as any[])
        .filter((item: any) => item.isActive !== false && String(item.teacherId) === String(user.id))
        .forEach((item: any) => {
          const subject = (apiSubjects as any[]).find((s: any) => String(s.id) === String(item.subjectId));
          const dept = String(subject?.department ?? '').trim();
          if (dept) departmentNames.add(dept);
        });
      const departments = Array.from(departmentNames);
      return {
        value: String(user.id),
        label: `${String(user.name ?? user.email)}${user.email ? ` — ${String(user.email)}` : ''}${departments.length ? ` (${departments.join(', ')})` : ''}`,
        departments,
      };
    });

  useEffect(() => {
    if (!classesLoading && selectedClassId && !scopedClasses.some((klass: any) => String(klass.id) === selectedClassId)) {
      setSelectedClassId('');
      setAssignSubjectId('');
      setAssignTeacherId('');
    }
  }, [activeSchool?.id, selectedClassId, scopedClasses, classesLoading]);

  useEffect(() => {
    if (teacherContextId && apiTeachingStaff.some((user) => String(user.id) === teacherContextId) && assignTeacherId !== teacherContextId) {
      setAssignTeacherId(teacherContextId);
    }
  }, [teacherContextId, apiTeachingStaff, assignTeacherId]);

  const teacherContext = apiTeachingStaff.find((user) => String(user.id) === teacherContextId);

  const allStageSubjects = selectedClass
    ? (apiSubjects as any[]).filter((s: any) => {
        const sStage = String(s.stage ?? s.educationStage ?? '').replace('-', '_').toUpperCase();
        const cStage = String(selectedClass.stage ?? selectedClass.educationStage ?? '').replace('-', '_').toUpperCase();
        const sameStage = sStage === cStage;
        const sameDepartment = !isHodUser || !((myDept as any)?.id) || String(s.departmentId ?? '') === String((myDept as any).id);
        return sameStage && sameDepartment;
      })
    : [];

  const activeAssignments = (apiClassSubjects as any[]).filter((item: any) =>
    String(item.classId) === selectedClassId &&
    String(item.academicYearId) === selectedAcademicYearId &&
    item.isActive !== false,
  );
  const assignedIds = activeAssignments.map((item: any) => String(item.subjectId));

  const classSubjects = activeAssignments.map((assignment: any) => {
    const subject = allStageSubjects.find((s: any) => String(s.id) === String(assignment.subjectId));
    const teacher = (apiTeachingStaff as any[]).find((user: any) => String(user.id) === String(assignment.teacherId));
    return { ...assignment, subject, teacher };
  });
  const unassignedSubjects = allStageSubjects.filter((s: any) => !assignedIds.includes(String(s.id)));

  const handleUnassign = (assignmentId: string) => {
    if (!selectedClassId) return;
    unassignMutation.mutate({ id: assignmentId }, {
      onSuccess: () => { toast('Subject unassigned', 'warning'); setPendingUnassignId(null); },
      onError: () => { toast('Failed to unassign subject', 'error'); setPendingUnassignId(null); },
    });
  };

  const handleAssign = () => {
    if (!activeSchool) {
      toast('Select the class school in the top bar before assigning a teacher.', 'warning');
      return;
    }
    if (!selectedClass || !selectedAcademicYearId || !assignSubjectId || !assignTeacherId) return;
    assignMutation.mutate({
      classId: selectedClassId,
      subjectId: assignSubjectId,
      academicYearId: selectedAcademicYearId,
      teacherId: assignTeacherId,
      educationStage: String((selectedClass as any).educationStage ?? (selectedClass as any).stage ?? '').replace('-', '_').toUpperCase(),
      classLevel: Number((selectedClass as any).level ?? (selectedClass as any).classLevel ?? 0) || undefined,
      isActive: true,
    }, {
      onSuccess: () => { toast('Subject assigned', 'success'); setAssignSubjectId(''); setAssignTeacherId(''); },
      onError: () => toast('Failed to assign subject', 'error'),
    });
  };

  return (
    <AdminShell title={selectedClass && routeClassId ? `${selectedClass.name} · Subjects & Teachers` : 'Teaching Assignments'} eyebrow={routeClassId ? 'Class Workspace' : 'Academic Setup'}>
      {routeClassId && selectedClass && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <NavLink to="/admin/classes" className="text-sm font-black text-[#4338CA] hover:underline">← Classes</NavLink>
          <span className="text-slate-300">/</span>
          <NavLink to={`/admin/classes/${routeClassId}`} className="text-sm font-black text-[#4338CA] hover:underline">Class overview</NavLink>
          <NavLink to={`/admin/classes/${routeClassId}/students`} className="text-sm font-black text-[#4338CA] hover:underline">Student roster</NavLink>
        </div>
      )}
      {teacherContext && !routeClassId && (
        <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900">
          Assigning classes/subjects for <span className="font-black">{teacherContext.name}</span>. Choose a class to review its current assignments or assign this teacher to another subject.
        </div>
      )}
      {teacherContextId && !teacherContext && !routeClassId && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          This teacher is not available for assignment in the selected school. Check the school context and account status, or choose an active teacher.
        </div>
      )}
      <AdminFormSection title="Assign Subjects to Teachers" subtitle="Select a class, then assign each subject to any active teacher in the selected school. Reassign a subject at any time.">
        {!activeSchool ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900">
            Select a school in the top bar to manage its teaching assignments. This keeps classes and teachers in the same school.
          </div>
        ) : (
          <>
        <div className="max-w-sm">
          <SelectField
            label="Select Class"
            value={selectedClassId}
            onChange={setSelectedClassId}
            options={classOptions.length ? [{ value: '', label: 'Choose a class…' }, ...classOptions] : [{ value: '', label: 'No classes yet' }]}
          />
        </div>
        {selectedClassId && selectedClass && (
          <div className="mt-5 space-y-5">
            <div className="flex items-center gap-3">
              <p className="font-black text-slate-900">{formatClassLabel(selectedClass.name, selectedClass.stream, ' — ')}</p>
              <Badge tone={selectedClass.stage === 'Primary' ? 'emerald' : selectedClass.stage === 'A-Level' ? 'amber' : 'blue'}>
                {String(selectedClass.stage ?? selectedClass.educationStage ?? '')}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-slate-500">
              {[activeSchool?.name, selectedAcademicYear?.name ?? selectedAcademicYear?.year, (selectedClass as any).combinationCode]
                .filter(Boolean).join(' · ')}
            </p>

            {/* Assigned subjects table */}
            {classSubjects.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-6 text-center">
                <p className="text-sm font-semibold text-slate-500">No subjects assigned to this class yet.</p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#1E1B4B] text-[11px] font-black uppercase tracking-widest text-white">
                    <tr>
                      {['Subject', 'Code', 'Teacher', 'Stage', ''].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classSubjects.map((assignment: any) => {
                      const s = assignment.subject ?? assignment;
                      return (
                      <React.Fragment key={assignment.id}>
                        <tr className="hover:bg-slate-50">
                          <Td><span className="font-black text-slate-900">{s.name ?? assignment.subjectName}</span></Td>
                          <Td><span className="font-mono text-xs font-black text-[#4338CA]">{s.code ?? assignment.subjectCode ?? '—'}</span></Td>
                          <Td>
                            <select
                              value={assignment.teacherId}
                              onChange={(e) => updateMutation.mutate({ id: assignment.id, payload: { teacherId: e.target.value } }, {
                                onSuccess: () => toast('Teacher updated', 'success'),
                                onError: () => toast('Failed to update teacher', 'error'),
                              })}
                              className="min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#4338CA]"
                            >
                              {teacherOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                          </Td>
                          <Td><Badge tone="blue">{String(s.stage ?? s.educationStage ?? assignment.educationStage ?? '—')}</Badge></Td>
                          <Td>
                            {pendingUnassignId === assignment.id ? (
                              <span className="flex items-center gap-2">
                                <button
                                  onClick={() => handleUnassign(assignment.id)}
                                  disabled={unassignMutation.isPending}
                                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-40"
                                >
                                  {unassignMutation.isPending ? 'Removing…' : 'Yes, remove'}
                                </button>
                                <button onClick={() => setPendingUnassignId(null)} className="rounded-lg border px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                              </span>
                            ) : (
                              <button
                                onClick={() => setPendingUnassignId(assignment.id)}
                                className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-black text-rose-600 hover:bg-rose-50"
                              >
                                Unassign
                              </button>
                            )}
                          </Td>
                        </tr>
                      </React.Fragment>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Assign new subject */}
            {unassignedSubjects.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="mb-3 font-black text-slate-800">Assign a Teacher to a Class Subject</p>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <SelectField
                      label="Subject"
                      value={assignSubjectId}
                      onChange={setAssignSubjectId}
                      options={[{ value: '', label: 'Choose subject…' }, ...unassignedSubjects.map((s: any) => ({ value: String(s.id), label: `${String(s.name)} (${String(s.code ?? '')})` }))]}
                    />
                  </div>
                  <div className="flex-1 min-w-[240px]">
                    <SelectField
                      label="Teacher"
                      value={assignTeacherId}
                      onChange={setAssignTeacherId}
                      options={teacherOptions.length ? [{ value: '', label: 'Choose teacher…' }, ...teacherOptions] : [{ value: '', label: 'Create a teacher first' }]}
                    />
                  </div>
                  <Button
                    className="rounded-xl bg-[#4338CA]"
                    disabled={!assignSubjectId || !assignTeacherId || !selectedAcademicYearId}
                    loading={assignMutation.isPending}
                    onClick={handleAssign}
                  >
                    <Plus className="h-4 w-4" /> Assign
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
        {!selectedClassId && (
          <p className="mt-4 text-sm font-semibold text-slate-400">Select a class above to manage its subjects.</p>
        )}
          </>
        )}
      </AdminFormSection>
      <AdminFormSection title="Manage All Subjects" subtitle="To add or remove subjects globally, go to Subject Management.">
        <NavLink to="/admin/subjects">
          <Button className="rounded-xl bg-[#4338CA]">Open Subject Management →</Button>
        </NavLink>
      </AdminFormSection>
    </AdminShell>
  );
}

// â"€â"€â"€ Classes â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

/**
 * Normalise a subject-combination's subjects field.
 * Mock data sends a plain string; the real API sends an array of enrollment
 * objects: { id, combinationId, subjectId, isPrincipal, subjectRole,
 *            displayOrder, subject: { id, name, code, shortCode } }
 */
function combSubjectsLabel(subjects: unknown): string {
  if (typeof subjects === 'string') return subjects;
  if (!Array.isArray(subjects)) return '';
  return (subjects as Array<Record<string, unknown>>)
    .map((s) => {
      const sub = s.subject as Record<string, unknown> | undefined;
      return (sub?.name ?? sub?.shortCode ?? s.subjectId ?? '') as string;
    })
    .filter(Boolean)
    .join(', ');
}

/** Same as above but only principal subjects (isPrincipal === true). */
function combPrincipalLabel(subjects: unknown): string {
  if (typeof subjects === 'string') return subjects;
  if (!Array.isArray(subjects)) return '';
  return (subjects as Array<Record<string, unknown>>)
    .filter((s) => s.isPrincipal)
    .map((s) => {
      const sub = s.subject as Record<string, unknown> | undefined;
      return (sub?.name ?? sub?.shortCode ?? s.subjectId ?? '') as string;
    })
    .filter(Boolean)
    .join(', ');
}

type ClassWizardState = {
  educationStage: 'NURSERY' | 'PRIMARY' | 'O_LEVEL' | 'A_LEVEL';
  level: string;
  stream: string;
  academicYearId: string;
  classTeacherId: string;
  capacity: string;
  curriculumCode: string;
};

const EDUCATION_STAGE_OPTIONS = [
  { value: 'NURSERY', label: 'Nursery' },
  { value: 'PRIMARY', label: 'Primary' },
  { value: 'O_LEVEL', label: 'O-Level' },
  { value: 'A_LEVEL', label: 'A-Level' },
];

function stageLabel(value: unknown): string {
  const key = String(value ?? '').replace('-', '_').toUpperCase();
  return EDUCATION_STAGE_OPTIONS.find((item) => item.value === key)?.label || String(value ?? '—');
}

function stageTone(value: unknown): 'emerald' | 'amber' | 'blue' | 'sky' | 'slate' {
  const key = String(value ?? '').replace('-', '_').toUpperCase();
  if (key === 'PRIMARY') return 'emerald';
  if (key === 'A_LEVEL') return 'amber';
  if (key === 'O_LEVEL') return 'blue';
  if (key === 'NURSERY') return 'sky';
  return 'slate';
}

const STANDARD_STREAM_OPTIONS = [
  { value: 'A', label: 'Stream A' },
  { value: 'B', label: 'Stream B' },
  { value: 'C', label: 'Stream C' },
  { value: 'D', label: 'Stream D' },
];

type UniversalLevelKey =
  | 'BABY_CLASS' | 'KG_1' | 'KG_2'
  | 'STANDARD_1' | 'STANDARD_2' | 'STANDARD_3' | 'STANDARD_4' | 'STANDARD_5' | 'STANDARD_6' | 'STANDARD_7'
  | 'FORM_1' | 'FORM_2' | 'FORM_3' | 'FORM_4' | 'FORM_5' | 'FORM_6';

type UniversalProgressionRule = {
  from: UniversalLevelKey;
  to?: UniversalLevelKey;
  transitionType: 'PROMOTION' | 'CROSS_STAGE' | 'GRADUATION';
  label: string;
};

type GeneratedPathway = {
  key: string;
  fromClass: any;
  toClass?: any;
  transitionType: 'PROMOTION' | 'CROSS_STAGE' | 'GRADUATION';
  ruleLabel: string;
  status: 'READY' | 'MISSING_TARGET' | 'GRADUATION';
  note: string;
};

const UNIVERSAL_PROGRESSION_RULES: UniversalProgressionRule[] = [
  { from: 'BABY_CLASS', to: 'KG_1', transitionType: 'PROMOTION', label: 'Baby Class to KG 1' },
  { from: 'KG_1', to: 'KG_2', transitionType: 'PROMOTION', label: 'KG 1 to KG 2' },
  { from: 'KG_2', to: 'STANDARD_1', transitionType: 'CROSS_STAGE', label: 'KG 2 to Standard 1' },
  { from: 'STANDARD_1', to: 'STANDARD_2', transitionType: 'PROMOTION', label: 'Standard 1 to Standard 2' },
  { from: 'STANDARD_2', to: 'STANDARD_3', transitionType: 'PROMOTION', label: 'Standard 2 to Standard 3' },
  { from: 'STANDARD_3', to: 'STANDARD_4', transitionType: 'PROMOTION', label: 'Standard 3 to Standard 4' },
  { from: 'STANDARD_4', to: 'STANDARD_5', transitionType: 'PROMOTION', label: 'Standard 4 to Standard 5' },
  { from: 'STANDARD_5', to: 'STANDARD_6', transitionType: 'PROMOTION', label: 'Standard 5 to Standard 6' },
  { from: 'STANDARD_6', to: 'STANDARD_7', transitionType: 'PROMOTION', label: 'Standard 6 to Standard 7' },
  { from: 'STANDARD_7', to: 'FORM_1', transitionType: 'CROSS_STAGE', label: 'Standard 7 to Form 1' },
  { from: 'FORM_1', to: 'FORM_2', transitionType: 'PROMOTION', label: 'Form 1 to Form 2' },
  { from: 'FORM_2', to: 'FORM_3', transitionType: 'PROMOTION', label: 'Form 2 to Form 3' },
  { from: 'FORM_3', to: 'FORM_4', transitionType: 'PROMOTION', label: 'Form 3 to Form 4' },
  { from: 'FORM_4', to: 'FORM_5', transitionType: 'CROSS_STAGE', label: 'Form 4 to Form 5 A-Level placement' },
  { from: 'FORM_5', to: 'FORM_6', transitionType: 'PROMOTION', label: 'Form 5 to Form 6' },
  { from: 'FORM_6', transitionType: 'GRADUATION', label: 'Form 6 graduation' },
];

function universalLevelKey(cls: any): UniversalLevelKey | null {
  const name = String(cls.name ?? '').toLowerCase();
  const stage = String(cls.educationStage ?? cls.stage ?? '').replace('-', '_').toUpperCase();
  const curriculum = String(cls.curriculumCode ?? cls.curriculum ?? '').toUpperCase();
  const level = Number(cls.level ?? cls.numericLevel);
  if (stage === 'NURSERY') {
    if (level === 1) return 'BABY_CLASS';
    if (level === 2) return 'KG_1';
    if (level === 3) return 'KG_2';
  }
  if (name.includes('baby class')) return 'BABY_CLASS';
  if (/\bkg\s*1\b/.test(name)) return 'KG_1';
  if (/\bkg\s*2\b/.test(name)) return 'KG_2';
  if (stage === 'PRIMARY' && level >= 1 && level <= 7) return `STANDARD_${level}` as UniversalLevelKey;
  if (stage === 'O_LEVEL' && level >= 1 && level <= 4) return `FORM_${level}` as UniversalLevelKey;
  if (stage === 'A_LEVEL' && (level === 5 || level === 6)) return `FORM_${level}` as UniversalLevelKey;
  return null;
}

function classStream(cls: any): string {
  return String(cls.stream ?? '').trim().toUpperCase();
}

function classSortValue(cls: any): number {
  const rawSortOrder = cls.sortOrder;
  const sortOrder = rawSortOrder === null || rawSortOrder === undefined || rawSortOrder === '' ? Number.NaN : Number(rawSortOrder);
  const level = Number(cls.level ?? cls.numericLevel ?? 0);
  return Number.isFinite(sortOrder) ? sortOrder : 999 + (Number.isFinite(level) ? level : 0);
}

function findTargetClass(classes: any[], source: any, targetKey: UniversalLevelKey | undefined): any | undefined {
  if (!targetKey) return undefined;
  const candidates = classes
    .filter((cls) => universalLevelKey(cls) === targetKey)
    .sort((a, b) => classSortValue(a) - classSortValue(b) || String(a.name).localeCompare(String(b.name)));
  if (!candidates.length) return undefined;
  const sameStream = candidates.find((cls) => classStream(cls) && classStream(cls) === classStream(source));
  if (sameStream) return sameStream;
  const streamA = candidates.find((cls) => classStream(cls) === 'A');
  return streamA ?? candidates[0];
}

function generateUniversalPathways(classes: any[], academicYearId: string): GeneratedPathway[] {
  const yearClasses = classes.filter((cls) => String(cls.academicYearId ?? '') === academicYearId || !cls.academicYearId);
  return UNIVERSAL_PROGRESSION_RULES.flatMap((rule) => {
    const sources = yearClasses
      .filter((cls) => universalLevelKey(cls) === rule.from)
      .sort((a, b) => classSortValue(a) - classSortValue(b) || classStream(a).localeCompare(classStream(b)));
    return sources.map((fromClass) => {
      const toClass = findTargetClass(yearClasses, fromClass, rule.to);
      const status = rule.transitionType === 'GRADUATION' ? 'GRADUATION' : toClass ? 'READY' : 'MISSING_TARGET';
      return {
        key: `${fromClass.id}-${rule.from}-${rule.to ?? 'END'}`,
        fromClass,
        toClass,
        transitionType: rule.transitionType,
        ruleLabel: rule.label,
        status,
        note: `Universal progression: ${rule.label}`,
      };
    });
  });
}

const STAGE_LEVEL_OPTIONS = {
  NURSERY: [{ value: '1', label: 'Baby Class' }, { value: '2', label: 'KG 1' }, { value: '3', label: 'KG 2' }],
  PRIMARY: Array.from({ length: 7 }, (_, i) => ({ value: String(i + 1), label: `Class ${i + 1}` })),
  O_LEVEL: Array.from({ length: 4 }, (_, i) => ({ value: String(i + 1), label: `Form ${i + 1}` })),
  A_LEVEL: [
    { value: '5', label: 'Form 5' },
    { value: '6', label: 'Form 6' },
  ],
};

function curriculumForStage(stage: ClassWizardState['educationStage']) {
  if (stage === 'NURSERY') return 'NURSERY';
  if (stage === 'PRIMARY') return 'NECTA_PRIMARY';
  if (stage === 'A_LEVEL') return 'NECTA_ALEVEL';
  return 'NECTA_OLEVEL';
}

function displayNameForClass(stage: ClassWizardState['educationStage'], level: string, stream: string) {
  if (stage === 'NURSERY') {
    const nurseryName = ({ '1': 'Baby Class', '2': 'KG 1', '3': 'KG 2' } as Record<string, string>)[level] ?? 'Nursery';
    return `${nurseryName}${stream ? ` ${stream}` : ''}`.trim();
  }
  if (stage === 'PRIMARY') return `Class ${level}${stream ? ` ${stream}` : ''}`.trim();
  if (stage === 'A_LEVEL') return `Form ${level} ${stream}`;
  return `Form ${level}${stream ? ` ${stream}` : ''}`.trim();
}

function isTerminalClass(stage: ClassWizardState['educationStage'], level: string) {
  return (stage === 'PRIMARY' && level === '7')
    || (stage === 'O_LEVEL' && level === '4')
    || (stage === 'A_LEVEL' && level === '6');
}

export function ClassesPage() {
  const { data: apiClasses = [] as typeof adminClasses, isLoading: classesLoading, isError: classesError, refetch: refetchClasses } = useAdminClasses() as unknown as {
    data: typeof adminClasses; isLoading: boolean; isError: boolean; refetch: () => void;
  };
  const { data: apiPathways = [] as typeof classPathways } = useClassPathways() as unknown as { data: typeof classPathways };
  const { data: apiCombinations = [] as typeof subjectCombinations } = useSubjectCombinations() as unknown as { data: typeof subjectCombinations };
  const { data: apiSubjects = [] as typeof adminSubjects } = useAdminSubjects() as unknown as { data: typeof adminSubjects };
  const { data: apiUsers = [] as typeof adminUsers } = useAdminUsers() as unknown as { data: typeof adminUsers };
  const { data: academicYears = [] } = useAcademicYears();
  const createClassMutation = useCreateClassMutation();
  const updateClassMutation = useUpdateClassMutation();
  const deleteClassMutation = useDeleteClassMutation();
  const createClassPathwayMutation = useCreateClassPathwayMutation();
  const createCombinationMutation = useCreateCombinationMutation();
  const deleteCombinationMutation = useDeleteCombinationMutation();
  const seedCombinationsMutation = useSeedPredefinedCombinationsMutation();
  const [editingPathwayId, setEditingPathwayId] = useState<string | null>(null);
  const [pathwayEdits, setPathwayEdits] = useState<Record<string, { toClassId: string; transitionType: string; note: string }>>({});
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classEditForm, setClassEditForm] = useState<{ stream: string; capacity: string; classTeacherId: string }>({ stream: '', capacity: '', classTeacherId: '' });
  const [pendingDeleteClassId, setPendingDeleteClassId] = useState<string | null>(null);
  const [deleteClassError, setDeleteClassError] = useState<string | null>(null);
  const [showClassWizard, setShowClassWizard] = useState(false);
  const [classSearch, setClassSearch] = useState('');

  // â"€â"€ Streams (O-Level / Primary): frontend-only custom labels â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const [customStreams, setCustomStreams] = useState<string[]>([]);
  const [newStreamInput, setNewStreamInput] = useState('');

  const addCustomStream = () => {
    const val = newStreamInput.trim().toUpperCase();
    if (!val) return;
    if ([...STANDARD_STREAM_OPTIONS.map((o) => o.value), ...customStreams].includes(val)) {
      toast(`Stream "${val}" already exists.`, 'warning');
      return;
    }
    setCustomStreams((prev) => [...prev, val]);
    setNewStreamInput('');
  };

  // â"€â"€ A-Level combinations form â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const [comboCode, setComboCode] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [principalIds, setPrincipalIds] = useState<string[]>([]);
  const [subjectSearch, setSubjectSearch] = useState('');

  const uniqueSubjects = Array.from(
    new Map((apiSubjects as any[]).map((subject: any) => [String(subject.id), subject])).values(),
  );
  const aLevelSubjects = uniqueSubjects.filter((subject: any) => {
    const stage = String(subject.stage ?? subject.educationStage ?? '').replace('-', '_').toUpperCase();
    return stage === 'A_LEVEL';
  });
  const isCompulsorySubsidiarySubject = (subject: any) => {
    const name = String(subject?.name ?? '').toLowerCase();
    const code = String(subject?.code ?? '').toLowerCase();
    return name.includes('general studies') || name.includes('general paper') || ['gs', 'gp'].includes(code);
  };
  const compulsorySubsidiary = aLevelSubjects.find(isCompulsorySubsidiarySubject);

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) => {
      if (prev.includes(id)) {
        setPrincipalIds((p) => p.filter((x) => x !== id));
        return prev.filter((x) => x !== id);
      }
      const subject = aLevelSubjects.find((s: any) => String(s.id) === id);
      if (subject && !isCompulsorySubsidiarySubject(subject)) {
        setPrincipalIds((p) => Array.from(new Set([...p, id])));
      }
      return [...prev, id];
    });
  };
  const togglePrincipal = (id: string) =>
    setPrincipalIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const selectedSubjects = aLevelSubjects.filter((s: any) => selectedSubjectIds.includes(String(s.id)));
  const visibleSelectedSubjects = selectedSubjects.filter((s: any) => !isCompulsorySubsidiarySubject(s));
  const autoComboName = visibleSelectedSubjects.map((s: any) => s.name).join(', ');

  const submitCombination = () => {
    const code = comboCode.trim().toUpperCase();
    const academicYearId = classForm.academicYearId || String(currentYear?.id ?? '');
    if (!code) { toast('Combination code is required (e.g. PCM)', 'warning'); return; }
    if (!visibleSelectedSubjects.length) { toast('Select at least one A-Level principal subject for this combination.', 'warning'); return; }
    if (!academicYearId) { toast('Select an Academic Year in the Class Wizard above first.', 'warning'); return; }
    const duplicate = apiCombinations.some((combo: any) =>
      String(combo.code ?? '').toUpperCase() === code &&
      String(combo.academicYearId ?? '') === academicYearId,
    );
    if (duplicate) {
      toast(`Combination ${code} already exists for this academic year.`, 'warning');
      return;
    }
    const payloadSubjectIds = Array.from(new Set([
      ...selectedSubjectIds,
      ...(compulsorySubsidiary ? [String(compulsorySubsidiary.id)] : []),
    ]));
    const subjects = payloadSubjectIds.map((sid, i) => ({
      subjectId: sid,
      subjectRole: compulsorySubsidiary && sid === String(compulsorySubsidiary.id)
        ? 'COMPULSORY_SUBSIDIARY'
        : principalIds.includes(sid) ? 'PRINCIPAL' : 'SUBSIDIARY',
      displayOrder: i + 1,
    }));
    const principalCount = subjects.filter((subject) => subject.subjectRole === 'PRINCIPAL').length;
    if (principalCount < 3) {
      toast('Mark at least three A-Level subjects as Principal (P).', 'warning');
      return;
    }
    if (!subjects.some((subject) => subject.subjectRole === 'COMPULSORY_SUBSIDIARY')) {
      toast('Add General Studies as an A-Level subject first; it is required as the compulsory subsidiary.', 'warning');
      return;
    }
    createCombinationMutation.mutate(
      { code, name: autoComboName || code, educationStage: 'A_LEVEL', academicYearId, subjects },
      {
        onSuccess: () => {
          toast(`Combination ${code} created successfully.`, 'success');
          setComboCode('');
          setSelectedSubjectIds([]);
          setPrincipalIds([]);
          setSubjectSearch('');
        },
        onError: (err: unknown) => {
          const message = err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : err instanceof Error
              ? err.message
              : 'Failed to create combination';
          toast(message, 'error');
        },
      },
    );
  };

  const teacherOptions = apiUsers
    .filter((user) => ['TEACHER', 'HEAD_OF_DEPARTMENT', 'HOD'].includes(String(user.role)))
    .map((user) => ({ value: user.id, label: `${user.name} - ${user.linked || user.role}` }));
  const currentYear = (academicYears as any[]).find((year) => year.isCurrent) ?? (academicYears as any[])[0];
  const yearOptions = (academicYears as any[]).map((year) => ({ value: String(year.id), label: String(year.name ?? year.year ?? year.id) }));
  const combinationOptions = apiCombinations.map((combo: any) => ({
    value: String(combo.code ?? combo.name ?? combo.id),
    label: `${String(combo.code ?? combo.name ?? combo.id)} - ${String(combo.name ?? combSubjectsLabel(combo.subjects) ?? 'A-Level combination')}`,
  }));
  const [classForm, setClassForm] = useState<ClassWizardState>({
    educationStage: 'O_LEVEL',
    level: '4',
    stream: 'A',
    academicYearId: String(currentYear?.id ?? ''),
    classTeacherId: teacherOptions[0]?.value ?? '',
    capacity: '40',
    curriculumCode: 'NECTA_OLEVEL',
  });
  const activeAcademicYearId = classForm.academicYearId || String(currentYear?.id ?? '');
  const universalPathways = activeAcademicYearId
    ? generateUniversalPathways(apiClasses as any[], activeAcademicYearId)
    : [];
  const readyUniversalPathways = universalPathways.filter((item) => item.status === 'READY' || item.status === 'GRADUATION');
  const missingUniversalPathways = universalPathways.filter((item) => item.status === 'MISSING_TARGET');
  const allStreamOptions = [
    ...STANDARD_STREAM_OPTIONS,
    ...customStreams.map((s) => ({ value: s, label: `Stream ${s}` })),
  ];
  const streamOptions = classForm.educationStage === 'A_LEVEL'
    ? (combinationOptions.length ? combinationOptions : [{ value: '', label: 'No combinations yet — add one below' }])
    : [{ value: '', label: 'No stream (single class)' }, ...allStreamOptions];
  const classOptions = apiClasses
    .slice()
    .sort((a: any, b: any) => classSortValue(a) - classSortValue(b) || String(a.name).localeCompare(String(b.name)))
    .map((item: any) => ({
      value: String(item.id),
      label: formatClassLabel(item.name, item.stream, ' - '),
    }));
  const transitionOptions = [
    { value: 'PROMOTION', label: 'Promotion' },
    { value: 'CROSS_STAGE', label: 'Cross-stage' },
    { value: 'GRADUATION', label: 'Graduation' },
  ];
  const className = displayNameForClass(classForm.educationStage, classForm.level, classForm.stream);
  const terminalYear = isTerminalClass(classForm.educationStage, classForm.level);

  useEffect(() => {
    setClassForm((current) => ({
      ...current,
      academicYearId: current.academicYearId || String(currentYear?.id ?? ''),
      classTeacherId: current.classTeacherId || teacherOptions[0]?.value || '',
    }));
  }, [currentYear?.id, teacherOptions[0]?.value]);

  const setClassValue = (key: keyof ClassWizardState) => (value: string) => {
    setClassForm((current) => {
      const next = { ...current, [key]: value };
      if (key === 'educationStage') {
        const stage = value as ClassWizardState['educationStage'];
        next.level = stage === 'A_LEVEL' ? '5' : '1';
        next.stream = stage === 'A_LEVEL' && combinationOptions[0]?.value ? combinationOptions[0].value : 'A';
        next.curriculumCode = curriculumForStage(stage);
      }
      return next;
    });
  };

  const setClassField = (key: keyof ClassWizardState) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setClassForm((current) => ({ ...current, [key]: event.target.value }));

  const startClassEdit = (item: any) => {
    setEditingClassId(String(item.id));
    setClassEditForm({ stream: String(item.stream ?? ''), capacity: String(item.students ?? item.capacity ?? '40'), classTeacherId: '' });
    setPendingDeleteClassId(null);
  };
  const cancelClassEdit = () => { setEditingClassId(null); };
  const saveClassEdit = (classId: string) => {
    updateClassMutation.mutate({ id: classId, payload: {
      stream: classEditForm.stream,
      capacity: classEditForm.capacity ? Number(classEditForm.capacity) : undefined,
      classTeacherId: classEditForm.classTeacherId || undefined,
    }}, {
      onSuccess: () => { setEditingClassId(null); toast('Class updated.', 'success'); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to update class.', 'error'),
    });
  };
  const startClassDelete = (id: string) => { setPendingDeleteClassId(id); setDeleteClassError(null); setEditingClassId(null); };
  const cancelClassDelete = () => { setPendingDeleteClassId(null); setDeleteClassError(null); };
  const confirmClassDelete = (id: string) => {
    deleteClassMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteClassId(null); setDeleteClassError(null); toast('Class deleted.', 'success'); },
      onError: (e: any) => setDeleteClassError(e?.response?.data?.message ?? 'Failed to delete class.'),
    });
  };

  const submitClass = () => {
    const academicYearId = classForm.academicYearId || String(currentYear?.id ?? '');
    const classTeacherId = classForm.classTeacherId || teacherOptions[0]?.value;
    if (!academicYearId) {
      toast('Create or select an academic year before creating a class.', 'warning');
      return;
    }
    if (!classTeacherId) {
      toast('Create or select a teacher before creating a class.', 'warning');
      return;
    }
    const duplicate = apiClasses.some((item: any) =>
      String(item.stage ?? item.educationStage).replace('-', '_').toUpperCase() === classForm.educationStage &&
      String(item.level ?? item.numericLevel) === classForm.level &&
      String(item.stream ?? '') === classForm.stream &&
      String(item.year ?? item.academicYearId ?? '') === academicYearId,
    );
    if (duplicate) {
      toast('A class with this stage, level, stream, and year already exists.', 'warning');
      return;
    }
    const isAlevel = classForm.educationStage === 'A_LEVEL';
    const matchedCombo = isAlevel
      ? (apiCombinations as any[]).find((c) => String(c.code ?? '').toUpperCase() === String(classForm.stream ?? '').toUpperCase())
      : undefined;
    createClassMutation.mutate({
      name: className,
      level: Number(classForm.level),
      stream: classForm.stream,
      educationStage: classForm.educationStage,
      curriculumCode: classForm.curriculumCode,
      // A-Level: attach the selected subject combination to the class.
      combinationCode: isAlevel ? String(classForm.stream ?? '').toUpperCase() : undefined,
      combinationId: matchedCombo ? String(matchedCombo.id) : undefined,
      terminalYear,
      academicYearId,
      classTeacherId,
      capacity: Number(classForm.capacity || 40),
    }, {
      onSuccess: () => toast(`${className} created successfully.`, 'success'),
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to create class', 'error'),
    });
  };

  const applyUniversalPathways = async () => {
    if (!activeAcademicYearId) {
      toast('Select an academic year before applying universal pathways.', 'warning');
      return;
    }
    if (!readyUniversalPathways.length) {
      toast('No valid universal pathway mappings were found for the selected year.', 'warning');
      return;
    }
    try {
      for (const item of readyUniversalPathways) {
        await createClassPathwayMutation.mutateAsync({
          fromClassId: item.fromClass.id,
          toClassId: item.transitionType === 'GRADUATION' ? null : item.toClass?.id,
          academicYearId: activeAcademicYearId,
          transitionType: item.transitionType,
          note: item.note,
        });
      }
      toast(`Applied ${readyUniversalPathways.length} universal pathway mapping${readyUniversalPathways.length !== 1 ? 's' : ''}.`, 'success');
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message)
        : error instanceof Error ? error.message : 'Failed to apply universal pathways';
      toast(message, 'error');
    }
  };

  const startPathwayEdit = (pathway: any) => {
    const id = String(pathway.id);
    setEditingPathwayId(id);
    setPathwayEdits((current) => ({
      ...current,
      [id]: {
        toClassId: String(pathway.toClassId ?? ''),
        transitionType: String(pathway.transitionType ?? pathway.type ?? 'PROMOTION').toUpperCase().replaceAll(' ', '_'),
        note: String(pathway.note ?? pathway.rule ?? ''),
      },
    }));
  };

  const updatePathwayEdit = (pathwayId: string, key: 'toClassId' | 'transitionType' | 'note', value: string) => {
    setPathwayEdits((current) => ({
      ...current,
      [pathwayId]: {
        toClassId: current[pathwayId]?.toClassId ?? '',
        transitionType: current[pathwayId]?.transitionType ?? 'PROMOTION',
        note: current[pathwayId]?.note ?? '',
        [key]: value,
      },
    }));
  };

  const savePathwayEdit = async (pathway: any) => {
    const id = String(pathway.id);
    const edit = pathwayEdits[id];
    const fromClassId = String(pathway.fromClassId ?? '');
    const academicYearId = String(pathway.academicYearId ?? activeAcademicYearId);
    if (!fromClassId || !academicYearId || !edit) {
      toast('This pathway is missing required class details.', 'error');
      return;
    }
    if (edit.transitionType !== 'GRADUATION' && !edit.toClassId) {
      toast('Select the target class, or set the transition type to Graduation.', 'warning');
      return;
    }
    try {
      await createClassPathwayMutation.mutateAsync({
        fromClassId,
        toClassId: edit.transitionType === 'GRADUATION' ? null : edit.toClassId,
        academicYearId,
        transitionType: edit.transitionType,
        note: edit.note || 'Manual pathway update',
      });
      toast('Pathway updated.', 'success');
      setEditingPathwayId(null);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Failed to update pathway', 'error');
    }
  };

  const byStage = apiClasses.reduce<Record<string, number>>((acc, item) => {
    acc[item.stage] = (acc[item.stage] ?? 0) + 1;
    return acc;
  }, {});
  const visibleClasses = apiClasses.filter((item) => {
    const query = classSearch.trim().toLowerCase();
    return !query || [item.name, item.stage, item.stream, item.teacher, item.pathway, item.curriculum]
      .some((value) => String(value ?? '').toLowerCase().includes(query));
  });

  return (
    <AdminShell title="Class Management" eyebrow="Classes, rosters, assigned subjects">
      <AdminMetricStrip items={[
        { label: 'Nursery Classes', value: String((byStage.NURSERY ?? 0) + (byStage.Nursery ?? 0)), detail: 'Baby Class, KG 1 and KG 2', tone: 'green' },
        { label: 'Primary Classes', value: String((byStage.PRIMARY ?? 0) + (byStage.Primary ?? 0)), detail: 'Class 1 to terminal primary', tone: 'green' },
        { label: 'O-Level Classes', value: String((byStage.O_LEVEL ?? 0) + (byStage['O-Level'] ?? 0)), detail: 'Form 1 to Form 4', tone: 'blue' },
        { label: 'A-Level Streams', value: String((byStage.A_LEVEL ?? 0) + (byStage['A-Level'] ?? 0)), detail: 'Form 5/6 combinations', tone: 'amber' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-black text-slate-900">Class directory</h2>
          <p className="mt-0.5 text-sm font-semibold text-slate-500">Open a class to manage its roster, assigned subjects, and teachers.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="rounded-xl" onClick={() => document.getElementById('manage-streams-combinations')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Manage streams &amp; combinations
          </Button>
          <Button className="rounded-xl bg-[#4338CA]" onClick={() => setShowClassWizard((visible) => !visible)}>
            <Plus className="h-4 w-4" /> {showClassWizard ? 'Close Class Setup' : 'Add Class'}
          </Button>
        </div>
      </div>
      <div className="mb-4 max-w-lg">
        <label htmlFor="class-directory-search" className="sr-only">Search classes</label>
        <input
          id="class-directory-search"
          value={classSearch}
          onChange={(event) => setClassSearch(event.target.value)}
          placeholder="Search class, stage, stream, teacher…"
          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-[#4338CA]"
        />
      </div>
      {showClassWizard && <AdminFormSection title="Class Setup Wizard" subtitle="Create Early Childhood, Primary, O-Level and A-Level classes for the selected academic year.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SelectField key={`stage-${classForm.educationStage}`} label="Education Stage" value={classForm.educationStage} onChange={setClassValue('educationStage')} options={EDUCATION_STAGE_OPTIONS} />
          <SelectField key={`level-${classForm.educationStage}-${classForm.level}`} label="Class/Form Level" value={classForm.level} onChange={setClassValue('level')} options={STAGE_LEVEL_OPTIONS[classForm.educationStage]} />
          <Field label="Display Name" value={className} readOnly />
          <SelectField key={`stream-${classForm.educationStage}-${classForm.stream}`} label="Stream or Combination" value={classForm.stream} onChange={setClassValue('stream')} options={streamOptions} />
          <SelectField key={`class-year-${classForm.academicYearId}`} label="Academic Year" value={classForm.academicYearId || String(currentYear?.id ?? '')} onChange={setClassValue('academicYearId')} options={yearOptions} />
          <SelectField key={`class-teacher-${classForm.classTeacherId}`} label="Class Teacher" value={classForm.classTeacherId || teacherOptions[0]?.value} onChange={setClassValue('classTeacherId')} options={teacherOptions.length ? teacherOptions : [{ value: '', label: 'Create a teacher first' }]} />
          <Field label="Capacity" value={classForm.capacity} onChange={setClassField('capacity')} type="number" />
          <SelectField key={`curriculum-${classForm.curriculumCode}`} label="Curriculum Code" value={classForm.curriculumCode} onChange={setClassValue('curriculumCode')} options={[
            { value: 'NURSERY', label: 'Nursery' },
            { value: 'NECTA_PRIMARY', label: 'NECTA Primary' },
            { value: 'NECTA_OLEVEL', label: 'NECTA O-Level' },
            { value: 'NECTA_ALEVEL', label: 'NECTA A-Level' },
          ]} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <FeatureToggle label="Terminal year" description="Required for Form 4, Form 6 and the final primary year." enabled={terminalYear} />
          <FeatureToggle label="Validate stage range" description="Blocks Class/Form level collisions before submit." enabled />
          <FeatureToggle label="Use universal pathways" description="Classes follow the progression trend defined below." enabled />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button className="rounded-xl bg-[#4338CA]" loading={createClassMutation.isPending} onClick={submitClass}>
            Create Class
          </Button>
          <button type="button" className="text-sm font-black text-[#4338CA] hover:underline" onClick={() => document.getElementById('manage-streams-combinations')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Manage streams &amp; combinations ↓
          </button>
        </div>
      </AdminFormSection>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <AdminDataTable columns={['Class', 'Stage', 'Stream', 'Students', 'Teacher', 'Pathway', 'Actions']}>
          {classesLoading ? (
            <tr><td colSpan={7} className="px-5 py-10 text-center text-sm font-semibold text-slate-500">Loading classes…</td></tr>
          ) : classesError ? (
            <tr><td colSpan={7} className="px-5 py-10 text-center text-sm font-semibold text-rose-700">
              Could not load classes. <button type="button" onClick={() => refetchClasses()} className="font-black underline">Retry</button>
            </td></tr>
          ) : visibleClasses.length === 0 ? (
            <tr><td colSpan={7} className="px-5 py-10 text-center text-sm font-semibold text-slate-500">
              {classSearch ? 'No classes match your search.' : 'No classes configured for this school yet.'}
            </td></tr>
          ) : visibleClasses.map((item) => {
            const isEditing = editingClassId === String(item.id);
            const isDeleting = pendingDeleteClassId === String(item.id);
            return (
              <React.Fragment key={item.id}>
                <tr className={isDeleting ? 'bg-red-50' : isEditing ? 'bg-indigo-50' : 'hover:bg-slate-50'}>
                  <Td>
                    <p className="font-black text-slate-900">{item.name}</p>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{item.curriculum}</p>
                  </Td>
                  <Td><Badge tone={stageTone(item.stage) as any}>{stageLabel(item.stage)}</Badge></Td>
                  <Td>{item.stream || <span className="text-slate-400">—</span>}</Td>
                  <Td>{item.students}</Td>
                  <Td className="max-w-[120px] truncate">{item.teacher || <span className="text-slate-400">—</span>}</Td>
                  <Td className="max-w-[100px] truncate">{item.pathway || <span className="text-slate-400">—</span>}</Td>
                  <Td>
                    {isDeleting ? (
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          <button onClick={() => confirmClassDelete(String(item.id))} disabled={deleteClassMutation.isPending}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50">
                            {deleteClassMutation.isPending ? 'Deleting…' : 'Confirm'}
                          </button>
                          <button onClick={cancelClassDelete} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                        </div>
                        {deleteClassError && <p className="flex items-start gap-1 text-[10px] font-semibold leading-tight text-red-600"><AlertTriangle className="mt-px h-3 w-3 shrink-0" />{deleteClassError}</p>}
                      </div>
                    ) : isEditing ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => saveClassEdit(String(item.id))} disabled={updateClassMutation.isPending}
                          className="rounded-lg bg-[#4338CA] px-2.5 py-1 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50">
                          {updateClassMutation.isPending ? 'Saving…' : 'Save'}
                        </button>
                        <button onClick={cancelClassEdit} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <NavLink className="text-xs font-black text-[#4338CA] hover:underline" to={`/admin/classes/${item.id}`}>Open</NavLink>
                        <span className="text-slate-300">·</span>
                        <NavLink className="text-xs font-black text-emerald-600 hover:underline" to={`/admin/classes/${item.id}/students`}>Students</NavLink>
                        <span className="text-slate-300">·</span>
                        <NavLink className="text-xs font-black text-indigo-600 hover:underline" to={`/admin/classes/${item.id}/subjects`}>Subjects</NavLink>
                        <span className="text-slate-300">·</span>
                        <button onClick={() => startClassEdit(item)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit stream / capacity">
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        </button>
                        <button onClick={() => startClassDelete(String(item.id))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Delete class">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </Td>
                </tr>
                {isEditing && (
                  <tr className="bg-indigo-50">
                    <td colSpan={7} className="px-5 py-3">
                      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-4">
                        <div>
                          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Stream</label>
                          <input value={classEditForm.stream} onChange={(e) => setClassEditForm((f) => ({ ...f, stream: e.target.value }))}
                            placeholder="e.g. A, B, C"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none" />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Capacity</label>
                          <input type="number" value={classEditForm.capacity} onChange={(e) => setClassEditForm((f) => ({ ...f, capacity: e.target.value }))}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none" />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Class Teacher</label>
                          <select value={classEditForm.classTeacherId} onChange={(e) => setClassEditForm((f) => ({ ...f, classTeacherId: e.target.value }))}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none">
                            <option value="">— keep current —</option>
                            {teacherOptions.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                          </select>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </AdminDataTable>
        <div className="space-y-4" id="manage-streams-combinations">
          {/* â"€â"€ Promotion Pathways â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€ */}
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-slate-400">Universal Promotion Pathways</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              Define the school trend once. Applying this writes real backend pathway records used by bulk promotion.
            </p>
            <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50 p-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-indigo-700">General trend</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-black text-indigo-700">
                {UNIVERSAL_PROGRESSION_RULES.map((rule) => (
                  <span key={rule.label} className="rounded-lg bg-white px-2 py-1 shadow-sm">{rule.label}</span>
                ))}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Detected</p>
                <p className="font-display text-2xl font-black text-slate-950">{universalPathways.length}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Ready</p>
                <p className="font-display text-2xl font-black text-emerald-700">{readyUniversalPathways.length}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Missing</p>
                <p className="font-display text-2xl font-black text-amber-700">{missingUniversalPathways.length}</p>
              </div>
            </div>
            <Button
              className="mt-4 w-full rounded-xl bg-[#4338CA]"
              loading={createClassPathwayMutation.isPending}
              onClick={applyUniversalPathways}
              disabled={!readyUniversalPathways.length}
            >
              Apply Universal Pathways
            </Button>
            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
              {universalPathways.map((pathway) => (
                <div key={pathway.key} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-black text-slate-900">{pathway.fromClass.name}</p>
                    <Badge tone={pathway.status === 'MISSING_TARGET' ? 'amber' : pathway.transitionType === 'GRADUATION' ? 'emerald' : 'blue'}>
                      {pathway.transitionType.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {pathway.transitionType === 'GRADUATION'
                      ? 'Graduation / completion'
                      : pathway.toClass
                        ? `To ${pathway.toClass.name}${classStream(pathway.toClass) ? ` ${classStream(pathway.toClass)}` : ''}`
                        : 'Create the target class first'}
                  </p>
                </div>
              ))}
              {!universalPathways.length && (
                <p className="rounded-2xl border border-dashed border-slate-200 p-3 text-xs font-semibold text-slate-400">
                  No matching classes found for the selected academic year.
                </p>
              )}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-slate-400">Saved Pathways</p>
            </div>
            <div className="mt-3 space-y-3">
              {apiPathways.map((pathway: any) => {
                const isEditing = editingPathwayId === String(pathway.id);
                const edit = pathwayEdits[String(pathway.id)] ?? {
                  toClassId: String(pathway.toClassId ?? ''),
                  transitionType: String(pathway.transitionType ?? pathway.type ?? 'PROMOTION').toUpperCase().replaceAll(' ', '_'),
                  note: String(pathway.note ?? pathway.rule ?? ''),
                };
                return (
                <div key={pathway.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                  {!isEditing ? (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-black text-slate-900">{pathway.from} {'→'} {pathway.to}</p>
                        <Badge tone={pathway.type === 'Graduation' ? 'emerald' : 'blue'}>{pathway.type}</Badge>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-500">{pathway.rule}</p>
                      <Button variant="secondary" className="mt-3 rounded-xl py-2 text-xs" onClick={() => startPathwayEdit(pathway)}>
                        Edit Pathway
                      </Button>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="font-black text-slate-900">{pathway.from}</p>
                      <SelectField
                        key={`pathway-type-${pathway.id}-${edit.transitionType}`}
                        label="Transition Type"
                        value={edit.transitionType}
                        onChange={(value) => updatePathwayEdit(String(pathway.id), 'transitionType', value)}
                        options={transitionOptions}
                      />
                      {edit.transitionType !== 'GRADUATION' && (
                        <SelectField
                          key={`pathway-target-${pathway.id}-${edit.toClassId}`}
                          label="To Class"
                          value={edit.toClassId}
                          onChange={(value) => updatePathwayEdit(String(pathway.id), 'toClassId', value)}
                          options={[{ value: '', label: 'Select target class' }, ...classOptions]}
                        />
                      )}
                      <Field
                        label="Note"
                        value={edit.note}
                        onChange={(event) => updatePathwayEdit(String(pathway.id), 'note', event.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          className="rounded-xl bg-[#4338CA] py-2 text-xs"
                          loading={createClassPathwayMutation.isPending}
                          onClick={() => savePathwayEdit(pathway)}
                        >
                          Save
                        </Button>
                        <Button variant="secondary" className="rounded-xl py-2 text-xs" onClick={() => setEditingPathwayId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          {/* â"€â"€ Streams (O-Level / Primary) â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€ */}
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-slate-400">Streams · O-Level &amp; Primary</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">Standard streams A–D are always available. Add extras here (e.g. E, STEM).</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {STANDARD_STREAM_OPTIONS.map((o) => (
                <span key={o.value} className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-500">
                  {o.label}
                </span>
              ))}
              {customStreams.map((s) => (
                <span key={s} className="flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-black text-indigo-700">
                  Stream {s}
                  <button
                    type="button"
                    onClick={() => setCustomStreams((prev) => prev.filter((x) => x !== s))}
                    className="ml-0.5 rounded p-0.5 hover:bg-indigo-100"
                    title={`Remove Stream ${s}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <input
                value={newStreamInput}
                onChange={(e) => setNewStreamInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && addCustomStream()}
                placeholder="E.g. E or STEM"
                maxLength={8}
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 font-black text-sm uppercase outline-none transition focus:border-[#4338CA] focus:bg-white"
              />
              <Button className="rounded-xl bg-[#4338CA] px-4" onClick={addCustomStream}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
          </div>

          {/* â"€â"€ A-Level Combinations â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€ */}
          <div className="rounded-[28px] border border-amber-100 bg-amber-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-amber-700">A-Level Combinations</p>
                <p className="mt-1 text-xs font-semibold text-amber-700/70">Combinations appear in the Stream dropdown when A-Level is selected.</p>
              </div>
              <button
                type="button"
                disabled={seedCombinationsMutation.isPending}
                onClick={() => {
                  const academicYearId = classForm.academicYearId || String(currentYear?.id ?? '');
                  if (!academicYearId) { toast('Select an academic year in the Class Wizard first.', 'warning'); return; }
                  seedCombinationsMutation.mutate({ academicYearId }, {
                    onSuccess: (res: any) => {
                      const created = res?.created ?? 0; const skipped = res?.skipped ?? 0;
                      toast(`Seeded ${created} predefined combination${created !== 1 ? 's' : ''}${skipped ? ` (${skipped} already existed)` : ''}.`, 'success');
                    },
                    onError: (e: any) => toast(e?.response?.data?.message ?? e?.message ?? 'Failed to seed combinations', 'error'),
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-black text-white transition hover:bg-amber-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> {seedCombinationsMutation.isPending ? 'Seeding…' : 'Seed predefined combinations'}
              </button>
            </div>
            <div className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow-sm">
              {/* Code */}
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-500">Combination Code</span>
                <input
                  value={comboCode}
                  onChange={(e) => setComboCode(e.target.value.toUpperCase())}
                  placeholder="e.g. PCM"
                  maxLength={10}
                  className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-black uppercase text-sm outline-none transition focus:border-[#4338CA] focus:bg-white"
                />
              </div>

              {/* Subject picker */}
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-500">Select Subjects</span>
                {aLevelSubjects.length === 0 ? (
                  <div className="mt-2 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-700">
                    No A-Level subjects found.{' '}
                    <NavLink to="/admin/subjects" className="font-black underline">Add subjects first →</NavLink>
                  </div>
                ) : (
                  <>
                    <input
                      value={subjectSearch}
                      onChange={(e) => setSubjectSearch(e.target.value)}
                      placeholder="Filter subjects…"
                      className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none transition focus:border-[#4338CA] focus:bg-white"
                    />
                    <div className="mt-2 max-h-44 overflow-y-auto space-y-1 rounded-xl border border-slate-100 p-2">
                      {aLevelSubjects
                        .filter((s: any) => !subjectSearch || s.name.toLowerCase().includes(subjectSearch.toLowerCase()))
                        .map((s: any) => {
                          const sid = String(s.id);
                          const checked = selectedSubjectIds.includes(sid);
                          const isPrincipal = principalIds.includes(sid);
                          const isCompulsory = isCompulsorySubsidiarySubject(s);
                          return (
                            <div key={sid} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition ${checked ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
                              <input
                                type="checkbox"
                                checked={checked || isCompulsory}
                                onChange={() => toggleSubject(sid)}
                                disabled={isCompulsory}
                                className="h-3.5 w-3.5 cursor-pointer accent-[#4338CA]"
                              />
                              <span className="flex-1 font-semibold text-slate-800">{s.name}</span>
                              <Badge tone="amber">A-LEVEL</Badge>
                              {isCompulsory && <Badge tone="emerald">Required</Badge>}
                              {checked && !isCompulsory && (
                                <button
                                  type="button"
                                  onClick={() => togglePrincipal(sid)}
                                  title={isPrincipal ? 'Mark as Subsidiary' : 'Mark as Principal'}
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black transition ${isPrincipal ? 'bg-[#4338CA] text-white' : 'bg-slate-200 text-slate-500 hover:bg-indigo-100'}`}
                                >
                                  {isPrincipal ? 'P' : 'S'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </>
                )}
              </div>

              {/* Preview */}
              {selectedSubjects.length > 0 && (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                  <p className="font-black text-slate-500 uppercase tracking-widest mb-1">Preview</p>
                  <p className="font-semibold text-slate-700">{comboCode || '???'} — {autoComboName}</p>
                  {principalIds.length > 0 && (
                    <p className="mt-0.5 text-amber-700 font-semibold">
                      Principal: {selectedSubjects.filter((s: any) => principalIds.includes(String(s.id))).map((s: any) => s.name).join(', ')}
                    </p>
                  )}
                  {compulsorySubsidiary && (
                    <p className="mt-0.5 font-semibold text-emerald-700">
                      Compulsory subsidiary: {compulsorySubsidiary.name}
                    </p>
                  )}
                </div>
              )}

              <Button
                className="w-full rounded-xl bg-[#4338CA]"
                loading={createCombinationMutation.isPending}
                onClick={submitCombination}
              >
                <Plus className="h-4 w-4" /> Add Combination
              </Button>
            </div>

            {/* Existing combinations list */}
            <div className="mt-4 space-y-2">
              {apiCombinations.length === 0 && (
                <p className="text-xs font-semibold italic text-amber-700/60">No combinations yet. Add one above.</p>
              )}
              {apiCombinations.map((combo: any) => (
                <div key={combo.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900">
                      {combo.code}
                      <span className="ml-2 text-xs font-semibold text-slate-400">({String(combo.students ?? 0)} students)</span>
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">{combSubjectsLabel(combo.subjects) || combo.name}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-amber-700">
                      Principal: {typeof combo.principal === 'string' ? combo.principal : combPrincipalLabel(combo.subjects)}
                    </p>
                  </div>
                  <button
                    type="button"
                    title="Delete combination"
                    disabled={deleteCombinationMutation.isPending}
                    onClick={() => deleteCombinationMutation.mutate(combo.id, {
                      onSuccess: () => toast(`Combination ${combo.code} deleted.`, 'success'),
                      onError: (err) => toast(err instanceof Error ? err.message : 'Delete failed', 'error'),
                    })}
                    className="mt-0.5 shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export function ClassDetailPage() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { data: apiClasses = [] as typeof adminClasses, isLoading: classLoading } = useAdminClasses() as unknown as { data: typeof adminClasses; isLoading: boolean };
  const { data: classRoster, isLoading: rosterLoading, error: rosterError } = useClassStudents(classId, { limit: 50 }) as { data?: { overview?: { total?: number }; students?: Array<Record<string, unknown>> }; isLoading: boolean; error?: unknown };
  const { data: allUsers = [] as typeof adminUsers } = useAdminUsers() as unknown as { data: typeof adminUsers };

  useEffect(() => {
    if ((rosterError as any)?.response?.status !== 404) return;
    toast('This class no longer exists. Returning to Class Management.', 'warning');
    navigate('/admin/classes', { replace: true });
  }, [navigate, rosterError]);

  if (classLoading || rosterLoading) return <AdminShell title="Loading…" eyebrow="Class detail"><SkeletonTable cols={4} /></AdminShell>;
  const klass = apiClasses.find((c) => c.id === classId) ?? null;
  if (!klass) return <AdminShell title="Not Found" eyebrow="Class detail"><EmptyState title="Class not found" description="This class does not exist." /></AdminShell>;

  const classStudents = classRoster?.students ?? [];
  const enrolledCount = classRoster?.overview?.total ?? Number((klass as any).students ?? 0);
  const classTeacher = allUsers.find((u: any) => u.id === (klass as any).classTeacherId);

  return (
    <AdminShell title={klass.name} eyebrow="Class detail">
      <NavLink to="/admin/classes" className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline mb-4 block">
        <ArrowLeft className="h-4 w-4" /> Back to Classes
      </NavLink>

      {/* Class header card */}
      <AdminFormSection title="Class Overview" subtitle="Enrolment and assigned teacher details">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Class Name</p>
            <p className="mt-1 font-black text-slate-900">{klass.name}</p>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Education Stage</p>
            <div className="mt-1">
              <Badge tone="blue">{String((klass as any).stage ?? '—')}</Badge>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Stream / Section</p>
            <p className="mt-1 font-semibold text-slate-700">{String((klass as any).stream ?? '—')}</p>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Class Teacher</p>
            <p className="mt-1 font-semibold text-slate-700">{classTeacher?.name ?? 'Not assigned'}</p>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Capacity</p>
            <p className="mt-1 font-semibold text-slate-700">{String((klass as any).capacity ?? '—')}</p>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Enrolled</p>
            <p className="mt-1 font-black text-[#4338CA]">{enrolledCount}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <NavLink
            to={`/admin/classes/${classId}/subjects`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Database className="h-4 w-4" /> Manage Subjects
          </NavLink>
          <NavLink
            to="/admin/students/enrol"
            className="inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3730a3]"
          >
            <Plus className="h-4 w-4" /> Enrol Student
          </NavLink>
          <NavLink
            to={`/admin/classes/${classId}/students`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Student Roster
          </NavLink>
        </div>
      </AdminFormSection>

      {/* Student Roster */}
      <div className="mt-gutter">
        <h3 className="mb-3 font-display text-lg font-black text-slate-900">Student Roster</h3>
        {classStudents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-8 py-12 text-center">
            <p className="font-black text-slate-700">No students enrolled</p>
            <p className="mt-1 text-sm text-slate-500">Enrol students into this class to see them here.</p>
            <NavLink to="/admin/students/enrol" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3730a3]">
              <Plus className="h-4 w-4" /> Enrol First Student
            </NavLink>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full text-sm">
              <thead className="border-b border-slate-100">
                <tr>
                  {['Reg No', 'Name', 'Status', 'Risk', 'Balance', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-black uppercase tracking-widest text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {classStudents.map((s: any) => (
                  <tr key={s.id} className="transition hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{String(s.registrationNumber ?? s.legacyAdmissionNumber ?? '—')}</td>
                    <td className="px-4 py-3 font-black text-slate-900">{String(s.fullName ?? '—')}</td>
                    <td className="px-4 py-3">
                      <Badge tone={s.status === 'ACTIVE' ? 'emerald' : 'amber'}>{String(s.status ?? 'ACTIVE')}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={s.profileComplete ? 'emerald' : 'amber'}>{s.profileComplete ? 'COMPLETE' : 'INCOMPLETE'}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-slate-700">—</td>
                    <td className="px-4 py-3">
                      <NavLink to={`/admin/students/${s.id}`} className="text-xs font-black text-[#4338CA] hover:underline">Open →</NavLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Subjects â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function SubjectsPage() {
  const createSubjectMutation = useCreateSubjectMutation();
  const { data: existingSubjects = [] } = useAdminSubjects() as unknown as { data: Array<Record<string, unknown>> };
  const { data: deptList = [] } = useDepartments();
  const [form, setForm] = useState({ name: '', code: '', stage: 'O_LEVEL', departmentId: '', department: '' });
  const set = (k: 'name' | 'code') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === 'code' ? e.target.value.toUpperCase() : e.target.value }));
  const matchingSubject = useMemo(() => {
    const code = form.code.trim().toUpperCase();
    if (!code) return undefined;
    return existingSubjects.find((subject) =>
      String(subject.code ?? '').trim().toUpperCase() === code
      && String(subject.stage ?? subject.educationStage ?? '') === form.stage,
    );
  }, [existingSubjects, form.code, form.stage]);
  const matchingName = String(matchingSubject?.name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const requestedName = form.name.trim().replace(/\s+/g, ' ').toLowerCase();
  const isExactExistingSubject = Boolean(matchingSubject && requestedName && matchingName === requestedName);

  const submit = () => {
    if (!form.name.trim() || !form.code.trim()) {
      toast('Subject name and code are required.', 'warning');
      return;
    }
    createSubjectMutation.mutate({
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      educationStage: form.stage,
      departmentId: form.departmentId || undefined,
      department: form.department || undefined,
    }, {
      onSuccess: (subject: any) => {
        toast(
          subject?.reused
            ? `"${subject.name}" already exists and is ready to assign to classes in this school.`
            : `Subject "${form.name}" created successfully and is available across schools.`,
          subject?.reused ? 'info' : 'success',
          subject?.reused ? 5500 : 3500,
        );
        setForm({ name: '', code: '', stage: 'O_LEVEL', departmentId: '', department: '' });
      },
      onError: (err) => toast(errorMessage(err, 'Failed to create subject.'), 'error', 5500),
    });
  };

  return (
    <AdminShell title="Subject Management" eyebrow="Subjects, departments, assignments">
      <AdminFormSection
        title="Add Subject"
        subtitle="Subjects are shared across schools and can be assigned to any class at the same stage. A code may be reused in a different education stage."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Subject Name" value={form.name} onChange={set('name')} placeholder="e.g. Physics" />
          <Field label="Subject Code" value={form.code} onChange={set('code')} placeholder="e.g. PHY" />
          <SelectField
            label="Education Stage"
            value={form.stage}
            onChange={(v) => setForm((f) => ({ ...f, stage: v }))}
            options={EDUCATION_STAGE_OPTIONS}
          />
          <SelectField
            label="Department"
            value={form.departmentId}
            onChange={(v) => {
              const dept = (deptList as any[]).find((d: any) => d.id === v);
              setForm((f) => ({ ...f, departmentId: v, department: dept?.name ?? '' }));
            }}
            options={[
              { value: '', label: 'None' },
              ...(deptList as any[]).map((d: any) => ({ value: d.id, label: d.name })),
            ]}
          />
        </div>
        {matchingSubject && (
          <div className={`mt-4 rounded-lg border px-4 py-3 text-sm ${isExactExistingSubject ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
            {isExactExistingSubject
              ? `This subject already exists for ${form.stage.replace('_', '-')} and can be reused in every school. Continue to use the existing subject.`
              : `Code ${form.code.trim().toUpperCase()} is already used by "${String(matchingSubject.name ?? '')}" for ${form.stage.replace('_', '-')}. Use that subject or enter a different code.`}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button className="rounded-xl bg-[#4338CA]" loading={createSubjectMutation.isPending} onClick={submit}>
            <Plus className="h-4 w-4" /> {isExactExistingSubject ? 'Use Existing Subject' : 'Add Subject'}
          </Button>
          <NavLink className="text-sm font-black text-[#4338CA] hover:underline" to="/admin/classes">
            ← Back to Classes &amp; Combinations
          </NavLink>
        </div>
      </AdminFormSection>
      <SubjectsTable />
    </AdminShell>
  );
}

function SubjectsTable() {
  const { data: apiSubjects = [] as typeof adminSubjects, isLoading, isError, refetch } = useAdminSubjects() as unknown as { data: typeof adminSubjects; isLoading: boolean; isError: boolean; refetch: () => void };
  const { data: deptList = [] } = useDepartments();
  const updateSubjectMutation = useUpdateSubjectMutation();
  const deleteSubjectMutation = useDeleteSubjectMutation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; code: string; stage: string; departmentId: string; department: string }>({ name: '', code: '', stage: '', departmentId: '', department: '' });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const startEdit = (item: any) => {
    setEditingId(String(item.id));
    setEditForm({ name: String(item.name ?? ''), code: String(item.code ?? ''), stage: String(item.stage ?? item.educationStage ?? 'O_LEVEL'), departmentId: String(item.departmentId ?? ''), department: String(item.department ?? '') });
    setPendingDeleteId(null);
  };
  const cancelEdit = () => setEditingId(null);
  const saveEdit = (id: string) => {
    const stageMap: Record<string, string> = { 'Nursery': 'NURSERY', 'Primary': 'PRIMARY', 'O-Level': 'O_LEVEL', 'A-Level': 'A_LEVEL' };
    updateSubjectMutation.mutate({ id, payload: { name: editForm.name.trim(), code: editForm.code.trim().toUpperCase(), educationStage: stageMap[editForm.stage] ?? editForm.stage, departmentId: editForm.departmentId || undefined, department: editForm.department || undefined } }, {
      onSuccess: () => { setEditingId(null); toast('Subject updated.', 'success'); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to update subject.', 'error'),
    });
  };
  const startDelete = (id: string) => { setPendingDeleteId(id); setDeleteError(null); setEditingId(null); };
  const cancelDelete = () => { setPendingDeleteId(null); setDeleteError(null); };
  const confirmDelete = (id: string) => {
    deleteSubjectMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteId(null); setDeleteError(null); toast('Subject deleted.', 'success'); },
      onError: (e: any) => setDeleteError(e?.response?.data?.message ?? 'Failed to delete subject.'),
    });
  };

  if (isLoading) return <SkeletonTable cols={8} />;
  if (isError) return <DataError onRetry={refetch} />;
  if (!apiSubjects.length) return <EmptyState title="No subjects configured" description="Add subjects through the academic setup wizard." />;

  return (
    <AdminDataTable columns={['Subject', 'Code', 'Stage', 'Department', 'Classes', 'Actions']}>
      {apiSubjects.map((item) => {
        const isEditing = editingId === String(item.id);
        const isDeleting = pendingDeleteId === String(item.id);
        const subjectStageTone = stageTone(item.stage);
        return (
          <React.Fragment key={item.id}>
            <tr className={isDeleting ? 'bg-red-50' : isEditing ? 'bg-indigo-50' : 'hover:bg-slate-50'}>
              <Td><p className="font-black text-slate-900">{item.name}</p></Td>
              <Td className="font-mono text-xs text-slate-500">{item.code}</Td>
              <Td><Badge tone={subjectStageTone as any}>{stageLabel(item.stage)}</Badge></Td>
              <Td>{item.department || <span className="text-slate-400">—</span>}</Td>
              <Td>{item.classes}</Td>
              <Td>
                {isDeleting ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <button onClick={() => confirmDelete(String(item.id))} disabled={deleteSubjectMutation.isPending}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50">
                        {deleteSubjectMutation.isPending ? 'Deleting…' : 'Confirm'}
                      </button>
                      <button onClick={cancelDelete} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                    </div>
                    {deleteError && <p className="flex items-start gap-1 text-[10px] font-semibold leading-tight text-red-600"><AlertTriangle className="mt-px h-3 w-3 shrink-0" />{deleteError}</p>}
                  </div>
                ) : isEditing ? (
                  <div className="flex items-center gap-2">
                    <button onClick={() => saveEdit(String(item.id))} disabled={updateSubjectMutation.isPending}
                      className="rounded-lg bg-[#4338CA] px-2.5 py-1 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50">
                      {updateSubjectMutation.isPending ? 'Saving…' : 'Save'}
                    </button>
                    <button onClick={cancelEdit} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button onClick={() => startEdit(item)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit subject">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                    <button onClick={() => startDelete(String(item.id))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Delete subject">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </Td>
            </tr>
            {isEditing && (
              <tr className="bg-indigo-50">
                <td colSpan={6} className="px-5 py-3">
                  <div className="grid gap-3 md:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Name</label>
                      <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Code</label>
                      <input value={editForm.code} onChange={(e) => setEditForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-semibold focus:border-[#4338CA] focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Stage</label>
                      <select value={editForm.stage} onChange={(e) => setEditForm((f) => ({ ...f, stage: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none">
                        {EDUCATION_STAGE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">Department</label>
                      <select value={editForm.departmentId} onChange={(e) => {
                        const dept = (deptList as any[]).find((d: any) => d.id === e.target.value);
                        setEditForm((f) => ({ ...f, departmentId: e.target.value, department: dept?.name ?? '' }));
                      }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-[#4338CA] focus:outline-none">
                        <option value="">None</option>
                        {(deptList as any[]).map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </React.Fragment>
        );
      })}
    </AdminDataTable>
  );
}

export function SubjectDetailPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { data: apiSubjects = [] as typeof adminSubjects, isLoading } = useAdminSubjects() as unknown as { data: typeof adminSubjects; isLoading: boolean };
  const { data: apiClasses = [] as typeof adminClasses } = useAdminClasses() as unknown as { data: typeof adminClasses };
  const { data: allUsers = [] as typeof adminUsers } = useAdminUsers() as unknown as { data: typeof adminUsers };
  const updateMutation = useUpdateSubjectMutation();
  const deleteMutation = useDeleteSubjectMutation();
  const [form, setForm] = useState({ name: '', code: '', stage: '', department: '' });
  const [dangerInput, setDangerInput] = useState('');
  const [pendingDelete, setPendingDelete] = useState(false);

  const subject = apiSubjects.find((s) => s.id === subjectId) ?? null;

  React.useEffect(() => {
    if (subject) {
      setForm({
        name: String(subject.name ?? ''),
        code: String((subject as any).code ?? (subject as any).shortCode ?? ''),
        stage: String((subject as any).stage ?? (subject as any).educationStage ?? ''),
        department: String((subject as any).department ?? ''),
      });
    }
  }, [subject?.id]);

  if (isLoading) return <AdminShell title="Loading…" eyebrow="Subject detail"><SkeletonTable cols={3} /></AdminShell>;
  if (!subject) return <AdminShell title="Not Found" eyebrow="Subject detail"><EmptyState title="Subject not found" description="This subject does not exist." /></AdminShell>;

  const classCount = (apiClasses as any[]).filter((c: any) => {
    const subs = (c.subjects ?? []) as any[];
    return subs.some((s: any) => String(s.id ?? s.subjectId ?? s) === subjectId);
  }).length;
  const teacherCount = (allUsers as any[]).filter((u: any) => u.role === 'TEACHER' && String((u as any).subjectId ?? '') === subjectId).length;

  const handleUpdate = () => {
    if (!form.name.trim() || !form.code.trim()) { toast('Name and code required', 'warning'); return; }
    updateMutation.mutate({
      id: subjectId!,
      payload: {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        educationStage: String(form.stage).replace('-', '_').toUpperCase(),
        department: form.department || undefined,
      },
    }, {
      onSuccess: () => toast('Subject updated', 'success'),
      onError: () => toast('Failed to update subject', 'error'),
    });
  };

  const handleDelete = () => {
    if (dangerInput !== 'DELETE') return;
    setPendingDelete(true);
    deleteMutation.mutate(subjectId!, {
      onSuccess: () => { toast('Subject deleted', 'warning'); navigate('/admin/subjects'); },
      onError: () => { toast('Failed to delete subject', 'error'); setPendingDelete(false); },
    });
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === 'code' ? e.target.value.toUpperCase() : e.target.value }));

  return (
    <AdminShell title={subject.name} eyebrow="Subject detail">
      <NavLink to="/admin/subjects" className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline mb-4 block">
        <ArrowLeft className="h-4 w-4" /> Back to Subjects
      </NavLink>

      {/* Metrics strip */}
      <div className="grid gap-4 md:grid-cols-4 mb-gutter">
        {[
          { label: 'Code', value: String((subject as any).code ?? (subject as any).shortCode ?? '—') },
          { label: 'Stage', value: String((subject as any).stage ?? (subject as any).educationStage ?? '—') },
          { label: 'Classes', value: String(classCount || ((subject as any).classes ?? 0)) },
          { label: 'Teachers', value: String(teacherCount || ((subject as any).teachers ?? 0)) },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Edit form */}
        <AdminFormSection title="Edit Subject" subtitle="Update subject name, code, stage, or department.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Subject Name" value={form.name} onChange={set('name')} placeholder="e.g. Physics" />
            <Field label="Subject Code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="e.g. PHY" />
            <SelectField
              label="Education Stage"
              value={form.stage}
              onChange={(v) => setForm((f) => ({ ...f, stage: v }))}
              options={EDUCATION_STAGE_OPTIONS}
            />
            <Field label="Department" value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} placeholder="e.g. Sciences" />
          </div>
          <div className="mt-4">
            <Button className="rounded-xl bg-[#4338CA]" loading={updateMutation.isPending} onClick={handleUpdate}>
              Save Changes
            </Button>
          </div>
        </AdminFormSection>

        {/* Danger zone */}
        <div className="h-fit rounded-2xl border border-rose-200 bg-rose-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <h3 className="font-display text-lg font-black text-rose-800">Delete Subject</h3>
              <p className="mt-1 text-sm font-semibold text-rose-700">Permanently removes the subject and all class assignments.</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <input
              value={dangerInput}
              onChange={(e) => setDangerInput(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="h-10 w-full rounded-xl border border-rose-200 bg-white px-3 font-mono text-sm font-black outline-none focus:border-rose-400"
            />
            <button
              disabled={dangerInput !== 'DELETE' || pendingDelete}
              onClick={handleDelete}
              className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-black text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              {pendingDelete ? 'Deleting…' : 'Delete Subject'}
            </button>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Grading scales â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const GRADING_DEFAULT_BOUNDARIES: Record<string, Array<{ label: string; min: number; max: number; points: number; remark: string; isPassing: boolean }>> = {
  NURSERY:  [{ label: 'EE', min: 75, max: 100, points: 4, remark: 'Exceeding Expectations', isPassing: true }, { label: 'ME', min: 50, max: 74, points: 3, remark: 'Meeting Expectations', isPassing: true }, { label: 'AE', min: 25, max: 49, points: 2, remark: 'Approaching Expectations', isPassing: true }, { label: 'BE', min: 0, max: 24, points: 1, remark: 'Below Expectations', isPassing: false }],
  PRIMARY:  [{ label: 'A', min: 75, max: 100, points: 1, remark: 'Excellent', isPassing: true }, { label: 'B', min: 60, max: 74, points: 2, remark: 'Good', isPassing: true }, { label: 'C', min: 45, max: 59, points: 3, remark: 'Average', isPassing: true }, { label: 'D', min: 30, max: 44, points: 4, remark: 'Below Average', isPassing: true }, { label: 'F', min: 0, max: 29, points: 5, remark: 'Fail', isPassing: false }],
  O_LEVEL:  [{ label: 'A', min: 75, max: 100, points: 1, remark: 'Distinction', isPassing: true }, { label: 'B', min: 60, max: 74, points: 2, remark: 'Credit', isPassing: true }, { label: 'C', min: 45, max: 59, points: 3, remark: 'Merit', isPassing: true }, { label: 'D', min: 30, max: 44, points: 4, remark: 'Pass', isPassing: true }, { label: 'F', min: 0, max: 29, points: 5, remark: 'Fail', isPassing: false }],
  A_LEVEL:  [{ label: 'A', min: 80, max: 100, points: 1, remark: 'Distinction', isPassing: true }, { label: 'B', min: 70, max: 79, points: 2, remark: 'Merit', isPassing: true }, { label: 'C', min: 60, max: 69, points: 3, remark: 'Credit', isPassing: true }, { label: 'D', min: 50, max: 59, points: 4, remark: 'Pass', isPassing: true }, { label: 'E', min: 40, max: 49, points: 5, remark: 'Principal Pass', isPassing: true }, { label: 'S', min: 35, max: 39, points: 6, remark: 'Subsidiary', isPassing: false }, { label: 'F', min: 0, max: 34, points: 7, remark: 'Fail', isPassing: false }],
};

export function GradingPage() {
  const [activeStage, setActiveStage] = useState<StageKey>('O_LEVEL');
  const [showCreate, setShowCreate] = useState(false);
  const { data: apiGradingScales = [] as typeof gradingScales } = useGradingScales() as unknown as { data: typeof gradingScales };
  const createGradingScaleMutation = useCreateGradingScaleMutation();
  const updateGradingScaleMutation = useUpdateGradingScaleMutation();
  const activateGradingScaleMutation = useActivateGradingScaleMutation();
  const deleteGradingScaleMutation = useDeleteGradingScaleMutation();
  const { data: academicYears = [] } = useAcademicYears();
  const currentYear = (academicYears as any[]).find((y: any) => y.isCurrent) ?? (academicYears as any[])[0];
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const stageScales = (apiGradingScales as any[]).filter(
    (s) => normaliseStage(s.educationStage) === activeStage,
  );
  const activeLabel = STAGE_TABS.find((t) => t.value === activeStage)?.label ?? activeStage;

  const toGradePayload = (boundaries: Array<{ label: string; min: number; max: number; points: number; remark: string; isPassing: boolean }>) =>
    boundaries.map((b) => ({ grade: b.label, minScore: b.min, maxScore: b.max, points: b.points, remark: b.remark, isPassing: b.isPassing }));

  const updateScale = (id: string) => (payload: { name: string; boundaries: Array<{ label: string; min: number; max: number; points: number; remark: string; isPassing: boolean }> }) => {
    updateGradingScaleMutation.mutate({ id, payload: { name: payload.name, grades: toGradePayload(payload.boundaries) } }, {
      onSuccess: () => toast('Grading scale updated.', 'success'),
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to update grading scale', 'error'),
    });
  };

  const createScale = (payload: { name: string; boundaries: Array<{ label: string; min: number; max: number; points: number; remark: string; isPassing: boolean }> }) => {
    const academicYearId = String(currentYear?.id ?? '');
    if (!academicYearId) { toast('Create or select an academic year first.', 'warning'); return; }
    createGradingScaleMutation.mutate({
      name: payload.name,
      academicYearId,
      educationStage: activeStage,
      grades: toGradePayload(payload.boundaries),
    }, {
      onSuccess: () => { toast('Grading scale created.', 'success'); setShowCreate(false); },
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to create grading scale', 'error'),
    });
  };

  const activateScale = (id: string) => {
    activateGradingScaleMutation.mutate(id, {
      onSuccess: () => toast('Grading scale activated.', 'success'),
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to activate grading scale', 'error'),
    });
  };

  const confirmDeleteScale = (id: string) => {
    deleteGradingScaleMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteId(null); setDeleteError(null); toast('Grading scale deleted.', 'success'); },
      onError: (e: any) => setDeleteError(e?.response?.data?.message ?? 'Failed to delete grading scale.'),
    });
  };

  return (
    <AdminShell title="Grading Scales" eyebrow="Grade boundaries per education stage">
      <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
        {STAGE_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setActiveStage(tab.value); setShowCreate(false); setPendingDeleteId(null); setDeleteError(null); }}
            className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-black uppercase tracking-widest transition ${activeStage === tab.value ? 'bg-white shadow-sm text-[#1E1B4B]' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {stageScales.length === 0 && !showCreate && (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-500">No grading scale for {activeLabel} yet.</p>
          <p className="mt-1 text-xs text-slate-400">Create one to enable grade reporting for this stage.</p>
        </div>
      )}

      {stageScales.map((scale) => {
        const isDeleting = pendingDeleteId === scale.id;
        return (
          <div key={scale.id} className="space-y-2">
            <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-500">{scale.scope}</p>
                {scale.active && <p className="mt-0.5 text-[10px] font-bold text-emerald-600">Active — used for grading in this stage</p>}
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={scale.active ? 'emerald' : 'amber'}>{scale.active ? 'Active' : 'Draft'}</Badge>
                {isDeleting ? (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <button onClick={() => confirmDeleteScale(scale.id)} disabled={deleteGradingScaleMutation.isPending}
                        className="rounded-lg bg-red-600 px-3 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50">
                        {deleteGradingScaleMutation.isPending ? 'Deleting…' : 'Yes, delete'}
                      </button>
                      <button onClick={() => { setPendingDeleteId(null); setDeleteError(null); }}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                    </div>
                    {deleteError && <p className="flex items-start gap-1 text-[11px] font-semibold leading-tight text-red-600"><AlertTriangle className="mt-px h-3 w-3 shrink-0" />{deleteError}</p>}
                  </div>
                ) : (
                  <button onClick={() => { setPendingDeleteId(scale.id); setDeleteError(null); }}
                    disabled={scale.active}
                    title={scale.active ? 'Activate another scale first before deleting this one' : 'Delete this scale'}
                    className={`rounded-lg p-1.5 transition-colors ${scale.active ? 'cursor-not-allowed text-slate-300' : 'text-slate-400 hover:bg-red-50 hover:text-red-600'}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <GradingBoundaryEditor
              scale={scale}
              loading={updateGradingScaleMutation.isPending || activateGradingScaleMutation.isPending}
              onSave={updateScale(scale.id)}
              onActivate={() => activateScale(scale.id)}
            />
          </div>
        );
      })}

      {showCreate && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-2xl bg-indigo-50 px-4 py-3">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-indigo-600">New {activeLabel} Scale</p>
            <button onClick={() => setShowCreate(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
          <GradingBoundaryEditor
            key={`new-${activeStage}`}
            scale={{ id: 'new', name: `New ${activeLabel} Scale`, active: false, boundaries: GRADING_DEFAULT_BOUNDARIES[activeStage] ?? [] }}
            loading={createGradingScaleMutation.isPending}
            onSave={createScale}
          />
        </div>
      )}

      {!showCreate && (
        <Button variant="secondary" className="rounded-xl" onClick={() => setShowCreate(true)}>
          + Add Scale for {activeLabel}
        </Button>
      )}
    </AdminShell>
  );
}

export function CreateGradingScalePage() {
  const createGradingScaleMutation = useCreateGradingScaleMutation();
  const { data: academicYears = [] } = useAcademicYears();
  const currentYear = (academicYears as any[]).find((year) => year.isCurrent) ?? (academicYears as any[])[0];
  const [stage, setStage] = useState('O_LEVEL');
  const navigate = useNavigate();

  const saveNewScale = (payload: { name: string; boundaries: Array<{ label: string; min: number; max: number; points: number; remark: string; isPassing: boolean }> }) => {
    const academicYearId = String(currentYear?.id ?? '');
    if (!academicYearId) { toast('Create or select an academic year before saving a grading scale.', 'warning'); return; }
    createGradingScaleMutation.mutate({
      name: payload.name,
      academicYearId,
      educationStage: stage as any,
      grades: payload.boundaries.map((b) => ({ grade: b.label, minScore: b.min, maxScore: b.max, points: b.points, remark: b.remark, isPassing: b.isPassing })),
    }, {
      onSuccess: () => { toast('Grading scale created.', 'success'); navigate('/admin/grading'); },
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to create grading scale', 'error'),
    });
  };

  return (
    <AdminShell title="Create Grading Scale" eyebrow="Boundary validation">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-5 py-4">
        <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-500">Education Stage</p>
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-[#4338CA]"
        >
          {STAGE_TABS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <GradingBoundaryEditor
        key={stage}
        scale={{ id: 'new', name: `New ${STAGE_TABS.find((t) => t.value === stage)?.label ?? ''} Scale`, active: false, boundaries: GRADING_DEFAULT_BOUNDARIES[stage] ?? [] }}
        loading={createGradingScaleMutation.isPending}
        onSave={saveNewScale}
      />
    </AdminShell>
  );
}

// â"€â"€â"€ Assessment types â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const STAGE_TABS = [
  { value: 'NURSERY', label: 'Nursery' },
  { value: 'PRIMARY', label: 'Primary' },
  { value: 'O_LEVEL', label: 'O-Level' },
  { value: 'A_LEVEL', label: 'A-Level' },
] as const;

type StageKey = typeof STAGE_TABS[number]['value'];

function normaliseStage(raw: unknown): string {
  return String(raw ?? '').replace(/-/g, '_').toUpperCase();
}

export function AssessmentTypesPage() {
  const { data: apiAssessmentTypes = [] as typeof assessmentTypes } = useAssessmentTypes() as unknown as { data: typeof assessmentTypes };
  const saveAssessmentTypesMutation = useSaveAssessmentTypesMutation();
  const activeSchool = useSchoolStore((state) => state.activeSchool);
  const [activeStage, setActiveStage] = useState<StageKey>('O_LEVEL');
  const { data: academicYears = [] } = useAcademicYears();
  const currentYear = (academicYears as any[]).find((y: any) => y.isCurrent) ?? (academicYears as any[])[0];
  const defaultAcademicYearId = String(currentYear?.id ?? '');

  const schoolAssessmentTypes = (apiAssessmentTypes as any[]).filter((t) => !t.isGroupTemplate);
  const groupTemplateCount = (apiAssessmentTypes as any[]).filter((t) => t.isGroupTemplate).length;
  const stageTypes = schoolAssessmentTypes.filter(
    (t) => normaliseStage(t.educationStage ?? t.scope) === activeStage && t.isActive !== false,
  );
  const total = assessmentWeightsTotal(stageTypes.map((t) => Number(t.weight ?? 0)));

  const saveAssessmentTypes = (payload: { rows: Array<Record<string, unknown>>; deactivateIds: string[] }) => {
    saveAssessmentTypesMutation.mutate(payload, {
      onSuccess: () => toast('Assessment types saved.', 'success'),
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to save assessment types', 'error'),
    });
  };

  return (
    <AdminShell title="Assessment Types" eyebrow="Weight distribution per education stage">
      <AdminMetricStrip items={[{
        label: `${STAGE_TABS.find((s) => s.value === activeStage)?.label} Weight`,
        value: `${total}%`,
        detail: total === 100 ? 'Distribution valid' : 'Must equal 100%',
        tone: total === 100 ? 'green' : 'rose',
      }, {
        label: 'Total Types',
        value: String(schoolAssessmentTypes.filter((t) => t.isActive !== false).length),
        detail: 'Configured for this school',
        tone: 'blue',
      }]} />
      <div className="mb-4 flex flex-wrap gap-2">
        {STAGE_TABS.map((tab) => {
          const count = schoolAssessmentTypes.filter(
            (t) => normaliseStage(t.educationStage ?? t.scope) === tab.value && t.isActive !== false,
          ).length;
          return (
            <button
              key={tab.value}
              onClick={() => setActiveStage(tab.value)}
              className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black transition ${
                activeStage === tab.value
                  ? 'border-[#4338CA] bg-[#4338CA] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#4338CA] hover:text-[#4338CA]'
              }`}
            >
              {tab.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${activeStage === tab.value ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>
      {!activeSchool && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          Select a school in the top bar before adding or changing assessment types.
        </div>
      )}
      {groupTemplateCount > 0 && (
        <p className="mb-4 text-xs font-semibold text-slate-500">
          {groupTemplateCount} group template{groupTemplateCount === 1 ? '' : 's'} available. Templates are read-only; this page configures the selected school's assessment types.
        </p>
      )}
      <AssessmentTypeEditor
        key={activeStage}
        types={stageTypes}
        loading={saveAssessmentTypesMutation.isPending}
        disabled={!activeSchool}
        onSave={saveAssessmentTypes}
        defaultStage={activeStage}
        defaultAcademicYearId={defaultAcademicYearId}
      />
    </AdminShell>
  );
}

// â"€â"€â"€ Students â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

function useConsoleSubtitle() {
  const session = useAuthStore((s) => s.session);
  if (!session) return undefined;
  return `${roleLabel(session.user.role)} · ${session.user.email} · Production console`;
}

export function StudentsPage({ basePath = '/admin' }: { basePath?: string } = {}) {
  const subtitle = useConsoleSubtitle();
  const navigate = useNavigate();
  return (
    <AdminShell
      title="Student Management"
      eyebrow="Registry and lifecycle"
      subtitle={subtitle}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" className="rounded-xl" onClick={() => navigate(`${basePath}/students/import`)}>
            <Download className="h-4 w-4" /> Import Students
          </Button>
          <Button className="rounded-xl bg-[#4338CA]" onClick={() => navigate(`${basePath}/students/enrol`)}>
            <UserPlus className="h-4 w-4" /> Enrol Student
          </Button>
        </div>
      }
    >
      <StudentsTable basePath={basePath} />
    </AdminShell>
  );
}

const STUDENT_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'GRADUATED', label: 'Graduated' },
  { value: 'TRANSFERRED', label: 'Transferred' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

function StudentsTable({ basePath = '/admin' }: { basePath?: string }) {
  const t = useTableControls({ initialLimit: 20 });
  const { data, isLoading, isError, refetch } = useAdminStudentsPage(t.params) as unknown as {
    data?: { students: typeof adminStudents; meta?: { page?: number; limit?: number; total?: number; totalPages?: number } };
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
  };
  const apiStudents = data?.students ?? [];
  const meta = data?.meta;
  const total = Number(meta?.total ?? apiStudents.length);

  // Filters/search live above the table so they stay visible across empty/loading states.
  const toolbar = (
    <TableToolbar
      search={t.search}
      onSearch={t.setSearch}
      placeholder="Search by name or reg. no…"
      total={total}
      unit="students"
    >
      <select
        value={t.filters.status ?? ''}
        onChange={(e) => t.setFilter('status', e.target.value)}
        className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-600 outline-none transition hover:border-slate-300 focus:border-[#4338CA]"
      >
        {STUDENT_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </TableToolbar>
  );

  return (
    <div className="space-y-3">
      {toolbar}
      {isLoading ? (
        <SkeletonTable cols={10} />
      ) : isError ? (
        <DataError onRetry={refetch} />
      ) : !apiStudents.length ? (
        <EmptyState
          title={t.debouncedSearch || t.filters.status ? 'No matching students' : 'No students enrolled'}
          description={t.debouncedSearch || t.filters.status ? 'Try a different search or filter.' : 'Enrol students individually or import a CSV file.'}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" style={{ minWidth: 980 }}>
                <thead className="sticky top-0 bg-[#1E1B4B] text-[11px] font-black uppercase tracking-widest text-white">
                  <tr>
                    <SortHeader label="Reg. No." column="registrationNumber" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                    <SortHeader label="Name" column="name" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                    <th className="px-5 py-4">School</th>
                    <th className="px-5 py-4">Class</th>
                    <th className="px-5 py-4">Stage</th>
                    <SortHeader label="Status" column="status" activeSortBy={t.sortBy} sortDir={t.sortDir} onSort={t.toggleSort} />
                    <th className="px-5 py-4">Guardians</th>
                    <th className="px-5 py-4">Balance</th>
                    <th className="px-5 py-4">Risk</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {apiStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50">
                      <Td className="font-mono text-xs text-slate-500">{student.registration}</Td>
                      <Td><p className="font-black text-slate-900">{student.name}</p></Td>
                      <Td>{(student as any).schoolName || <span className="text-slate-400">Unassigned</span>}</Td>
                      <Td>{student.className || <span className="text-slate-400">No active class</span>}</Td>
                      <Td><Badge tone={student.stage === 'Primary' ? 'emerald' : student.stage === 'A-Level' ? 'amber' : 'blue'}>{student.stage}</Badge></Td>
                      <Td><Badge tone="emerald">{student.status}</Badge></Td>
                      <Td>{student.guardians}</Td>
                      <Td className="font-mono text-xs">TZS {Number(student.balance ?? 0).toLocaleString('en-US')}</Td>
                      <Td>
                        <Badge tone={student.risk === 'CRITICAL' ? 'rose' : student.risk === 'WATCH' ? 'amber' : 'emerald'}>
                          {student.risk}
                        </Badge>
                      </Td>
                      <Td>
                        <NavLink className="text-xs font-black text-[#4338CA] hover:underline" to={`${basePath}/students/${student.id}`}>Open</NavLink>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <DataPagination
            page={t.page}
            pageSize={t.limit}
            total={total}
            onPageChange={t.setPage}
            onPageSizeChange={t.setLimit}
            unit="students"
          />
        </>
      )}
    </div>
  );
}

// â"€â"€â"€ Enrol student â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const ENROL_STEPS = ['Identity', 'Admission', 'Class', 'Guardians', 'Portal', 'Review'];

type EnrolFormState = {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  residenceType: string;
  nationalId: string;
  admissionDate: string;
  admissionNumber: string;
  intakeStream: string;
  classId: string;
  academicYearId: string;
  guardianFirstName: string;
  guardianLastName: string;
  guardianRelationship: string;
  guardianPhone: string;
  guardianEmail: string;
};

const RELATIONSHIP_OPTIONS = [
  { value: 'FATHER', label: 'Father' },
  { value: 'MOTHER', label: 'Mother' },
  { value: 'GUARDIAN', label: 'Guardian' },
  { value: 'OTHER', label: 'Other' },
];

function safeDate(value: string, fallback: string) {
  return value || fallback;
}

export function EnrolStudentPage({ basePath = '/admin' }: { basePath?: string } = {}) {
  const navigate = useNavigate();
  const subtitle = useConsoleSubtitle();
  const { data: enrolClasses = [] as typeof adminClasses } = useAdminClasses() as unknown as { data: typeof adminClasses };
  const { data: academicYears = [] } = useAcademicYears();
  const createStudentMutation = useCreateStudentMutation();
  const submissionStarted = React.useRef(false);
  const [step, setStep] = useState(0);
  const today = new Date().toISOString().slice(0, 10);
  const defaultClassId = String(enrolClasses[0]?.id ?? '');
  const defaultYearId = String((academicYears[0] as any)?.id ?? '');
  const [form, setForm] = useState<EnrolFormState>({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'FEMALE',
    residenceType: '',
    nationalId: '',
    admissionDate: today,
    admissionNumber: '',
    intakeStream: 'science',
    classId: '',
    academicYearId: '',
    guardianFirstName: '',
    guardianLastName: '',
    guardianRelationship: 'GUARDIAN',
    guardianPhone: '',
    guardianEmail: '',
  });
  const activeClassId = form.classId || defaultClassId;
  const activeYearId = form.academicYearId || defaultYearId;

  const setEnrolField = (key: keyof EnrolFormState) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const setEnrolValue = (key: keyof EnrolFormState) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const prev = () => setStep((s) => Math.max(0, s - 1));
  const next = () => setStep((s) => Math.min(ENROL_STEPS.length - 1, s + 1));

  const submitStudent = () => {
    if (submissionStarted.current || createStudentMutation.isPending) return;
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast('Student first and last name are required', 'warning');
      setStep(0);
      return;
    }
    if (!form.dateOfBirth) {
      toast('Date of birth is required', 'warning');
      setStep(0);
      return;
    }
    if (!activeClassId || !activeYearId) {
      toast('Class and academic year are required', 'warning');
      setStep(2);
      return;
    }
    if (!form.residenceType) {
      toast('Choose Boarding or Day Scholar', 'warning');
      setStep(1);
      return;
    }
    if (!form.guardianFirstName.trim() || !form.guardianPhone.trim()) {
      toast('Primary guardian name and phone are required', 'warning');
      setStep(3);
      return;
    }

    submissionStarted.current = true;
    createStudentMutation.mutate({
      authUserId: `pending-student-${Date.now()}`,
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim() || undefined,
      lastName: form.lastName.trim(),
      dateOfBirth: safeDate(form.dateOfBirth, '2010-01-01'),
      gender: form.gender,
      residenceType: form.residenceType,
      nationality: 'Tanzanian',
      admissionDate: safeDate(form.admissionDate, today),
      classId: activeClassId,
      academicYearId: activeYearId,
      guardians: [{
        firstName: form.guardianFirstName.trim(),
        lastName: form.guardianLastName.trim() || form.lastName.trim(),
        relationship: form.guardianRelationship,
        phoneNumber: form.guardianPhone.trim(),
        email: form.guardianEmail.trim() || undefined,
        isPrimary: true,
      }],
    }, {
      onSuccess: (student: any) => {
        toast(`Student enrolled: ${student?.registrationNumber ?? 'record created'}`, 'success');
        if (student?.id) navigate(`${basePath}/students/${student.id}`, { replace: true });
        else navigate(`${basePath}/students`, { replace: true });
      },
      onError: (error) => {
        submissionStarted.current = false;
        const apiError = error as { status?: number; message?: string };
        const message = apiError.message ?? (error instanceof Error ? error.message : 'Failed to enrol student');
        if (apiError.status === 409) {
          toast(message, 'warning');
          navigate(`${basePath}/students`, { replace: true });
          return;
        }
        toast(message, 'error');
      },
    });
  };

  return (
    <AdminShell title="Enrol Student" eyebrow="Admission workflow" subtitle={subtitle}>
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm">
        <b className="text-[#00334f]">Enrol Student</b> adds a student who is joining the school now, with their class, guardian and portal account. This is where you choose whether the student is <b className="text-[#00334f]">in campus or off campus</b>.
        For a family that is only asking, use <b>New Inquiry</b> instead.
      </div>
      {/* Step progress bar */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="flex min-w-max items-center gap-0">
          {ENROL_STEPS.map((label, i) => (
            <div key={label} className="flex items-center">
              <button type="button" onClick={() => setStep(i)} className="flex items-center gap-2">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-black transition ${
                  i < step  ? 'bg-[#4338CA] text-white'
                : i === step ? 'bg-[#4338CA] text-white ring-4 ring-[#4338CA]/20'
                :              'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}>
                  {i < step ? 'âœ"' : i + 1}
                </span>
                <span className={`text-sm font-black transition ${i === step ? 'text-[#4338CA]' : 'text-slate-400'}`}>
                  {label}
                </span>
              </button>
              {i < ENROL_STEPS.length - 1 && (
                <div className={`mx-3 h-px w-10 transition-colors ${i < step ? 'bg-[#4338CA]' : 'bg-slate-200'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Step content */}
      {step === 0 && (
        <AdminFormSection title="Student Identity" subtitle="Personal details and legal identification">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="First Name" value={form.firstName} onChange={setEnrolField('firstName')} placeholder="e.g. Amina" />
            <Field label="Middle Name" value={form.middleName} onChange={setEnrolField('middleName')} placeholder="Optional" />
            <Field label="Last Name" value={form.lastName} onChange={setEnrolField('lastName')} placeholder="e.g. Baraka" />
            <Field label="Date of Birth" value={form.dateOfBirth} onChange={setEnrolField('dateOfBirth')} type="date" />
            <SelectField label="Gender" value={form.gender} onChange={setEnrolValue('gender')} options={[{ value: 'FEMALE', label: 'Female' }, { value: 'MALE', label: 'Male' }]} />
            <Field label="National ID / Birth Cert No." value={form.nationalId} onChange={setEnrolField('nationalId')} placeholder="e.g. 19XXXXXXXXXXXXXXXXX" />
          </div>
        </AdminFormSection>
      )}

      {step === 1 && (
        <AdminFormSection title="Admission Details" subtitle="School admission and intake records">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Admission Date" value={form.admissionDate} onChange={setEnrolField('admissionDate')} type="date" />
            <Field label="Admission Number" value={form.admissionNumber} onChange={setEnrolField('admissionNumber')} placeholder="Generated by system if blank" />
            <div className="md:col-span-3">
              <span className="text-[11px] font-black uppercase tracking-widest text-slate-500">Where will the student stay? *</span>
              <div className="mt-2"><ResidenceChoice value={form.residenceType as ResidenceType | ''} onChange={(v) => setEnrolValue('residenceType')(v)} /></div>
              {form.residenceType === 'BOARDING' && <p className="mt-2 text-xs font-semibold text-emerald-700">The student will appear in the matron and patron list to be given a dormitory.</p>}
            </div>
            <SelectField label="Intake Stream" value={form.intakeStream} onChange={setEnrolValue('intakeStream')} options={[
              { value: 'science',     label: 'Science'    },
              { value: 'arts',        label: 'Arts'       },
              { value: 'commercial',  label: 'Commercial' },
            ]} />
            <Field label="Previous School"  placeholder="e.g. Moshi Primary School" />
          </div>
        </AdminFormSection>
      )}

      {step === 2 && (
        <AdminFormSection title="Class Placement" subtitle="Academic year, form level, and class section">
          <div className="grid gap-4 md:grid-cols-3">
            <SelectField
              key={`year-${activeYearId}`}
              label="Academic Year"
              value={activeYearId}
              onChange={setEnrolValue('academicYearId')}
              options={(academicYears as any[]).map((year) => ({ value: String(year.id), label: String(year.name ?? year.year ?? year.id) }))}
            />
            <SelectField
              key={`class-${activeClassId}`}
              label="Class Section"
              value={activeClassId}
              onChange={setEnrolValue('classId')}
              options={enrolClasses.map((c: { id: string; name: string }) => ({ value: c.id, label: c.name }))}
            />
          </div>
        </AdminFormSection>
      )}

      {step === 3 && (
        <AdminFormSection title="Guardian Records" subtitle="Primary and secondary contact persons">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Guardian First Name" value={form.guardianFirstName} onChange={setEnrolField('guardianFirstName')} placeholder="e.g. Baraka" />
            <Field label="Guardian Last Name" value={form.guardianLastName} onChange={setEnrolField('guardianLastName')} placeholder="e.g. Juma" />
            <Field label="Phone Number" value={form.guardianPhone} onChange={setEnrolField('guardianPhone')} type="tel" placeholder="+255 7XX XXX XXX" />
            <SelectField label="Relationship" value={form.guardianRelationship} onChange={setEnrolValue('guardianRelationship')} options={RELATIONSHIP_OPTIONS} />
            <Field label="Email (for reports)" value={form.guardianEmail} onChange={setEnrolField('guardianEmail')} type="email" placeholder="Optional" />
          </div>
        </AdminFormSection>
      )}

      {step === 4 && (
        <AdminFormSection title="Portal Account" subtitle="Student portal access and credentials">
          <div className="space-y-4">
            <FeatureToggle
              label="Create portal account"
              description="Student can log in to view results and school notices"
              enabled
            />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Portal Link Status" value="Created after student auth account is linked" readOnly />
              <Field label="Registration Number" value="Generated on submit" readOnly />
            </div>
          </div>
        </AdminFormSection>
      )}

      {step === 5 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="font-display text-xl font-black text-slate-950">Review & Submit</h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">Verify all details before creating the student record.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {([
              ['First Name', form.firstName],
              ['Middle Name', form.middleName || '—'],
              ['Last Name', form.lastName],
              ['Date of Birth', form.dateOfBirth || '—'],
              ['Gender', form.gender || '—'],
              ['National ID', form.nationalId || '—'],
              ['Admission Date', form.admissionDate || '—'],
              ['Residence Type', form.residenceType === 'BOARDING' ? 'Boarding' : form.residenceType === 'DAY_SCHOLAR' ? 'Day Scholar' : '—'],
              ['Class', (enrolClasses.find((c) => c.id === form.classId)?.name ?? form.classId) || '—'],
              ['Guardian', form.guardianFirstName ? `${form.guardianFirstName} ${form.guardianLastName} · ${form.guardianPhone}` : '—'],
            ] as const).map(([label, val]) => (
              <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
                <p className="mt-1 font-black text-slate-900">{val}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center gap-3">
        {step > 0 && (
          <Button variant="secondary" className="rounded-xl" onClick={prev}>Back</Button>
        )}
        {step < ENROL_STEPS.length - 1 ? (
          <Button className="rounded-xl bg-[#4338CA]" onClick={next}>Next</Button>
        ) : (
          <Button className="rounded-xl bg-[#4338CA]" loading={createStudentMutation.isPending} disabled={submissionStarted.current} onClick={submitStudent}>
            <UserPlus className="h-4 w-4" /> Submit Enrolment
          </Button>
        )}
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Student profile â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function StudentAdminProfilePage({ basePath = '/admin' }: { basePath?: string } = {}) {
  const { id } = useParams();
  const subtitle = useConsoleSubtitle();
  const { data: student, isLoading } = useAdminStudent(id) as unknown as { data: (typeof adminStudents)[number] & { activeClassDetails?: any } | null; isLoading: boolean };
  const { data: guardians = [] } = useStudentGuardians(id) as unknown as { data: any[] };
  const { data: attendance = null } = useStudentAttendance(id) as unknown as { data: any };
  const { data: performance = [] } = useStudentPerformance(id) as unknown as { data: any[] };
  const { data: finance = null } = useStudentFinance(id) as unknown as { data: any };
  const { data: discipline = [] } = useStudentDiscipline(id) as unknown as { data: any[] };
  const { data: auditRaw = [] } = useAdminAuditEvents() as unknown as { data: any[] };
  const updateMutation = useUpdateStudentMutation();
  const addGuardianMutation = useAddGuardianMutation();
  const inviteMutation = useStudentPortalInviteMutation();
  const resetPortalMutation = useStudentPortalPasswordResetMutation();
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ firstName: '', middleName: '', lastName: '' });
  const [guardianForm, setGuardianForm] = useState({ name: '', phone: '', relationship: 'Parent' });

  React.useEffect(() => {
    if (student) {
      setEditForm({
        firstName: String((student as any).firstName ?? String(student.name ?? '').split(/\s+/)[0] ?? ''),
        middleName: String((student as any).middleName ?? ''),
        lastName: String((student as any).lastName ?? String(student.name ?? '').split(/\s+/).slice(1).join(' ') ?? ''),
      });
    }
  }, [student?.id]);

  if (isLoading) return <AdminShell title="Loading…" eyebrow="Admin student profile"><SkeletonTable cols={4} /></AdminShell>;
  if (!student) return <AdminShell title="Not Found" eyebrow="Admin student profile"><EmptyState title="Student not found" description="This student record does not exist." /></AdminShell>;

  const auditEvents = auditRaw.filter((e: any) =>
    String(e.entityId ?? '') === id || String(e.actorName ?? '').toLowerCase().includes(String(student.name ?? '').toLowerCase())
  );

  const toggle = (panel: string) => setActivePanel((p) => (p === panel ? null : panel));

  const handleUpdateIdentity = () => {
    const body = Object.fromEntries(Object.entries(editForm).filter(([, value]) => value.trim() !== ''));
    if (!body.firstName || !body.lastName) { toast('First and last name are required', 'warning'); return; }
    updateMutation.mutate({ id: id!, body }, {
      onSuccess: () => toast('Student updated', 'success'),
      onError: (error) => toast(errorMessage(error, 'Failed to update student identity.'), 'error'),
    });
  };

  const handleAddGuardian = () => {
    if (!guardianForm.name || !guardianForm.phone) { toast('Name and phone required', 'warning'); return; }
    addGuardianMutation.mutate({ studentId: id!, body: guardianForm as Record<string, unknown> }, {
      onSuccess: () => { toast('Guardian added', 'success'); setGuardianForm({ name: '', phone: '', relationship: 'Parent' }); },
      onError: () => toast('Failed to add guardian', 'error'),
    });
  };

  const panels = [
    { key: 'identity', label: 'Identity' },
    { key: 'guardians', label: 'Guardians' },
    { key: 'portal', label: 'Portal Account' },
    { key: 'attendance', label: 'Attendance' },
    { key: 'performance', label: 'Performance' },
    { key: 'lifecycle', label: 'Student Lifecycle' },
    { key: 'finance', label: 'Finance' },
    { key: 'discipline', label: 'Discipline' },
    { key: 'audit', label: 'Audit Trail' },
  ];

  return (
    <AdminShell title={student.name} eyebrow="Student profile" subtitle={subtitle}>
      <NavLink to={`${basePath}/students`} className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline mb-4 block">
        <ArrowLeft className="h-4 w-4" /> Back to Students
      </NavLink>

      <AdminMetricStrip items={[
        { label: 'Registration', value: String(student.registration ?? (student as any).admissionNumber ?? '—'), detail: String(student.className ?? ''), tone: 'blue' },
        { label: 'Status', value: String(student.status ?? 'ACTIVE'), detail: 'Registry', tone: 'green' },
        { label: 'Residence', value: (student as any).residenceType === 'BOARDING' ? 'Boarding' : (student as any).residenceType === 'DAY_SCHOLAR' ? 'Day Scholar' : 'Not classified', detail: 'Student type', tone: (student as any).residenceType ? 'blue' : 'amber' },
        { label: 'Guardians', value: String((guardians ?? []).length || (student.guardians ?? 0)), detail: 'on record', tone: 'blue' },
        { label: 'Balance', value: `TSh ${Number(finance?.balance ?? student.balance ?? 0).toLocaleString()}`, detail: 'Outstanding', tone: (finance?.balance ?? student.balance ?? 0) > 0 ? 'amber' : 'green' },
        { label: 'Risk', value: String(student.risk ?? 'LOW'), detail: 'Academic risk band', tone: student.risk === 'CRITICAL' ? 'rose' : 'amber' },
        { label: 'Portal', value: student.linked ? 'Linked' : 'Not linked', detail: 'Account', tone: student.linked ? 'green' : 'rose' },
      ]} />

      <div className="mt-gutter"><ResidenceCard studentId={id!} current={(student as any).residenceType ?? null} canChange={['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'PRINCIPAL', 'HEAD_OF_SCHOOL', 'ADMISSIONS'].includes(String(useAuthStore.getState().session?.user.role))} /></div>

      <section className="mt-gutter rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="student-class-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Current enrolment</p>
            <h2 id="student-class-heading" className="mt-1 font-display text-lg font-black text-ks-navy">Class details</h2>
          </div>
          {student.activeClassDetails?.name ? (
            <Badge tone="blue">Active class</Badge>
          ) : (
            <Badge tone="amber">No active class</Badge>
          )}
        </div>
        {student.activeClassDetails?.name ? (
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Class', student.activeClassDetails.name],
              ['Level', student.activeClassDetails.level != null ? `Level ${student.activeClassDetails.level}` : '—'],
              ['Stage', student.activeClassDetails.educationStage || '—'],
              ['Stream / Combination', [student.activeClassDetails.stream, student.activeClassDetails.combinationCode].filter(Boolean).join(' / ') || '—'],
              ['Academic year', student.activeClassDetails.academicYear || '—'],
              ['Term', student.activeClassDetails.term || '—'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</dt>
                <dd className="mt-1 text-sm font-bold text-slate-800">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm font-semibold text-slate-500">There is no active class enrolment recorded for this student.</p>
        )}
      </section>

      <div className="mt-gutter space-y-3">
        {panels.map(({ key, label }) => (
          <div key={key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <button
              onClick={() => toggle(key)}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-slate-50"
            >
              <span className="font-black text-slate-900">{label}</span>
              <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${activePanel === key ? 'rotate-180' : ''}`} />
            </button>
            {activePanel === key && (
              <div className="border-t border-slate-100 px-6 py-5">
                {key === 'identity' && (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <Field label="First Name" value={editForm.firstName} onChange={(e) => setEditForm((f) => ({ ...f, firstName: e.target.value }))} />
                      <Field label="Middle Name (optional)" value={editForm.middleName} onChange={(e) => setEditForm((f) => ({ ...f, middleName: e.target.value }))} />
                      <Field label="Last Name" value={editForm.lastName} onChange={(e) => setEditForm((f) => ({ ...f, lastName: e.target.value }))} />
                    </div>
                    <p className="text-xs font-semibold text-slate-500">Class and admission number are managed through enrolment and remain unchanged when editing identity.</p>
                    <Button className="rounded-xl bg-[#4338CA]" loading={updateMutation.isPending} onClick={handleUpdateIdentity}>Save Changes</Button>
                  </div>
                )}
                {key === 'guardians' && (
                  <div className="space-y-5">
                    {(guardians ?? []).length === 0 ? (
                      <p className="text-sm text-slate-500">No guardians on record.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            <tr>{['Name', 'Phone', 'Relationship'].map((h) => <th key={h} className="px-4 py-2 text-left">{h}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(guardians ?? []).map((g: any, i: number) => (
                              <tr key={i} className="hover:bg-slate-50">
                                <Td>{String(g.name ?? '—')}</Td>
                                <Td className="font-mono text-xs">{String(g.phone ?? g.phoneNumber ?? '—')}</Td>
                                <Td>{String(g.relationship ?? g.relation ?? '—')}</Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="mb-3 font-black text-slate-800">Add Guardian</p>
                      <div className="grid gap-3 md:grid-cols-3">
                        <Field label="Name" value={guardianForm.name} onChange={(e) => setGuardianForm((f) => ({ ...f, name: e.target.value }))} />
                        <Field label="Phone" value={guardianForm.phone} onChange={(e) => setGuardianForm((f) => ({ ...f, phone: e.target.value }))} />
                        <SelectField label="Relationship" value={guardianForm.relationship} onChange={(v) => setGuardianForm((f) => ({ ...f, relationship: v }))} options={[{ value: 'Parent', label: 'Parent' }, { value: 'Guardian', label: 'Guardian' }, { value: 'Sibling', label: 'Sibling' }, { value: 'Other', label: 'Other' }]} />
                      </div>
                      <div className="mt-3">
                        <Button className="rounded-xl bg-[#4338CA]" loading={addGuardianMutation.isPending} onClick={handleAddGuardian}><Plus className="h-4 w-4" /> Add</Button>
                      </div>
                    </div>
                  </div>
                )}
                {key === 'portal' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <p className="font-semibold text-slate-700">Portal account:</p>
                      <Badge tone={student.linked ? 'emerald' : 'slate'}>{student.linked ? 'Linked' : 'Not linked'}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => inviteMutation.mutate(id!, { onSuccess: () => toast('Invite sent', 'success'), onError: () => toast('Failed to send invite', 'error') })}
                        disabled={inviteMutation.isPending}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3730a3] disabled:opacity-40"
                      >
                        {inviteMutation.isPending ? 'Sending…' : 'Send Invite'}
                      </button>
                      <button
                        onClick={() => resetPortalMutation.mutate(id!, { onSuccess: () => toast('Portal password reset', 'warning'), onError: () => toast('Failed to reset', 'error') })}
                        disabled={resetPortalMutation.isPending}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Key className="h-4 w-4" /> {resetPortalMutation.isPending ? 'Resetting…' : 'Reset Portal Password'}
                      </button>
                    </div>
                  </div>
                )}
                {key === 'attendance' && (
                  <div>
                    {!attendance ? (
                      <p className="text-sm text-slate-500">No attendance data available.</p>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-3">
                        {[
                          { label: 'Present', value: String(attendance.present ?? '—') },
                          { label: 'Absent', value: String(attendance.absent ?? '—') },
                          { label: 'Rate', value: `${String(attendance.rate ?? attendance.attendanceRate ?? '—')}%` },
                        ].map(({ label, value }) => (
                          <div key={label} className="rounded-xl border border-slate-200 p-4 text-center">
                            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</p>
                            <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {key === 'performance' && (
                  <div>
                    {(performance ?? []).length === 0 ? (
                      <p className="text-sm text-slate-500">No performance records.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            <tr>{['Subject', 'Score', 'Grade', 'Term'].map((h) => <th key={h} className="px-4 py-2 text-left">{h}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(performance ?? []).map((p: any, i: number) => (
                              <tr key={i}>
                                <Td>{String(p.subject ?? p.subjectName ?? '—')}</Td>
                                <Td className="font-mono">{String(p.score ?? p.marks ?? '—')}</Td>
                                <Td><Badge tone={p.grade === 'A' ? 'emerald' : p.grade === 'F' ? 'rose' : 'blue'}>{String(p.grade ?? '—')}</Badge></Td>
                                <Td>{String(p.term ?? p.termName ?? '—')}</Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {key === 'lifecycle' && (
                  <StudentLifecyclePanel
                    student={student as any}
                    attendance={attendance}
                    performance={performance ?? []}
                    finance={finance}
                    discipline={discipline ?? []}
                    guardians={guardians ?? []}
                  />
                )}
                {key === 'finance' && (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 p-4">
                        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Outstanding Balance</p>
                        <p className="mt-1 text-2xl font-black text-slate-900">TSh {Number(finance?.balance ?? student.balance ?? 0).toLocaleString()}</p>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-4">
                        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Total Paid</p>
                        <p className="mt-1 text-2xl font-black text-slate-900">TSh {Number(finance?.totalPaid ?? 0).toLocaleString()}</p>
                      </div>
                    </div>
                    {(finance?.transactions ?? []).length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            <tr>{['Date', 'Description', 'Amount', 'Type'].map((h) => <th key={h} className="px-4 py-2 text-left">{h}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(finance?.transactions ?? []).map((t: any, i: number) => (
                              <tr key={i}>
                                <Td className="font-mono text-xs">{String(t.date ?? '—').slice(0, 10)}</Td>
                                <Td>{String(t.description ?? t.desc ?? '—')}</Td>
                                <Td className="font-mono">TSh {Number(t.amount ?? 0).toLocaleString()}</Td>
                                <Td><Badge tone={t.type === 'payment' ? 'emerald' : 'amber'}>{String(t.type ?? 'charge')}</Badge></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {key === 'discipline' && (
                  <div>
                    {(discipline ?? []).length === 0 ? (
                      <p className="text-sm text-slate-500">No discipline records.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            <tr>{['Date', 'Incident', 'Severity', 'Action'].map((h) => <th key={h} className="px-4 py-2 text-left">{h}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(discipline ?? []).map((d: any, i: number) => (
                              <tr key={i}>
                                <Td className="font-mono text-xs">{String(d.date ?? '—').slice(0, 10)}</Td>
                                <Td>{String(d.incident ?? d.description ?? '—')}</Td>
                                <Td><Badge tone={d.severity === 'HIGH' ? 'rose' : d.severity === 'MEDIUM' ? 'amber' : 'slate'}>{String(d.severity ?? 'LOW')}</Badge></Td>
                                <Td>{String(d.action ?? d.resolution ?? '—')}</Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {key === 'audit' && (
                  <div>
                    {auditEvents.length === 0 ? (
                      <p className="text-sm text-slate-500">No audit events for this student.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-widest text-slate-500">
                            <tr>{['Time', 'Action', 'Actor', 'Details'].map((h) => <th key={h} className="px-4 py-2 text-left">{h}</th>)}</tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {auditEvents.slice(0, 20).map((e: any, i: number) => (
                              <tr key={i}>
                                <Td className="font-mono text-xs whitespace-nowrap">{String(e.createdAt ?? e.timestamp ?? '').slice(0, 19).replace('T', ' ')}</Td>
                                <Td><Badge tone="blue">{String(e.action ?? e.event ?? '—')}</Badge></Td>
                                <Td>{String(e.actorName ?? e.actor ?? '—')}</Td>
                                <Td className="max-w-[200px] truncate text-xs text-slate-500">{String(e.details ?? e.metadata ?? '—')}</Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Fee categories â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function AdminFeeCategoriesPage() {
  const { data: rawCategories = [], isLoading, isError, refetch } = useFeeCategories() as unknown as { data: Array<Record<string, unknown>>; isLoading: boolean; isError: boolean; refetch: () => void };
  const createMutation = useCreateFeeCategoryMutation();
  const updateMutation = useUpdateFeeCategoryMutation();
  const deleteMutation = useDeleteFeeCategoryMutation();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: '', description: '', isOptional: false, isBillablePerTerm: true });
  const [editForm, setEditForm] = useState({ name: '', description: '', isOptional: false, isBillablePerTerm: true, isActive: true });

  const categories = (rawCategories ?? []).map((c) => ({
    id: String(c.id ?? ''),
    code: String(c.code ?? c.id ?? ''),
    name: String(c.name ?? ''),
    description: String(c.description ?? ''),
    isOptional: Boolean(c.isOptional ?? !(c.mandatory)),
    isBillablePerTerm: c.frequency === 'Per Term' || Boolean(c.isBillablePerTerm ?? true),
    active: Boolean(c.active ?? c.isActive ?? true),
    used: Number(c.usedByStructures ?? c.used ?? 0),
  }));

  const handleCreate = () => {
    if (!createForm.name.trim()) { toast('Category name is required', 'warning'); return; }
    createMutation.mutate({ name: createForm.name, description: createForm.description || undefined, isOptional: createForm.isOptional, isBillablePerTerm: createForm.isBillablePerTerm }, {
      onSuccess: () => { toast('Fee category created', 'success'); setCreateForm({ name: '', description: '', isOptional: false, isBillablePerTerm: true }); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to create fee category', 'error'),
    });
  };

  const openEdit = (cat: (typeof categories)[number]) => {
    setEditForm({ name: cat.name, description: cat.description, isOptional: cat.isOptional, isBillablePerTerm: cat.isBillablePerTerm, isActive: cat.active });
    setEditingId(cat.id);
  };

  const handleUpdate = (id: string) => {
    updateMutation.mutate({ id, payload: { name: editForm.name, description: editForm.description || undefined, isOptional: editForm.isOptional, isBillablePerTerm: editForm.isBillablePerTerm, isActive: editForm.isActive } }, {
      onSuccess: () => { toast('Fee category updated', 'success'); setEditingId(null); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to update fee category', 'error'),
    });
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => { toast('Fee category deleted', 'warning'); setPendingDeleteId(null); },
      onError: (e: any) => { toast(e?.response?.data?.message ?? 'Failed to delete fee category', 'error'); setPendingDeleteId(null); },
    });
  };

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 text-sm font-semibold text-slate-700">
      <span className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors ${checked ? 'bg-[#4338CA]' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );

  if (isLoading) return <AdminShell title="Fee Categories" eyebrow="Finance setup"><SkeletonTable cols={5} /></AdminShell>;
  if (isError) return <AdminShell title="Fee Categories" eyebrow="Finance setup"><DataError onRetry={refetch} /></AdminShell>;
  return (
    <AdminShell title="Fee Categories" eyebrow="Finance setup with dependency safety">
      {/* Create form */}
      <AdminFormSection title="Add Fee Category" subtitle="Code is auto-generated from name. Amounts are set per fee structure, not on the category.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name *" value={createForm.name} onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Tuition Fee" />
          <Field label="Description" value={createForm.description} onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))} placeholder="Optional description" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-6">
          <Toggle checked={createForm.isOptional} onChange={(v) => setCreateForm((f) => ({ ...f, isOptional: v }))} label={createForm.isOptional ? 'Optional fee' : 'Mandatory fee'} />
          <Toggle checked={createForm.isBillablePerTerm} onChange={(v) => setCreateForm((f) => ({ ...f, isBillablePerTerm: v }))} label={createForm.isBillablePerTerm ? 'Billed per term' : 'One-time fee'} />
          <Button className="rounded-xl bg-[#4338CA]" loading={createMutation.isPending} onClick={handleCreate}>
            <Plus className="h-4 w-4" /> Create Category
          </Button>
        </div>
      </AdminFormSection>

      {/* Table */}
      <AdminDataTable columns={['Code', 'Name', 'Type', 'Billing', 'Used By', 'Active', 'Actions']}>
        {categories.length === 0 && (
          <tr><td colSpan={7} className="px-5 py-6 text-center text-sm text-slate-500">No fee categories yet — add one above.</td></tr>
        )}
        {categories.map((cat) => (
          <React.Fragment key={cat.id}>
            <tr className={`hover:bg-slate-50 ${editingId === cat.id ? 'bg-indigo-50/60' : ''}`}>
              <Td className="font-mono text-xs font-bold text-slate-500">{cat.code}</Td>
              <Td><p className="font-black text-slate-900">{cat.name}</p>{cat.description && <p className="text-[11px] text-slate-400">{cat.description}</p>}</Td>
              <Td><Badge tone={cat.isOptional ? 'blue' : 'rose'}>{cat.isOptional ? 'Optional' : 'Mandatory'}</Badge></Td>
              <Td><Badge tone={cat.isBillablePerTerm ? 'emerald' : 'amber'}>{cat.isBillablePerTerm ? 'Per Term' : 'One-time'}</Badge></Td>
              <Td className="text-sm text-slate-600">{cat.used} structure{cat.used !== 1 ? 's' : ''}</Td>
              <Td><Badge tone={cat.active ? 'emerald' : 'rose'}>{cat.active ? 'Active' : 'Inactive'}</Badge></Td>
              <Td>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => editingId === cat.id ? setEditingId(null) : openEdit(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1 text-xs font-black text-indigo-600 hover:bg-indigo-50"
                  >
                    <Edit2 className="h-3 w-3" /> {editingId === cat.id ? 'Cancel' : 'Edit'}
                  </button>
                  {pendingDeleteId === cat.id ? (
                    <span className="flex items-center gap-1">
                      <button onClick={() => handleDelete(cat.id)} disabled={deleteMutation.isPending}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-40">
                        {deleteMutation.isPending ? '…' : 'Yes'}
                      </button>
                      <button onClick={() => setPendingDeleteId(null)} className="rounded-lg border px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">No</button>
                    </span>
                  ) : (
                    <button onClick={() => setPendingDeleteId(cat.id)} disabled={cat.used > 0}
                      title={cat.used > 0 ? 'Remove from fee structures first' : 'Delete'}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-black text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40">
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  )}
                </div>
              </Td>
            </tr>
            {editingId === cat.id && (
              <tr className="bg-indigo-50/40">
                <td colSpan={7} className="px-5 py-4">
                  <div className="space-y-3">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="Name *" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
                      <Field label="Description" value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} />
                    </div>
                    <div className="flex flex-wrap items-center gap-6">
                      <Toggle checked={editForm.isOptional} onChange={(v) => setEditForm((f) => ({ ...f, isOptional: v }))} label={editForm.isOptional ? 'Optional fee' : 'Mandatory fee'} />
                      <Toggle checked={editForm.isBillablePerTerm} onChange={(v) => setEditForm((f) => ({ ...f, isBillablePerTerm: v }))} label={editForm.isBillablePerTerm ? 'Billed per term' : 'One-time fee'} />
                      <Toggle checked={editForm.isActive} onChange={(v) => setEditForm((f) => ({ ...f, isActive: v }))} label={editForm.isActive ? 'Active' : 'Inactive'} />
                      <Button className="rounded-xl bg-[#4338CA]" loading={updateMutation.isPending} onClick={() => handleUpdate(cat.id)}>Save Changes</Button>
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </React.Fragment>
        ))}
      </AdminDataTable>
    </AdminShell>
  );
}

// â"€â"€â"€ Performance engine â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function PerformanceEngineAdminPage() {
  const runMutation = useRunEngineAdminMutation();
  const [thresholds, setThresholds] = useState({ failure: '35', atRisk: '48', excellence: '85', maxPairs: '20', strategy: 'buddy' });
  const set = (k: keyof typeof thresholds) => (e: React.ChangeEvent<HTMLInputElement>) => setThresholds((p) => ({ ...p, [k]: e.target.value }));

  const handleRun = () => {
    toast('Performance engine started…', 'info');
    runMutation.mutate({ scope: 'WHOLE_SCHOOL', thresholds: { failure: Number(thresholds.failure), atRisk: Number(thresholds.atRisk), excellence: Number(thresholds.excellence), maxPairs: Number(thresholds.maxPairs), strategy: thresholds.strategy } }, {
      onSuccess: (result) => {
        const r = result as Record<string, unknown> | undefined;
        const processed = r?.studentsProcessed ?? r?.count ?? 'all';
        toast(`Engine run complete — ${processed} students processed`, 'success');
      },
      onError: () => toast('Engine run failed. Please check service logs.', 'error'),
    });
  };

  return (
    <AdminShell title="Performance Engine" eyebrow="Thresholds, pairing rules, manual run">
      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-gutter">
          <AdminFormSection title="Risk Thresholds" subtitle="Score boundaries that trigger at-risk classification">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Failure Boundary (%)" type="number" value={thresholds.failure} onChange={set('failure')} />
              <Field label="At-Risk Boundary (%)" type="number" value={thresholds.atRisk} onChange={set('atRisk')} />
              <Field label="Excellence Boundary (%)" type="number" value={thresholds.excellence} onChange={set('excellence')} />
            </div>
          </AdminFormSection>
          <AdminFormSection title="Pairing Rules" subtitle="Conditions for peer-pairing and intervention matching">
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField label="Pairing Strategy" value={thresholds.strategy} onChange={(v) => setThresholds((p) => ({ ...p, strategy: v }))} options={[{ value: 'buddy', label: 'Peer buddy (same class)' }, { value: 'mentor', label: 'Cross-class mentor' }]} />
              <Field label="Max Pairs Per Run" type="number" value={thresholds.maxPairs} onChange={set('maxPairs')} />
            </div>
          </AdminFormSection>
        </div>
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Manual Trigger</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">Runs a full analysis pass across all enrolled students.</p>
          {runMutation.isPending && (
            <div className="mt-4 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full animate-pulse rounded-full bg-[#4338CA]" style={{ width: '60%' }} />
              </div>
              <span className="text-xs font-bold text-slate-500">Running…</span>
            </div>
          )}
          <Button className="mt-4 w-full rounded-xl bg-[#4338CA]" loading={runMutation.isPending} onClick={handleRun}>
            <Play className="h-4 w-4" /> {runMutation.isPending ? 'Running…' : 'Run Engine Now'}
          </Button>
        </div>
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Notification templates â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function NotificationTemplatesPage() {
  const { data: apiTemplates = [] as typeof notificationTemplates } = useNotificationTemplates() as unknown as { data: typeof notificationTemplates };
  return (
    <AdminShell title="Notification Templates" eyebrow="SMS, email, push, in-app">
      <AdminDataTable columns={['Name', 'Channel', 'Event Type', 'Status', 'Last Edited', 'Editor', 'Actions']}>
        {apiTemplates.map((tpl) => (
          <tr key={tpl.id} className="hover:bg-slate-50">
            <Td><p className="font-black text-slate-900">{tpl.name}</p></Td>
            <Td><Badge tone="blue">{tpl.channel}</Badge></Td>
            <Td className="font-mono text-xs text-slate-500">{tpl.eventType}</Td>
            <Td><Badge tone="emerald">{tpl.status}</Badge></Td>
            <Td className="text-xs text-slate-400">{tpl.lastEdited.slice(0, 10)}</Td>
            <Td>{tpl.editor}</Td>
            <Td>
              <NavLink className="text-xs font-black text-[#4338CA] hover:underline" to={`/admin/notifications/templates/${tpl.id}`}>Edit</NavLink>
            </Td>
          </tr>
        ))}
      </AdminDataTable>
    </AdminShell>
  );
}

export function NotificationTemplateDetailPage() {
  const { id } = useParams();
  const { data: apiTemplates = [] as typeof notificationTemplates, isLoading } = useNotificationTemplates() as unknown as { data: typeof notificationTemplates; isLoading: boolean };
  const saveMutation = useUpdateNotificationTemplateMutation();

  if (isLoading) return <AdminShell title="Loading…" eyebrow="Template editor"><SkeletonTable cols={3} /></AdminShell>;
  const tpl = apiTemplates.find((t) => t.id === id) ?? null;
  if (!tpl) return <AdminShell title="Not Found" eyebrow="Template editor"><EmptyState title="Template not found" description="This notification template does not exist." /></AdminShell>;

  const handleSave = (body: string) => {
    saveMutation.mutate({ id: tpl.id!, payload: { body } }, {
      onSuccess: () => toast('Template saved', 'success'),
      onError: () => toast('Failed to save template', 'error'),
    });
  };

  return (
    <AdminShell title={tpl.name} eyebrow="Template editor">
      <NavLink to="/admin/notifications/templates" className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline mb-4 block">
        <ArrowLeft className="h-4 w-4" /> Back to Templates
      </NavLink>
      <NotificationTemplateEditor template={tpl} onSave={handleSave} />
      {saveMutation.isPending && (
        <p className="mt-2 text-sm font-semibold text-slate-500">Saving…</p>
      )}
    </AdminShell>
  );
}

export function SendManualNotificationPage() {
  const sendMutation = useSendManualNotificationMutation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ audience: 'parents', channel: 'SMS', priority: 'normal', body: '' });
  const setField = (k: keyof typeof form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSend = () => {
    if (!form.body.trim()) { toast('Message body is required', 'error'); return; }
    sendMutation.mutate({ audience: form.audience, channel: form.channel, priority: form.priority, body: form.body }, {
      onSuccess: () => { toast('Notification sent successfully', 'success'); navigate('/admin/notifications/logs'); },
      onError: () => toast('Failed to send notification. Check notification service logs.', 'error'),
    });
  };

  return (
    <AdminShell title="Send Manual Notification" eyebrow="Controlled communication">
      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        <AdminFormSection title="Message" subtitle="Audience, channel, body, and schedule">
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField label="Audience" options={[{ value: 'all', label: 'All staff and guardians' }, { value: 'parents', label: 'Parents / guardians only' }, { value: 'teachers', label: 'Teachers only' }, { value: 'class', label: 'Specific class' }]} value={form.audience} onChange={setField('audience')} />
            <SelectField label="Channel" options={[{ value: 'SMS', label: 'SMS' }, { value: 'Email', label: 'Email' }, { value: 'Push', label: 'Push (app)' }, { value: 'All', label: 'All channels' }]} value={form.channel} onChange={setField('channel')} />
            <SelectField label="Priority" options={[{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }, { value: 'urgent', label: 'Urgent' }]} value={form.priority} onChange={setField('priority')} />
          </div>
          <textarea className="mt-4 h-36 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-semibold outline-none transition focus:border-[#4338CA] focus:bg-white" placeholder="Message body…" value={form.body} onChange={(e) => setField('body')(e.target.value)} />
          <div className="mt-4 flex gap-3">
            <Button className="rounded-xl bg-[#4338CA]" disabled={sendMutation.isPending} onClick={handleSend}>
              {sendMutation.isPending ? 'Sending…' : 'Send Notification'}
            </Button>
            <Button variant="secondary" className="rounded-xl" onClick={() => navigate(-1)}>Cancel</Button>
          </div>
        </AdminFormSection>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Delivery Preview</p>
          <p className="mt-2 text-sm font-semibold text-slate-700">Audience: <span className="font-black">{form.audience}</span></p>
          <p className="mt-1 text-sm font-semibold text-slate-700">Channel: <span className="font-black">{form.channel}</span></p>
          <p className="mt-1 text-sm font-semibold text-slate-700">Priority: <span className="font-black">{form.priority}</span></p>
          {form.body && <p className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">{form.body}</p>}
        </div>
      </div>
    </AdminShell>
  );
}

export function NotificationLogsPage() {
  const { data: apiLogs = [] as typeof notificationLogs } = useNotificationLogs() as unknown as { data: typeof notificationLogs };
  return (
    <AdminShell title="Notification Logs" eyebrow="Delivery inspection">
      <AdminDataTable columns={['Time', 'Channel', 'Recipient', 'Event', 'Status', 'Attempts', 'Provider']}>
        {apiLogs.map((log) => (
          <tr key={log.id} className="hover:bg-slate-50">
            <Td className="text-xs text-slate-400">
              {log.time && !log.time.startsWith('[object')
                ? new Date(log.time).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
                : '—'}
            </Td>
            <Td><Badge tone="blue">{log.channel}</Badge></Td>
            <Td className="font-mono text-xs text-slate-500">{log.recipient}</Td>
            <Td className="text-xs">{log.eventType.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}</Td>
            <Td><Badge tone={log.status === 'FAILED' ? 'rose' : 'emerald'}>{log.status}</Badge></Td>
            <Td>{log.attempts}</Td>
            <Td className="text-xs text-slate-500">{log.provider || '—'}</Td>
          </tr>
        ))}
      </AdminDataTable>
    </AdminShell>
  );
}

// â"€â"€â"€ Analytics & reports â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export { AdminAnalyticsPage } from '../../analytics/pages/AdminAnalyticsPage';

export function AdminReportsPage() {
  const { data: apiReportJobs = [] as typeof reportJobs } = useAdminReportJobs() as unknown as { data: typeof reportJobs };
  return (
    <AdminShell title="Generate Any Report" eyebrow="Report jobs and downloads">
      <AdminDataTable columns={['Report', 'Status', 'Requested By', 'Role', 'Scope', 'Format', 'Created', 'Actions']}>
        {apiReportJobs.map((job) => (
          <tr key={job.id} className="hover:bg-slate-50">
            <Td><p className="font-black text-slate-900">{job.name}</p></Td>
            <Td><Badge tone={job.status === 'COMPLETED' ? 'emerald' : 'amber'}>{job.status}</Badge></Td>
            <Td>{job.requestedBy}</Td>
            <Td><Badge tone="blue">{job.role}</Badge></Td>
            <Td className="text-xs">{job.scope}</Td>
            <Td className="font-mono text-xs">{job.format}</Td>
            <Td className="text-xs text-slate-400">{job.created.slice(0, 10)}</Td>
            <Td>
              <NavLink className="text-xs font-black text-[#4338CA] hover:underline" to={`/admin/reports/${job.id}`}>Open</NavLink>
            </Td>
          </tr>
        ))}
      </AdminDataTable>
    </AdminShell>
  );
}

export function AdminReportDetailPage() {
  const { id } = useParams();
  const { data: apiReportJobs = [] as typeof reportJobs, isLoading } = useAdminReportJobs() as unknown as { data: typeof reportJobs; isLoading: boolean };
  const [downloading, setDownloading] = useState(false);

  if (isLoading) return <AdminShell title="Loading…" eyebrow="Report detail"><SkeletonTable cols={3} /></AdminShell>;
  const job = apiReportJobs.find((r) => r.id === id) ?? null;
  if (!job) return <AdminShell title="Not Found" eyebrow="Report detail"><EmptyState title="Report not found" description="This report job does not exist." /></AdminShell>;

  const handleDownload = async () => {
    if (job.status !== 'COMPLETED') { toast('Report is still processing', 'warning'); return; }
    setDownloading(true);
    try {
      await downloadReportWhenReady(job.id, `${job.name}.${job.format?.toLowerCase() ?? 'pdf'}`);
      toast(`${job.name} downloaded`, 'success');
    } catch {
      toast('Failed to download report', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AdminShell title={job.name} eyebrow="Report detail">
      <AdminMetricStrip items={[
        { label: 'Status', value: job.status, detail: job.format },
        { label: 'Scope', value: job.scope, detail: job.role },
        { label: 'Requested', value: job.requestedBy, detail: job.created.slice(0, 10) },
      ]} />
      <div className="max-w-sm">
        <ReportWorkflow
          title={job.name}
          description={`${job.scope} · requested by ${job.requestedBy}`}
          format={job.format ?? 'PDF'}
          rows={[{ id: job.id, report: job.name, status: job.status, scope: job.scope, role: job.role, requestedBy: job.requestedBy, createdAt: job.created }]}
          disabled={job.status !== 'COMPLETED'}
          busy={downloading}
          onDownload={handleDownload}
        />
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Audit â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function FinanceAuditAdminPage() {
  return <AdminShell title="Financial Audit Log" eyebrow="Immutable finance events"><AuditPanel /></AdminShell>;
}

export function SystemAuditPage() {
  return (
    <AdminShell title="System Audit Log" eyebrow="Auth and system events">
      <AuditPanel />
    </AdminShell>
  );
}

function toLabel(s: unknown): string {
  if (typeof s !== 'string') return '';
  return s.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

function formatAuditTime(raw: string): string {
  if (!raw || raw.startsWith('[object')) return 'Unknown time';
  try {
    return new Date(raw).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return raw.slice(0, 16).replace('T', ' ');
  }
}

function actionTone(action: string): string {
  const a = action.toUpperCase();
  if (a.includes('DELET') || a.includes('REMOV') || a.includes('REVOK')) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (a.includes('CREAT') || a.includes('ADD') || a.includes('PUBLISH')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (a.includes('LOGIN') || a.includes('UNLOCK') || a.includes('ACTIV')) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-indigo-50 text-indigo-700 border-indigo-200';
}

type AuditEvent = typeof adminAuditEvents[number];

function AuditEventCard({ event }: { event: AuditEvent }) {
  const [open, setOpen] = useState(false);
  const raw = event.payload as Record<string, unknown>;

  const actionLabel    = toLabel(event.action);
  const actorLabel     = toLabel(event.actor);
  const entityLabel    = event.entity && event.entity !== 'System' ? event.entity : '';
  const entityId       = typeof raw?.entityId       === 'string' ? raw.entityId       : '';
  const ipAddress      = typeof raw?.ipAddress       === 'string' ? raw.ipAddress       : '';
  const performedById  = typeof raw?.performedById   === 'string' ? raw.performedById   : '';
  const previousValue  = raw?.previousValue  ?? null;
  const newValue       = raw?.newValue       ?? null;
  const metadata       = raw?.metadata && typeof raw.metadata === 'object'
    ? Object.entries(raw.metadata as Record<string, unknown>)
    : [];
  const hasDetails = previousValue !== null || newValue !== null || metadata.length > 0 || performedById;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        className="flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-slate-50/60"
        onClick={() => hasDetails && setOpen((v) => !v)}
        style={{ cursor: hasDetails ? 'pointer' : 'default' }}
      >
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50">
          <Shield className="h-4 w-4 text-[#4338CA]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
            {formatAuditTime(event.time)}
          </p>
          <h3 className="mt-0.5 font-display text-lg font-black text-slate-950">{actionLabel}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-500">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-black ${actionTone(event.action)}`}>
              {event.action}
            </span>
            {actorLabel && <span>{actorLabel}</span>}
            {entityLabel && <><span className="text-slate-300">·</span><span>{entityLabel}</span></>}
            {entityId && <span className="font-mono text-xs text-slate-400">{entityId.slice(0, 8)}…</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          {ipAddress && (
            <span className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-400 sm:inline">
              {ipAddress}
            </span>
          )}
          {hasDetails && (
            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          )}
        </div>
      </button>

      {open && hasDetails && (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 p-5">
          {(previousValue !== null || newValue !== null) && (
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">Before</p>
                {previousValue !== null
                  ? <pre className="max-h-40 overflow-auto rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs font-mono text-rose-700">
                      {JSON.stringify(previousValue, null, 2)}
                    </pre>
                  : <p className="text-sm font-semibold italic text-slate-400">No prior state</p>}
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">After</p>
                {newValue !== null
                  ? <pre className="max-h-40 overflow-auto rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-mono text-emerald-700">
                      {JSON.stringify(newValue, null, 2)}
                    </pre>
                  : <p className="text-sm font-semibold italic text-slate-400">No new state</p>}
              </div>
            </div>
          )}
          {(metadata.length > 0 || performedById) && (
            <div className="flex flex-wrap gap-4 text-xs">
              {metadata.map(([k, v]) => (
                <div key={k}>
                  <span className="font-black uppercase tracking-widest text-slate-400">{toLabel(k)}: </span>
                  <span className="font-semibold text-slate-700">{String(v)}</span>
                </div>
              ))}
              {performedById && (
                <div>
                  <span className="font-black uppercase tracking-widest text-slate-400">Actor ID: </span>
                  <span className="font-mono font-semibold text-slate-500">{performedById.slice(0, 8)}…</span>
                </div>
              )}
              {ipAddress && (
                <div className="sm:hidden">
                  <span className="font-black uppercase tracking-widest text-slate-400">IP: </span>
                  <span className="font-mono font-semibold text-slate-500">{ipAddress}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AuditPanel() {
  const { data: apiAudit = [] as typeof adminAuditEvents } = useAdminAuditEvents() as unknown as { data: typeof adminAuditEvents };
  if (!apiAudit.length) {
    return <p className="text-sm font-semibold text-slate-400">No audit events found.</p>;
  }
  return (
    <div className="space-y-3">
      {apiAudit.map((event) => (
        <AuditEventCard key={event.id} event={event} />
      ))}
    </div>
  );
}

// â"€â"€â"€ System settings â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function SystemSettingsPage() {
  const { data: apiSettings } = useSystemSettings() as unknown as { data: Record<string, unknown> | undefined };
  const saveMutation = useUpdateSystemSettingsMutation();
  const s = apiSettings ?? {};

  const [form, setForm] = useState({
    schoolName: String(s.schoolName ?? s.name ?? 'Kilimanjaro Schools'),
    email: String(s.email ?? s.officialEmail ?? 'info@ks.ac.tz'),
    phone: String(s.phone ?? s.contactPhone ?? '+255 27 275 0000'),
    location: String(s.location ?? s.physicalLocation ?? 'Moshi, Kilimanjaro, Tanzania'),
    minPasswordLength: String(s.minPasswordLength ?? '8'),
    sessionTimeout: String(s.sessionTimeout ?? '60'),
    loginLockout: String(s.loginLockout ?? '5'),
    smsProvider: String(s.smsProvider ?? 'beem'),
    emailProvider: String(s.emailProvider ?? 'sendgrid'),
  });

  useEffect(() => {
    if (apiSettings) {
      const s2 = apiSettings as Record<string, unknown>;
      setForm({ schoolName: String(s2.schoolName ?? s2.name ?? form.schoolName), email: String(s2.email ?? s2.officialEmail ?? form.email), phone: String(s2.phone ?? s2.contactPhone ?? form.phone), location: String(s2.location ?? form.location), minPasswordLength: String(s2.minPasswordLength ?? form.minPasswordLength), sessionTimeout: String(s2.sessionTimeout ?? form.sessionTimeout), loginLockout: String(s2.loginLockout ?? form.loginLockout), smsProvider: String(s2.smsProvider ?? form.smsProvider), emailProvider: String(s2.emailProvider ?? form.emailProvider) });
    }
  }, [!!apiSettings]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSave = () => {
    saveMutation.mutate({ ...form, minPasswordLength: Number(form.minPasswordLength), sessionTimeout: Number(form.sessionTimeout), loginLockout: Number(form.loginLockout) }, {
      onSuccess: () => toast('System settings saved', 'success'),
      onError: () => toast('Failed to save settings', 'error'),
    });
  };

  return (
    <AdminShell title="System Settings" eyebrow="Infrastructure, providers, security">
      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-gutter">
          <AdminFormSection title="School Identity" subtitle="Official name, contact details, and branding">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="School Name" value={form.schoolName} onChange={set('schoolName')} />
              <Field label="Official Email" type="email" value={form.email} onChange={set('email')} />
              <Field label="Contact Phone" type="tel" value={form.phone} onChange={set('phone')} />
              <Field label="Physical Location" value={form.location} onChange={set('location')} />
            </div>
          </AdminFormSection>

          <AdminFormSection title="Security Policy" subtitle="Password rules, session management, and access controls">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Min Password Length" type="number" value={form.minPasswordLength} onChange={set('minPasswordLength')} />
              <Field label="Session Timeout (min)" type="number" value={form.sessionTimeout} onChange={set('sessionTimeout')} />
              <Field label="Login Lockout (attempts)" type="number" value={form.loginLockout} onChange={set('loginLockout')} />
            </div>
          </AdminFormSection>

          <AdminFormSection title="Notification Providers" subtitle="SMS, email, and push gateway configuration">
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField label="SMS Provider" value={form.smsProvider} onChange={(v) => setForm((p) => ({ ...p, smsProvider: v }))} options={[{ value: 'beem', label: 'Beem Africa' }, { value: 'africastalking', label: "Africa's Talking" }, { value: 'nexmo', label: 'Vonage / Nexmo' }]} />
              <SelectField label="Email Provider" value={form.emailProvider} onChange={(v) => setForm((p) => ({ ...p, emailProvider: v }))} options={[{ value: 'sendgrid', label: 'SendGrid' }, { value: 'ses', label: 'Amazon SES' }, { value: 'smtp', label: 'Custom SMTP' }]} />
            </div>
          </AdminFormSection>
        </div>

        <div className="space-y-4">
          <DangerActionDialog title="Reset All Sessions" entity="All active users" confirmation="RESET" />
          <Button className="w-full rounded-xl bg-[#4338CA]" disabled={saveMutation.isPending} onClick={handleSave}>
            {saveMutation.isPending ? 'Saving…' : 'Save Settings'}
          </Button>
        </div>
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Announcements â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

export function AdminAnnouncementsPage() {
  const { data: rawAnnouncements = [], isLoading, isError, refetch } = useAnnouncements() as unknown as { data: Array<{ id?: string; title?: string; author?: string; createdBy?: string; audience?: string; targetRoles?: string[]; status?: string; priority?: string }> | undefined; isLoading: boolean; isError: boolean; refetch: () => void };
  const cancelMutation = useCancelAnnouncementMutation();
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const items = (rawAnnouncements ?? []).map((a) => ({
    id: a.id ?? a.title ?? String(Math.random()),
    title: a.title ?? '',
    author: a.author ?? a.createdBy ?? 'Admin',
    audience: a.audience ?? ((a.targetRoles ?? []).join(', ') || 'All roles'),
    status: a.status?.toUpperCase() ?? 'ACTIVE',
    priority: a.priority ?? 'Normal',
  }));

  const handleCancel = (id: string) => {
    if (!cancelReason.trim()) { toast('Cancellation reason is required', 'warning'); return; }
    cancelMutation.mutate({ id, reason: cancelReason }, {
      onSuccess: () => { toast('Announcement cancelled', 'warning'); setPendingCancelId(null); setCancelReason(''); },
      onError: () => toast('Failed to cancel announcement', 'error'),
    });
  };

  return (
    <AdminShell title="Announcements Admin" eyebrow="Create, edit, cancel with reason">
      <div className="mb-4 flex justify-end">
        <NavLink
          to="/admin/announcements/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3730a3]"
        >
          <Plus className="h-4 w-4" /> Create Announcement
        </NavLink>
      </div>
      <AdminDataTable columns={['Title', 'Author', 'Audience', 'Status', 'Priority', 'Actions']}>
        {isLoading && <tr><td colSpan={6} className="px-5 py-6 text-center text-sm text-slate-500">Loading…</td></tr>}
        {isError && <tr><td colSpan={6} className="px-5 py-6 text-center text-sm text-rose-500">Failed to load. <button onClick={refetch} className="font-black underline">Retry</button></td></tr>}
        {!isLoading && !isError && items.length === 0 && <tr><td colSpan={6} className="px-5 py-6 text-center text-sm text-slate-500">No announcements yet. <NavLink to="/admin/announcements/create" className="font-black text-[#4338CA] hover:underline">Create one →</NavLink></td></tr>}
        {items.map((item) => (
          <React.Fragment key={item.id}>
            <tr className="hover:bg-slate-50">
              <Td><p className="font-black text-slate-900">{item.title}</p></Td>
              <Td>{item.author}</Td>
              <Td>{item.audience}</Td>
              <Td><Badge tone={item.status === 'CANCELLED' ? 'slate' : 'emerald'}>{item.status}</Badge></Td>
              <Td><Badge tone={item.priority === 'High' || item.priority === 'Urgent' ? 'rose' : 'blue'}>{item.priority}</Badge></Td>
              <Td>
                {item.status !== 'CANCELLED' && (
                  pendingCancelId === item.id ? null : (
                    <button
                      onClick={() => { setPendingCancelId(item.id); setCancelReason(''); }}
                      className="rounded-lg border border-amber-200 px-2.5 py-1 text-xs font-black text-amber-700 hover:bg-amber-50"
                    >
                      Cancel
                    </button>
                  )
                )}
              </Td>
            </tr>
            {pendingCancelId === item.id && (
              <tr>
                <td colSpan={6} className="bg-amber-50 px-6 py-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-end">
                    <div className="flex-1">
                      <label className="mb-1 block text-xs font-black uppercase tracking-widest text-amber-800">Cancellation Reason</label>
                      <textarea
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="State the reason for cancellation…"
                        className="h-16 w-full rounded-xl border border-amber-200 bg-white p-2 text-sm font-semibold outline-none focus:border-amber-400"
                      />
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleCancel(item.id)}
                        disabled={!cancelReason.trim() || cancelMutation.isPending}
                        className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-black text-white hover:bg-amber-700 disabled:opacity-40"
                      >
                        {cancelMutation.isPending ? 'Cancelling…' : 'Confirm Cancel'}
                      </button>
                      <button
                        onClick={() => setPendingCancelId(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 hover:bg-slate-50"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </React.Fragment>
        ))}
      </AdminDataTable>
    </AdminShell>
  );
}

// â"€â"€â"€ Stage Configuration (Gap 10) â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const STAGE_DESCRIPTIONS: Record<string, { label: string; note: string; tone: 'emerald' | 'blue' | 'amber' | 'violet' | 'rose' }> = {
  NURSERY:  { label: 'Nursery', note: 'Baby Class, KG 1 and KG 2. Developmental assessment uses the EE/ME/AE/BE scale. Registration prefix: KEMS-N-.', tone: 'violet' },
  PRIMARY:  { label: 'Primary School', note: 'Class 1 up to terminal year (Class 6 or 7). Report-card rules are managed under Configuration > Report Cards. PSLE national exam at terminal year. Registration prefix: KEMS-P-.', tone: 'emerald' },
  O_LEVEL:  { label: 'Secondary O-Level', note: 'Form 1 to Form 4. CSEE national exam at Form 4. Registration prefix: KEMS-O-.', tone: 'blue' },
  A_LEVEL:  { label: 'Advanced Level', note: 'Form 5 and Form 6. ACSEE national exam at Form 6. Combination-based subjects. Registration prefix: KEMS-A-.', tone: 'amber' },
};

type StageConfigState = {
  terminalPrimary: string;
  primaryPrefix: string;
  primaryPsleIndex: boolean;
  primaryHolistic: boolean;
  oLevelFailure: string;
  oLevelRisk: string;
  oLevelPrefix: string;
  oLevelCandidateNumber: boolean;
  aLevelFailure: string;
  aLevelRisk: string;
  aLevelPrefix: string;
  requirePrincipalSubjects: boolean;
  requireCompulsorySubsidiary: boolean;
};

const DEFAULT_STAGE_CONFIG: StageConfigState = {
  terminalPrimary: '7',
  primaryPrefix: 'KEMS-P',
  primaryPsleIndex: true,
  primaryHolistic: true,
  oLevelFailure: '40',
  oLevelRisk: '50',
  oLevelPrefix: 'KEMS-O',
  oLevelCandidateNumber: true,
  aLevelFailure: '25',
  aLevelRisk: '35',
  aLevelPrefix: 'KEMS-A',
  requirePrincipalSubjects: true,
  requireCompulsorySubsidiary: true,
};

function readStageConfig(settings: unknown): StageConfigState {
  const root = settings && typeof settings === 'object' ? settings as Record<string, unknown> : {};
  const settingsObj = root.settings && typeof root.settings === 'object' ? root.settings as Record<string, unknown> : root;
  const stageConfig = settingsObj.stageConfig && typeof settingsObj.stageConfig === 'object'
    ? settingsObj.stageConfig as Partial<StageConfigState>
    : {};
  return { ...DEFAULT_STAGE_CONFIG, ...stageConfig };
}

function StageToggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 transition hover:bg-slate-50/60">
      <div>
        <p className="text-sm font-black text-slate-900">{label}</p>
        <p className="text-xs font-semibold text-slate-500">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4338CA]/40 ${checked ? 'bg-[#4338CA]' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all duration-200 ${checked ? 'left-6' : 'left-1'}`} />
      </button>
    </div>
  );
}

export function StageConfigPage() {
  const { data: systemSettings } = useSystemSettings();
  const updateSystemSettingsMutation = useUpdateSystemSettingsMutation();
  const [config, setConfig] = useState<StageConfigState>(DEFAULT_STAGE_CONFIG);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setConfig(readStageConfig(systemSettings));
  }, [systemSettings]);
  const setConfigValue = (key: keyof StageConfigState, value: string | boolean) => {
    setSaved(false);
    setConfig((current) => ({ ...current, [key]: value }));
  };
  const saveStageConfig = () => {
    const percentages = [config.oLevelFailure, config.oLevelRisk, config.aLevelFailure, config.aLevelRisk].map(Number);
    if (!percentages.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) {
      toast('All percentage thresholds must be between 0 and 100.', 'warning');
      return;
    }
    if (Number(config.oLevelFailure) >= Number(config.oLevelRisk) || Number(config.aLevelFailure) >= Number(config.aLevelRisk)) {
      toast('Failure threshold must be lower than at-risk threshold.', 'warning');
      return;
    }
    updateSystemSettingsMutation.mutate({ stageConfig: config }, {
      onSuccess: () => {
        setSaved(true);
        toast('Stage configuration saved.', 'success');
      },
      onError: (error) => toast(error instanceof Error ? error.message : 'Failed to save stage configuration', 'error'),
    });
  };

  return (
    <AdminShell title="Stage Range Configuration" eyebrow="Primary · O-Level · A-Level school structure">
      <AdminMetricStrip items={[
        { label: 'Nursery',  value: 'KEMS-N (Baby, KG 1–2)',      detail: 'Early childhood',             tone: 'purple' as any },
        { label: 'Primary',  value: `KEMS-P (Cl 1–${config.terminalPrimary})`, detail: 'PSLE terminal year', tone: 'green'  },
        { label: 'O-Level',  value: 'KEMS-O (Fm 1–4)',            detail: 'CSEE at Form 4',              tone: 'blue'  },
        { label: 'A-Level',  value: 'KEMS-A (Fm 5–6)',            detail: 'ACSEE at Form 6',             tone: 'amber' },
      ]} />

      {/* Stage overview cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Object.entries(STAGE_DESCRIPTIONS).map(([key, { label, note, tone }]) => (
          <div key={key} className={`rounded-2xl border p-5 ${
            tone === 'emerald' ? 'border-emerald-200 bg-emerald-50'
          : tone === 'amber'   ? 'border-amber-200 bg-amber-50'
          : tone === 'violet'  ? 'border-violet-200 bg-violet-50'
          : tone === 'rose'    ? 'border-rose-200 bg-rose-50'
          :                      'border-blue-200 bg-blue-50'
          }`}>
            <p className={`text-[11px] font-black uppercase tracking-[0.24em] ${
              tone === 'emerald' ? 'text-emerald-700'
            : tone === 'amber'   ? 'text-amber-700'
            : tone === 'violet'  ? 'text-violet-700'
            : tone === 'rose'    ? 'text-rose-700'
            :                      'text-blue-700'
            }`}>{label}</p>
            <p className="mt-2 text-sm font-semibold text-slate-700">{note}</p>
          </div>
        ))}
      </div>

      {/* Primary terminal year */}
      <AdminFormSection title="Primary Stage" subtitle="Define the terminal (exam) year for the primary stage">
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            label="Terminal Primary Year"
            value={config.terminalPrimary}
            options={[
              { value: '6', label: 'Class 6 (6-year primary)' },
              { value: '7', label: 'Class 7 (7-year primary — Tanzania standard)' },
            ]}
            onChange={(value) => setConfigValue('terminalPrimary', value)}
          />
          <Field label="Report Card Rules" value="Managed under Configuration > Report Cards" readOnly />
          <Field label="Primary Registration Prefix" value={config.primaryPrefix} onChange={(event) => setConfigValue('primaryPrefix', event.target.value.toUpperCase())} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <StageToggle label="PSLE national exam registration" description="Enable PSLE index number field for terminal primary students" checked={config.primaryPsleIndex} onChange={(value) => setConfigValue('primaryPsleIndex', value)} />
          <StageToggle label="Holistic assessment fields" description="Show behaviour, reading, writing, numeracy on Primary report cards" checked={config.primaryHolistic} onChange={(value) => setConfigValue('primaryHolistic', value)} />
        </div>
      </AdminFormSection>

      {/* O-Level */}
      <AdminFormSection title="O-Level Stage" subtitle="Form 1–4 configuration. CSEE readiness template activates at Form 4.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Entry Form Level" value="Form 1" readOnly />
          <Field label="Terminal Form Level" value="Form 4" readOnly />
          <Field label="O-Level Registration Prefix" value={config.oLevelPrefix} onChange={(event) => setConfigValue('oLevelPrefix', event.target.value.toUpperCase())} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Field label="Failure Threshold (%)" type="number" value={config.oLevelFailure} onChange={(event) => setConfigValue('oLevelFailure', event.target.value)} />
          <Field label="At-Risk Threshold (%)" type="number" value={config.oLevelRisk} onChange={(event) => setConfigValue('oLevelRisk', event.target.value)} />
          <Field label="CSEE Division bands" value="I (7-17 pts)  II (18-21)  III (22-25)  IV (26-33)  0 (â‰¥34)" readOnly />
        </div>
        <div className="mt-4">
          <StageToggle label="NECTA candidate number field" description="Show CSEE candidate number field when CSEE registration opens" checked={config.oLevelCandidateNumber} onChange={(value) => setConfigValue('oLevelCandidateNumber', value)} />
        </div>
      </AdminFormSection>

      {/* A-Level */}
      <AdminFormSection title="A-Level Stage" subtitle="Form 5–6. Combination-based subjects. ACSEE readiness template at Form 6.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Entry Form Level" value="Form 5" readOnly />
          <Field label="Terminal Form Level" value="Form 6" readOnly />
          <Field label="A-Level Registration Prefix" value={config.aLevelPrefix} onChange={(event) => setConfigValue('aLevelPrefix', event.target.value.toUpperCase())} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Field label="Failure Threshold (%)" type="number" value={config.aLevelFailure} onChange={(event) => setConfigValue('aLevelFailure', event.target.value)} />
          <Field label="At-Risk Threshold (%)" type="number" value={config.aLevelRisk} onChange={(event) => setConfigValue('aLevelRisk', event.target.value)} />
          <Field label="ACSEE Division bands" value="I (3-9 pts)  II (10-12)  III (13-17)  IV (18-19)  0 (20+)" readOnly />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <StageToggle label="Require min. 3 principal subjects per combination" description="Block combination creation unless at least 3 principal subjects are present" checked={config.requirePrincipalSubjects} onChange={(value) => setConfigValue('requirePrincipalSubjects', value)} />
          <StageToggle label="Require compulsory subsidiary (General Studies)" description="Block combination creation unless COMPULSORY_SUBSIDIARY subject included" checked={config.requireCompulsorySubsidiary} onChange={(value) => setConfigValue('requireCompulsorySubsidiary', value)} />
        </div>
      </AdminFormSection>

      <div className="flex items-center gap-3">
        <Button className="rounded-xl bg-[#4338CA]" loading={updateSystemSettingsMutation.isPending} onClick={saveStageConfig}>Save Stage Config</Button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm font-black text-emerald-600">
            <CheckCircle2 className="h-4 w-4" /> Saved
          </span>
        )}
      </div>
    </AdminShell>
  );
}

// â"€â"€â"€ Cross-Stage Promotion (Gap 11) â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

type ReportCardPolicyForm = {
  primaryPassMark: string;
  oLevelPassMark: string;
  aLevelPassMark: string;
  showSubjectSupport: boolean;
  hideExemptSubjects: boolean;
  autoAlternativeSubjectExemptions: boolean;
};

const DEFAULT_REPORT_CARD_POLICY: ReportCardPolicyForm = {
  primaryPassMark: '50',
  oLevelPassMark: '40',
  aLevelPassMark: '25',
  showSubjectSupport: true,
  hideExemptSubjects: true,
  autoAlternativeSubjectExemptions: true,
};

export function ReportCardPolicyPage() {
  const navigate = useNavigate();
  const { data: storedPolicy, isLoading, isError, refetch } = useReportCardPolicy() as {
    data?: Record<string, unknown>;
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
  };
  const { data: terms = [] } = useTerms() as unknown as { data: Array<Record<string, unknown>> };
  const updatePolicy = useUpdateReportCardPolicyMutation();
  const recalculate = useRecalculateReportCardsMutation();
  const [form, setForm] = useState<ReportCardPolicyForm>(DEFAULT_REPORT_CARD_POLICY);
  const [selectedTermId, setSelectedTermId] = useState('');
  const [confirmRecalculation, setConfirmRecalculation] = useState(false);

  useEffect(() => {
    if (!storedPolicy) return;
    setForm({
      primaryPassMark: String(storedPolicy.primaryPassMark ?? 50),
      oLevelPassMark: String(storedPolicy.oLevelPassMark ?? 40),
      aLevelPassMark: String(storedPolicy.aLevelPassMark ?? 25),
      showSubjectSupport: storedPolicy.showSubjectSupport !== false,
      hideExemptSubjects: storedPolicy.hideExemptSubjects !== false,
      autoAlternativeSubjectExemptions: storedPolicy.autoAlternativeSubjectExemptions !== false,
    });
  }, [storedPolicy]);

  useEffect(() => {
    if (selectedTermId || !terms.length) return;
    const active = terms.find((term) => Boolean(term.isActive ?? term.active)) ?? terms[0];
    setSelectedTermId(String(active.id ?? ''));
  }, [selectedTermId, terms]);

  const { data: preview } = useReportCardRecalculationPreview(selectedTermId) as {
    data?: Record<string, unknown>;
  };
  const requiresSchool = Boolean(storedPolicy?.requiresSchoolSelection);
  const setNumber = (key: 'primaryPassMark' | 'oLevelPassMark' | 'aLevelPassMark') =>
    (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const setToggle = (key: keyof Pick<ReportCardPolicyForm, 'showSubjectSupport' | 'hideExemptSubjects' | 'autoAlternativeSubjectExemptions'>) =>
    (value: boolean) => setForm((current) => ({ ...current, [key]: value }));

  const save = () => {
    const thresholds = [form.primaryPassMark, form.oLevelPassMark, form.aLevelPassMark].map(Number);
    if (!thresholds.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) {
      toast('Pass marks must be between 0 and 100.', 'warning');
      return;
    }
    updatePolicy.mutate({
      ...form,
      primaryPassMark: thresholds[0],
      oLevelPassMark: thresholds[1],
      aLevelPassMark: thresholds[2],
    }, {
      onSuccess: () => toast('Report-card configuration saved.', 'success'),
      onError: (error) => toast(errorMessage(error, 'Failed to save report-card configuration.'), 'error'),
    });
  };

  const runRecalculation = () => {
    setConfirmRecalculation(false);
    recalculate.mutate(selectedTermId, {
      onSuccess: (result) => {
        const data = result as Record<string, unknown>;
        toast(`${Number(data.reportCardsRegenerated ?? 0)} report cards recalculated.`, 'success');
      },
      onError: (error) => toast(errorMessage(error, 'Report-card recalculation failed.'), 'error'),
    });
  };

  if (isLoading) return <AdminShell title="Report Card Configuration" eyebrow="Promotion, support and subject inclusion rules"><SkeletonTable cols={3} /></AdminShell>;
  if (isError) return <AdminShell title="Report Card Configuration" eyebrow="Promotion, support and subject inclusion rules"><DataError onRetry={refetch} /></AdminShell>;

  const termOptions = terms.map((term) => {
    const year = term.academicYear && typeof term.academicYear === 'object'
      ? String((term.academicYear as Record<string, unknown>).name ?? '')
      : String(term.academicYearName ?? '');
    return { value: String(term.id ?? ''), label: `${String(term.name ?? 'Term')} ${year}`.trim() };
  });
  const conflicts = Number(preview?.alternativeConflicts ?? 0);
  const cardCount = Number(preview?.reportCards ?? 0);

  return (
    <AdminShell title="Report Card Configuration" eyebrow="Promotion, support and subject inclusion rules">
      {requiresSchool && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          Select a school from the workspace switcher before saving or recalculating report cards.
        </div>
      )}

      <AdminMetricStrip items={[
        { label: 'Primary pass mark', value: `${form.primaryPassMark}%`, detail: 'Below this needs intervention', tone: 'green' },
        { label: 'Subject support', value: form.showSubjectSupport ? 'Visible' : 'Hidden', detail: 'Separate from overall promotion', tone: 'blue' },
        { label: 'Excluded subjects', value: form.hideExemptSubjects ? 'Hidden' : 'Visible', detail: 'Never used in averages', tone: 'amber' },
      ]} />

      <AdminFormSection title="Overall result rules" subtitle="Overall intervention is based on the configured stage pass mark">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Primary Pass Mark (%)" type="number" value={form.primaryPassMark} onChange={setNumber('primaryPassMark')} />
          <Field label="O-Level Pass Mark (%)" type="number" value={form.oLevelPassMark} onChange={setNumber('oLevelPassMark')} />
          <Field label="A-Level Pass Mark (%)" type="number" value={form.aLevelPassMark} onChange={setNumber('aLevelPassMark')} />
        </div>
        <div className="mt-4">
          <StageToggle label="Show subject support separately" description="Students above the overall pass mark remain promotable while failed subjects are shown as support needs." checked={form.showSubjectSupport} onChange={setToggle('showSubjectSupport')} />
        </div>
      </AdminFormSection>

      <AdminFormSection title="Subject inclusion" subtitle="Controls which subjects count and appear on a report card">
        <div className="grid gap-3 md:grid-cols-2">
          <StageToggle label="Hide exempt subjects" description="Exempt and non-applicable subjects are excluded from averages, rankings and printed report cards." checked={form.hideExemptSubjects} onChange={setToggle('hideExemptSubjects')} />
          <StageToggle label="Apply alternative-subject exemptions" description="When IRE is scored, CRE is excluded; when CRE is scored, IRE is excluded." checked={form.autoAlternativeSubjectExemptions} onChange={setToggle('autoAlternativeSubjectExemptions')} />
        </div>
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          The average is always calculated from the subjects a student has marks for. Subjects a teacher or admin records as Absent or Not Sat, approved exemptions and subjects omitted from the selected exam are left out.
        </div>
      </AdminFormSection>

      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={() => navigate('/academics/report-cards')}>View Generated Report Cards</Button>
        <Button loading={updatePolicy.isPending} disabled={requiresSchool} onClick={save}>Save Report Card Configuration</Button>
      </div>

      <AdminFormSection title="Recalculate generated report cards" subtitle="Applies the current rules without changing valid marks or publication status">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_repeat(3,minmax(120px,0.5fr))]">
          <SelectField key={selectedTermId} label="Term" value={selectedTermId} options={termOptions} onChange={setSelectedTermId} />
          <Field label="Report Cards" value={String(preview?.reportCards ?? 0)} readOnly />
          <Field label="Published" value={String(preview?.publishedCards ?? 0)} readOnly />
          <Field label="Alternatives to Exclude" value={String(preview?.alternativeRowsToExempt ?? 0)} readOnly />
        </div>
        {conflicts > 0 && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {conflicts} student record(s) contain scores in both alternatives and must be reviewed before recalculation.
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" loading={recalculate.isPending} disabled={requiresSchool || !selectedTermId || cardCount === 0 || conflicts > 0} onClick={() => setConfirmRecalculation(true)}>
            Recalculate Report Cards
          </Button>
        </div>
      </AdminFormSection>

      {confirmRecalculation && (
        <ConfirmDialog
          title="Recalculate report cards?"
          message={`This will regenerate ${cardCount} report card(s) using the current configuration. Valid marks and publication status will be preserved.`}
          onCancel={() => setConfirmRecalculation(false)}
          onConfirm={runRecalculation}
        />
      )}
    </AdminShell>
  );
}

const CROSS_STAGE_FLOWS = [
  {
    id: 'std7-form1',
    from: 'Standard 7 (Primary)',
    to: 'Form 1 (O-Level)',
    type: 'CROSS_STAGE',
    rule: 'Student must pass PSLE. New registration number issued: KEMS-O-YYNNN.',
    badge: 'Primary → O-Level',
    tone: 'emerald' as const,
  },
  {
    id: 'form4-form5',
    from: 'Form 4 (O-Level)',
    to: 'Form 5 (A-Level)',
    type: 'CROSS_STAGE',
    rule: 'Student must select an A-Level combination. New registration number: KEMS-A-YYNNN.',
    badge: 'O-Level → A-Level',
    tone: 'amber' as const,
  },
  {
    id: 'form6-graduation',
    from: 'Form 6 (A-Level)',
    to: 'Graduation',
    type: 'GRADUATION',
    rule: 'Student graduates. ACSEE results recorded. Status set to GRADUATED.',
    badge: 'A-Level → Graduate',
    tone: 'blue' as const,
  },
];

export function CrossStagePromotionPage() {
  const { data: apiClasses = [] as typeof adminClasses } = useAdminClasses() as unknown as { data: typeof adminClasses };
  const { data: academicYears = [] } = useAcademicYears();
  const createClassPathwayMutation = useCreateClassPathwayMutation();
  const bulkPromoteMutation = useBulkPromoteMutation();
  const [selectedFlow, setSelectedFlow] = useState(CROSS_STAGE_FLOWS[0].id);
  const flow = CROSS_STAGE_FLOWS.find((f) => f.id === selectedFlow) ?? CROSS_STAGE_FLOWS[0];
  const currentYear = (academicYears as any[]).find((year) => year.isCurrent) ?? (academicYears as any[])[0];
  const [form, setForm] = useState({ academicYearId: '', fromClassId: '', toClassId: '' });

  const activeYearId = form.academicYearId || String(currentYear?.id ?? '');
  const sourceLevel = flow.id === 'std7-form1' ? '7' : flow.id === 'form4-form5' ? '4' : '6';
  const targetLevel = flow.id === 'std7-form1' ? '1' : flow.id === 'form4-form5' ? '5' : '';
  const sourceStage = flow.id === 'std7-form1' ? 'PRIMARY' : flow.id === 'form4-form5' ? 'O_LEVEL' : 'A_LEVEL';
  const targetStage = flow.id === 'std7-form1' ? 'O_LEVEL' : flow.id === 'form4-form5' ? 'A_LEVEL' : '';
  const norm = (value: unknown) => String(value ?? '').replace('-', '_').toUpperCase();
  const yearClasses = (apiClasses as any[]).filter((item) => !activeYearId || String(item.academicYearId ?? item.year ?? '') === activeYearId || !item.academicYearId);
  const sourceOptions = yearClasses
    .filter((item) => norm(item.educationStage ?? item.stage) === sourceStage && String(item.level ?? item.numericLevel) === sourceLevel)
    .map((item) => ({ value: String(item.id), label: String(item.name) }));
  const targetOptions = flow.type === 'GRADUATION' ? [] : yearClasses
    .filter((item) => norm(item.educationStage ?? item.stage) === targetStage && String(item.level ?? item.numericLevel) === targetLevel)
    .map((item) => ({ value: String(item.id), label: String(item.name) }));
  const fromClassId = form.fromClassId || sourceOptions[0]?.value || '';
  const toClassId = form.toClassId || targetOptions[0]?.value || '';
  const selectedFrom = sourceOptions.find((item) => item.value === fromClassId)?.label ?? 'Select source class';
  const selectedTo = flow.type === 'GRADUATION' ? 'Graduation' : targetOptions.find((item) => item.value === toClassId)?.label ?? 'Select destination class';

  useEffect(() => {
    setForm((current) => ({ ...current, fromClassId: '', toClassId: '' }));
  }, [selectedFlow, activeYearId]);

  const savePathway = async () => {
    if (!activeYearId || !fromClassId) {
      toast('Select academic year and source class first.', 'warning');
      return;
    }
    if (flow.type !== 'GRADUATION' && !toClassId) {
      toast('Select a destination class first.', 'warning');
      return;
    }
    await createClassPathwayMutation.mutateAsync({
      fromClassId,
      toClassId: flow.type === 'GRADUATION' ? null : toClassId,
      academicYearId: activeYearId,
      transitionType: flow.type,
      note: flow.rule,
    });
  };

  const runWorkflow = async () => {
    try {
      await savePathway();
      const result = await bulkPromoteMutation.mutateAsync({
        fromClassId,
        academicYearId: activeYearId,
        targetAcademicYearId: activeYearId,
      }) as any;
      const promoted = Number(result?.promoted?.length ?? 0);
      const blocked = Number(result?.blocked?.length ?? 0);
      const terminal = Number(result?.terminal?.length ?? 0);
      toast(terminal ? 'Graduation pathway saved.' : `Promotion completed: ${promoted} promoted, ${blocked} blocked.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Promotion workflow failed', 'error');
    }
  };

  return (
    <AdminShell title="Cross-Stage Promotion Workflow" eyebrow="Primary → O-Level · O-Level → A-Level · Graduation">
      <div className="grid gap-3 lg:grid-cols-3">
        {CROSS_STAGE_FLOWS.map((f) => (
          <button
            key={f.id}
            onClick={() => setSelectedFlow(f.id)}
            className={`rounded-2xl border p-5 text-left shadow-sm transition ${
              selectedFlow === f.id
                ? 'border-[#4338CA] bg-[#EEF2FF] ring-2 ring-[#4338CA]/30'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <Badge tone={f.tone === 'emerald' ? 'emerald' : f.tone === 'amber' ? 'amber' : 'blue'}>{f.type}</Badge>
              <span className="text-xs font-black text-slate-400">{f.badge}</span>
            </div>
            <p className="mt-4 font-display text-xl font-black text-slate-950">{f.from}</p>
            <p className="text-sm font-bold text-slate-400">to {f.to}</p>
            <p className="mt-3 text-xs font-semibold leading-relaxed text-slate-500">{f.rule}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-gutter">
          <AdminFormSection title={`${flow.from} to ${flow.to}`} subtitle="Configure the real class pathway, then run bulk promotion for active enrolments.">
            <div className="grid gap-4 md:grid-cols-3">
              <SelectField label="Academic Year" value={activeYearId} onChange={(value) => setForm((p) => ({ ...p, academicYearId: value }))} options={(academicYears as any[]).map((year) => ({ value: String(year.id), label: String(year.name ?? year.year ?? year.id) }))} />
              <SelectField label="Source Class" value={fromClassId} onChange={(value) => setForm((p) => ({ ...p, fromClassId: value }))} options={sourceOptions.length ? sourceOptions : [{ value: '', label: `No ${sourceLevel} source classes found` }]} />
              {flow.type === 'GRADUATION'
                ? <Field label="Destination" value="Graduation" readOnly />
                : <SelectField label="Destination Class" value={toClassId} onChange={(value) => setForm((p) => ({ ...p, toClassId: value }))} options={targetOptions.length ? targetOptions : [{ value: '', label: `No ${targetLevel} target classes found` }]} />}
            </div>
          </AdminFormSection>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">Workflow effects</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {[
                flow.type === 'GRADUATION' ? 'Student status becomes GRADUATED' : 'Previous active enrolment is closed',
                flow.type === 'GRADUATION' ? 'Graduation pathway is saved' : `New enrolment is created in ${selectedTo}`,
                flow.id === 'std7-form1' ? 'New KEMS-O registration is issued' : flow.id === 'form4-form5' ? 'New KEMS-A registration is issued' : 'Terminal student record is preserved',
                'Promotion audit event is published',
              ].map((item) => (
                <div key={item} className="flex gap-2 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4338CA]" /> {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Selected Flow</p>
          <h3 className="mt-2 font-display text-xl font-black text-slate-950">{selectedFrom} to {selectedTo}</h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">{flow.rule}</p>
          <div className="mt-4">
            <Badge tone={flow.tone === 'emerald' ? 'emerald' : flow.tone === 'amber' ? 'amber' : 'blue'}>{flow.type}</Badge>
          </div>
          <Button className="mt-6 w-full rounded-xl bg-[#4338CA]" loading={createClassPathwayMutation.isPending || bulkPromoteMutation.isPending} onClick={runWorkflow}>
            <Play className="h-4 w-4" /> Save and Run
          </Button>
          <Button variant="secondary" className="mt-2 w-full rounded-xl" loading={createClassPathwayMutation.isPending} onClick={() => savePathway().then(() => toast('Pathway saved.', 'success')).catch((error) => toast(error instanceof Error ? error.message : 'Failed to save pathway', 'error'))}>
            Save Pathway Only
          </Button>
          <p className="mt-3 text-center text-xs font-semibold text-slate-400">Uses configured ClassPathway and active enrolments.</p>
        </div>
      </div>
    </AdminShell>
  );
}

// ─── System Status ─────────────────────────────────────────────────────────────

const PM2_SERVICES = [
  'ks-auth-service',
  'ks-students-service',
  'ks-academics-service',
  'ks-analytics-service',
  'ks-finance-service',
  'ks-notifications-service',
  'ks-operations-service',
  'ks-gateway',
] as const;

export function AdminSystemStatusPage() {
  const { data: health = null } = useServiceHealth() as unknown as { data: any };
  const clearCacheMutation = useClearCacheMutation();
  const [dangerInput, setDangerInput] = useState('');
  const [pendingClearAll, setPendingClearAll] = useState(false);

  const services: any[] = Array.isArray(health?.services) ? health.services : [];
  const total = services.length || PM2_SERVICES.length;
  const healthy = services.filter((s: any) => s.status === 'healthy' || s.status === 'up').length;
  const degraded = services.filter((s: any) => s.status === 'degraded').length;
  const down = services.filter((s: any) => s.status === 'down' || s.status === 'error').length;

  const getStatus = (name: string): 'healthy' | 'degraded' | 'down' | 'unknown' => {
    const svc = services.find((s: any) => s.name === name || s.service === name);
    if (!svc) return 'unknown';
    if (svc.status === 'healthy' || svc.status === 'up') return 'healthy';
    if (svc.status === 'degraded') return 'degraded';
    return 'down';
  };

  const statusDot = (st: ReturnType<typeof getStatus>) => {
    const colors = { healthy: 'bg-emerald-500', degraded: 'bg-amber-400', down: 'bg-rose-500', unknown: 'bg-slate-300' };
    return <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors[st]}`} />;
  };

  const handleClearDomain = (domain: string) => {
    clearCacheMutation.mutate(domain, {
      onSuccess: () => toast(`${domain} cache cleared`, 'success'),
      onError: () => toast(`Failed to clear ${domain} cache`, 'error'),
    });
  };

  const handleClearAll = () => {
    if (dangerInput !== 'CLEAR ALL') return;
    setPendingClearAll(true);
    clearCacheMutation.mutate('all', {
      onSuccess: () => { toast('All caches cleared', 'warning'); setPendingClearAll(false); setDangerInput(''); },
      onError: () => { toast('Failed to clear all caches', 'error'); setPendingClearAll(false); },
    });
  };

  const cacheDomains = ['students', 'academics', 'finance', 'notifications', 'analytics'];

  return (
    <AdminShell title="System Status" eyebrow="Service health, cache management, PM2 processes">
      {/* Metrics strip */}
      <div className="grid gap-4 md:grid-cols-4 mb-gutter">
        {[
          { label: 'Total Services', value: String(total), tone: 'blue' },
          { label: 'Healthy', value: String(healthy), tone: 'green' },
          { label: 'Degraded', value: String(degraded), tone: 'amber' },
          { label: 'Down', value: String(down), tone: 'rose' },
        ].map(({ label, value, tone }) => (
          <div key={label} className={`rounded-2xl border p-5 shadow-sm ${tone === 'rose' && Number(value) > 0 ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}>
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</p>
            <p className={`mt-1 text-3xl font-black ${tone === 'rose' && Number(value) > 0 ? 'text-rose-700' : tone === 'amber' && Number(value) > 0 ? 'text-amber-700' : 'text-slate-900'}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-gutter">
          {/* PM2 processes */}
          <AdminFormSection title="PM2 Processes" subtitle="All microservices managed via PM2">
            <div className="grid gap-3 md:grid-cols-2">
              {PM2_SERVICES.map((name) => {
                const st = getStatus(name);
                return (
                  <div key={name} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    {statusDot(st)}
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-sm font-black text-slate-900 truncate">{name}</p>
                    </div>
                    <Badge tone={st === 'healthy' ? 'emerald' : st === 'degraded' ? 'amber' : st === 'down' ? 'rose' : 'slate'}>{st}</Badge>
                  </div>
                );
              })}
            </div>
          </AdminFormSection>

          {/* Cache management */}
          <AdminFormSection title="Redis Cache" subtitle="Clear domain-specific caches without a full restart">
            <div className="flex flex-wrap gap-3">
              {cacheDomains.map((domain) => (
                <button
                  key={domain}
                  onClick={() => handleClearDomain(domain)}
                  disabled={clearCacheMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
                >
                  <Database className="h-3.5 w-3.5" /> {domain}
                </button>
              ))}
            </div>
          </AdminFormSection>
        </div>

        {/* Danger zone */}
        <div className="h-fit rounded-2xl border border-rose-200 bg-rose-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <h3 className="font-display text-lg font-black text-rose-800">Clear All Caches</h3>
              <p className="mt-1 text-sm font-semibold text-rose-700">Flushes Redis for all domains. Causes a brief spike in DB load.</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <input
              value={dangerInput}
              onChange={(e) => setDangerInput(e.target.value)}
              placeholder="Type CLEAR ALL to confirm"
              className="h-10 w-full rounded-xl border border-rose-200 bg-white px-3 font-mono text-sm font-black outline-none focus:border-rose-400"
            />
            <button
              disabled={dangerInput !== 'CLEAR ALL' || pendingClearAll}
              onClick={handleClearAll}
              className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-black text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              {pendingClearAll ? 'Clearing…' : 'Clear All Caches'}
            </button>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

// ─── Create Announcement ────────────────────────────────────────────────────────

export function CreateAnnouncementAdminPage() {
  const navigate = useNavigate();
  const createMutation = useCreateAnnouncementAdminMutation();
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: 'All',
    priority: 'Normal',
    expiryDate: '',
  });
  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = () => {
    if (!form.title.trim() || !form.body.trim()) {
      toast('Title and body are required', 'warning');
      return;
    }
    createMutation.mutate(form, {
      onSuccess: () => { toast('Announcement created', 'success'); navigate('/admin/announcements'); },
      onError: () => toast('Failed to create announcement', 'error'),
    });
  };

  return (
    <AdminShell title="Create Announcement" eyebrow="Broadcast to staff, parents, and students">
      <NavLink to="/admin/announcements" className="inline-flex items-center gap-1.5 text-sm font-black text-[#4338CA] hover:underline mb-4 block">
        <ArrowLeft className="h-4 w-4" /> Back to Announcements
      </NavLink>
      <div className="max-w-2xl">
        <AdminFormSection title="Announcement Details" subtitle="Compose a new announcement and select your audience.">
          <div className="space-y-4">
            <Field
              label="Title"
              value={form.title}
              onChange={setF('title')}
              placeholder="e.g. Term 2 Opening Date"
            />
            <div>
              <label className="mb-1 block text-[11px] font-black uppercase tracking-widest text-slate-500">Body</label>
              <textarea
                value={form.body}
                onChange={setF('body')}
                placeholder="Write the announcement message…"
                className="h-32 w-full rounded-xl border border-slate-200 p-3 text-sm font-semibold outline-none focus:border-[#4338CA]"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField
                label="Audience"
                value={form.audience}
                onChange={(v) => setForm((f) => ({ ...f, audience: v }))}
                options={[
                  { value: 'All', label: 'All (Staff, Parents, Students)' },
                  { value: 'Parents', label: 'Parents / Guardians' },
                  { value: 'Teachers', label: 'Teachers' },
                  { value: 'Students', label: 'Students' },
                  { value: 'Staff', label: 'Staff (Teachers + Admin)' },
                ]}
              />
              <SelectField
                label="Priority"
                value={form.priority}
                onChange={(v) => setForm((f) => ({ ...f, priority: v }))}
                options={[
                  { value: 'Normal', label: 'Normal' },
                  { value: 'High', label: 'High' },
                  { value: 'Urgent', label: 'Urgent' },
                ]}
              />
            </div>
            <Field
              label="Expiry Date (optional)"
              value={form.expiryDate}
              onChange={setF('expiryDate')}
              placeholder="YYYY-MM-DD"
            />
          </div>
          <div className="mt-5 flex gap-3">
            <Button className="rounded-xl bg-[#4338CA]" loading={createMutation.isPending} onClick={handleSubmit}>
              Publish Announcement
            </Button>
            <NavLink to="/admin/announcements">
              <Button className="rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
                Cancel
              </Button>
            </NavLink>
          </div>
        </AdminFormSection>
      </div>
    </AdminShell>
  );
}

// ─── Departments ──────────────────────────────────────────────────────────────

export function DepartmentsPage() {
  const { data: depts = [], isLoading, isError, refetch } = useDepartments();
  const { data: apiUsers = [] } = useAdminUsers();
  const { data: apiYears = [] } = useAcademicYears();
  const createDeptMutation = useCreateDepartmentMutation();
  const updateDeptMutation = useUpdateDepartmentMutation();
  const deleteDeptMutation = useDeleteDepartmentMutation();
  const assignHodMutation = useAssignHodMutation();
  const removeHodMutation = useRemoveHodMutation();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: '', code: '', description: '' });
  const [editForm, setEditForm] = useState<{ name: string; code: string; description: string } | null>(null);
  const [assignForm, setAssignForm] = useState({ userId: '', academicYearId: '' });
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const activeSchool = useSchoolStore((state) => state.activeSchool);
  const selected = (depts as any[]).find((d: any) => d.id === selectedId) ?? null;
  const isGroupTemplate = Boolean(selected?.isGroupTemplate);
  const { data: hods = [] } = useDepartmentHods(selected && !isGroupTemplate ? selectedId ?? undefined : undefined);
  const hodUsers = (apiUsers as any[]).filter((u: any) => u.role === 'HEAD_OF_DEPARTMENT');

  const submitCreate = () => {
    if (!activeSchool) { toast('Select a school in the top bar before creating a department', 'warning'); return; }
    if (!createForm.name.trim() || !createForm.code.trim()) { toast('Name and code are required', 'warning'); return; }
    createDeptMutation.mutate(createForm, {
      onSuccess: () => { toast('Department created', 'success'); setCreateForm({ name: '', code: '', description: '' }); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to create department', 'error'),
    });
  };

  const submitEdit = () => {
    if (!editForm || !selectedId) return;
    updateDeptMutation.mutate({ id: selectedId, payload: editForm }, {
      onSuccess: () => { toast('Department updated', 'success'); setEditForm(null); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to update department', 'error'),
    });
  };

  const confirmDelete = (id: string) => {
    deleteDeptMutation.mutate(id, {
      onSuccess: () => { setPendingDeleteId(null); setDeleteError(null); setSelectedId(null); toast('Department deleted', 'success'); },
      onError: (e: any) => setDeleteError(e?.response?.data?.message ?? 'Cannot delete department'),
    });
  };

  const submitAssignHod = () => {
    if (!selectedId || !assignForm.userId || !assignForm.academicYearId) { toast('Select a user and academic year', 'warning'); return; }
    const user = (apiUsers as any[]).find((u: any) => u.id === assignForm.userId);
    const nameParts = String(user?.name ?? '').split(' ');
    assignHodMutation.mutate({
      departmentId: selectedId,
      payload: {
        userId: assignForm.userId,
        firstName: nameParts[0] ?? '',
        lastName: nameParts.slice(1).join(' ') || '',
        academicYearId: assignForm.academicYearId,
      },
    }, {
      onSuccess: () => { toast('HOD assigned', 'success'); setAssignForm({ userId: '', academicYearId: '' }); },
      onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed to assign HOD', 'error'),
    });
  };

  return (
    <AdminShell title="Department Management" eyebrow="Registry, HOD assignments, department oversight">
      <div className="grid gap-gutter xl:grid-cols-[minmax(0,1fr)_420px]">

        {/* Left — department list + create */}
        <div className="space-y-gutter">
          <AdminFormSection title="Create Department" subtitle={activeSchool ? `This department will belong to ${activeSchool.name}.` : 'Select a school in the top bar to create a department.'}>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Name" value={createForm.name} onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Science" />
              <Field label="Code" value={createForm.code} onChange={(e) => setCreateForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="e.g. SCI" />
              <Field label="Description (optional)" value={createForm.description} onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))} placeholder="Short description" />
            </div>
            <div className="mt-4">
              <Button className="rounded-xl bg-[#4338CA]" loading={createDeptMutation.isPending} onClick={submitCreate}>
                <Plus className="h-4 w-4" /> Create Department
              </Button>
            </div>
          </AdminFormSection>

          {isLoading ? <SkeletonTable cols={4} /> : isError ? <DataError onRetry={refetch} /> : (
            <AdminDataTable columns={['Department', 'Code', 'Active HOD', 'Actions']}>
              {(depts as any[]).map((dept: any) => {
                const isSystemDept = Boolean(dept.isSystemDefault);
                const isTemplate = Boolean(dept.isGroupTemplate);
                const isPendingDelete = pendingDeleteId === dept.id;
                return (
                  <React.Fragment key={dept.id}>
                    <tr
                      onClick={() => { setSelectedId(dept.id === selectedId ? null : dept.id); setEditForm(null); setDeleteError(null); setPendingDeleteId(null); }}
                      className={`cursor-pointer transition ${dept.id === selectedId ? 'bg-indigo-50 ring-1 ring-inset ring-indigo-200' : 'hover:bg-slate-50'}`}
                    >
                      <Td>
                        <div className="flex items-center gap-2">
                          {isSystemDept && <span title="System default — cannot delete" className="text-amber-500 select-none">⚖</span>}
                          <span className="font-black text-slate-900">{dept.name}</span>
                          {isSystemDept && <Badge tone="amber">System</Badge>}
                          {isTemplate && <Badge tone="slate">Group template</Badge>}
                        </div>
                      </Td>
                      <Td className="font-mono text-xs text-slate-500">{dept.code}</Td>
                      <Td>{dept.activeHodName ? <span className="font-semibold text-slate-700">{dept.activeHodName}</span> : <span className="text-slate-400">—</span>}</Td>
                      <td className="px-5 py-3 font-semibold text-slate-700" onClick={(e) => e.stopPropagation()}>
                        {isPendingDelete ? (
                          <div className="flex flex-col gap-1">
                            <div className="flex gap-2">
                              <button onClick={() => confirmDelete(dept.id)} disabled={deleteDeptMutation.isPending}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50">
                                {deleteDeptMutation.isPending ? 'Deleting…' : 'Confirm'}
                              </button>
                              <button onClick={() => { setPendingDeleteId(null); setDeleteError(null); }}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-black text-slate-600 hover:bg-slate-100">Cancel</button>
                            </div>
                            {deleteError && <p className="text-[10px] font-semibold text-red-600">{deleteError}</p>}
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            {!isTemplate && <button onClick={() => { setSelectedId(dept.id); setEditForm({ name: dept.name, code: dept.code, description: dept.description ?? '' }); }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit">
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>}
                            {!isSystemDept && !isTemplate && (
                              <button onClick={() => { setPendingDeleteId(dept.id); setDeleteError(null); }}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Delete">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {(isSystemDept || isTemplate) && (
                              <span title={isTemplate ? 'Group templates are read-only. Create a school department to configure it.' : 'System default cannot be deleted'} className="rounded p-1 text-slate-300 cursor-not-allowed">
                                <Lock className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </AdminDataTable>
          )}
        </div>

        {/* Right — selected department detail panel */}
        {selected && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Department</p>
                  <p className="mt-0.5 font-display text-xl font-black text-ks-navy">{selected.name}</p>
                  <p className="text-xs font-mono text-slate-500">{selected.code}</p>
                </div>
                <button onClick={() => { setSelectedId(null); setEditForm(null); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isGroupTemplate ? (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm font-semibold text-indigo-800">
                  This is a group template. Create a department for the selected school to edit it or assign an HOD.
                </div>
              ) : editForm ? (
                <div className="space-y-3">
                  <Field label="Name" value={editForm.name} onChange={(e) => setEditForm((f) => f ? { ...f, name: e.target.value } : f)} placeholder="Department name" />
                  <Field label="Code" value={editForm.code} onChange={(e) => setEditForm((f) => f ? { ...f, code: e.target.value.toUpperCase() } : f)} placeholder="Department code" />
                  <Field label="Description" value={editForm.description} onChange={(e) => setEditForm((f) => f ? { ...f, description: e.target.value } : f)} placeholder="Optional description" />
                  <div className="flex gap-2 pt-1">
                    <Button className="rounded-xl bg-[#4338CA] text-sm" loading={updateDeptMutation.isPending} onClick={submitEdit}>Save</Button>
                    <button onClick={() => setEditForm(null)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-black text-slate-600 hover:bg-slate-50">Cancel</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-600">{selected.description || <span className="italic text-slate-400">No description</span>}</p>
              )}
            </div>

            {/* HOD Assignments */}
            {!isGroupTemplate && <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">HOD Assignments</p>
              {(hods as any[]).length === 0 ? (
                <p className="text-sm text-slate-400 italic">No HOD assigned yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="pb-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-500">HOD</th>
                      <th className="pb-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-500">Year</th>
                      <th className="pb-2 text-left text-[10px] font-black uppercase tracking-widest text-slate-500">Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {(hods as any[]).map((hod: any) => (
                      <tr key={hod.id} className="border-b border-slate-50">
                        <td className="py-2 font-semibold text-slate-800">{hod.firstName} {hod.lastName}</td>
                        <td className="py-2 text-slate-500">{hod.academicYearId}</td>
                        <td className="py-2">
                          <Badge tone={hod.isActive ? 'emerald' : 'slate'}>{hod.isActive ? 'Active' : 'Removed'}</Badge>
                        </td>
                        <td className="py-2 text-right">
                          {hod.isActive && (
                            <button onClick={() => removeHodMutation.mutate({ departmentId: selected.id, userId: hod.userId, academicYearId: hod.academicYearId }, {
                              onSuccess: () => toast('HOD removed', 'warning'),
                              onError: (e: any) => toast(e?.response?.data?.message ?? 'Failed', 'error'),
                            })} className="text-xs font-black text-rose-600 hover:underline">Remove</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* Assign HOD form */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Assign HOD</p>
                <SelectField
                  label="HOD User"
                  value={assignForm.userId}
                  onChange={(v) => setAssignForm((f) => ({ ...f, userId: v }))}
                  options={[{ value: '', label: 'Select HOD user…' }, ...hodUsers.map((u: any) => ({ value: u.id, label: u.name }))]}
                />
                <SelectField
                  label="Academic Year"
                  value={assignForm.academicYearId}
                  onChange={(v) => setAssignForm((f) => ({ ...f, academicYearId: v }))}
                  options={[{ value: '', label: 'Select year…' }, ...(apiYears as any[]).map((y: any) => ({ value: y.id, label: y.name ?? y.id }))]}
                />
                <Button className="rounded-xl bg-[#4338CA] w-full text-sm" loading={assignHodMutation.isPending} onClick={submitAssignHod}>
                  <UserPlus className="h-4 w-4" /> Assign HOD
                </Button>
              </div>
            </div>}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

// ─── Util ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function useUser() {
  const { id } = useParams();
  const { data: apiUser, isLoading } = useAdminUser(id);
  return useMemo(() => ({
    loading: isLoading,
    user: isLoading ? null : (apiUser ?? null),
  }), [apiUser, isLoading]);
}

export { BulkImportPage } from './BulkImportPage';
