import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api/client';
import { arrayFromApi, dedupeById, payloadOf } from '../../../lib/api/response';
import { useSchoolStore } from '../../../lib/school/schoolStore';
import {
  fetchAdminDashboardAnalytics,
  type AdminDashboardAnalyticsFilters,
  type AdminStatus,
} from './adminApi';

/** Key fragment that scopes admin queries to the selected school so switching
 *  schools refetches (and caches) per school instead of serving stale data. */
function useActiveSchoolKey() {
  return useSchoolStore((s) => s.activeSchool?.id ?? '__group__');
}

/**
 * Fetch every user matching `params` for the active school by walking the
 * server's pages. The list endpoint caps `limit` at 100, so a single request
 * silently drops users in larger schools — we page until the reported total
 * is collected. The X-Active-School header (added by the api client) scopes
 * the result to the selected school.
 */
export async function fetchAllUsers(params: Record<string, unknown> = {}): Promise<unknown[]> {
  const raw: unknown[] = [];
  let page = 1;
  for (;;) {
    const body = await api.get('/auth/users', { params: { ...params, limit: 100, page } }).then(payloadOf);
    const items = arrayFromApi(body, ['users']);
    raw.push(...items);
    const total = (body as Record<string, unknown> | null)?.total ?? (body as { meta?: { total?: number } } | null)?.meta?.total;
    if (items.length < 100 || (typeof total === 'number' && raw.length >= total)) break;
    page += 1;
    if (page > 200) break; // safety valve
  }
  return raw;
}

export function useAdminDashboardAnalytics(filters: AdminDashboardAnalyticsFilters = {}) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [
      ...adminKeys.dashboard(),
      'analytics',
      activeSchoolKey,
      filters.academicYearId ?? null,
      filters.termId ?? null,
    ] as const,
    queryFn: () => fetchAdminDashboardAnalytics(filters),
    staleTime: 60_000,
  });
}

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: AdminStatus;
  linked: string;
  lastLogin: string;
  createdAt: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string | null;
  department?: string | null;
  mustChangePassword?: boolean;
  registrationNumber?: string | null;
  updatedAt?: string;
  schoolIds?: string[];
};

function statusToState(status: unknown) {
  const normalized = String(status ?? '').toLowerCase();
  if (['ok', 'online', 'healthy', 'up'].includes(normalized)) return 'ONLINE';
  if (['degraded', 'warning'].includes(normalized)) return 'DEGRADED';
  if (['offline', 'down', 'error', 'failed'].includes(normalized)) return 'OFFLINE';
  return 'UNKNOWN';
}

function toServiceHealth(value: unknown) {
  const payload = value && typeof value === 'object' && 'services' in value
    ? (value as Record<string, unknown>).services
    : value;
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  return Object.entries(payload as Record<string, Record<string, unknown>>).map(([key, item]) => ({
    service: String(item?.service ?? key).replace(/(^|-)([a-z])/g, (_, sep: string, letter: string) => `${sep ? ' ' : ''}${letter.toUpperCase()}`),
    state: statusToState(item?.status ?? item?.state),
    uptime: String(item?.uptime ?? item?.uptimePercent ?? 'Live'),
    latency: typeof item?.latency === 'number'
      ? `${item.latency}ms`
      : String(item?.latency ?? item?.latencyMs ?? '-'),
  }));
}

export function toAdminUsers(value: unknown): AdminUserRow[] {
  return arrayFromApi(value, ['users']).map((raw) => {
    const user = raw as Record<string, unknown>;
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    const status = user.lockedUntil ? 'LOCKED' : user.isActive === false ? 'INACTIVE' : 'ACTIVE';
    return {
      ...user,
      id: String(user.id ?? user.authUserId ?? user.email ?? crypto.randomUUID()),
      email: String(user.email ?? ''),
      role: String(user.role ?? 'USER'),
      createdAt: String(user.createdAt ?? ''),
      name: String(user.name ?? fullName ?? user.email ?? 'Unknown User'),
      status: String(user.status ?? status) as AdminStatus,
      linked: String(user.linked ?? user.department ?? user.registrationNumber ?? user.phoneNumber ?? 'Portal account'),
      lastLogin: String(user.lastLogin ?? user.lastLoginAt ?? user.updatedAt ?? user.createdAt ?? ''),
    } satisfies AdminUserRow;
  });
}

function toAdminStudents(value: unknown) {
  return arrayFromApi(value, ['students']).map((raw) => {
    const s = raw as Record<string, unknown>;
    const fullName = [s.firstName, s.lastName].filter(Boolean).join(' ').trim();
    const enrolments = arrayFromApi(s.enrolments).map((item) => item as Record<string, unknown>);
    const activeEnrolment = enrolments.find((item) => item.isActive !== false) ?? enrolments[0];
    const classObj = (activeEnrolment?.class ?? s.class) as Record<string, unknown> | undefined;
    const academicYear = activeEnrolment?.academicYear as Record<string, unknown> | undefined;
    const term = activeEnrolment?.term as Record<string, unknown> | undefined;
    const schoolObj = s.school as Record<string, unknown> | undefined;
    // guardians may be a count (number) or an array — normalise to count
    const guardiansRaw = s.guardians ?? s.guardianCount ?? s.parentsCount ?? 0;
    const guardiansCount = Array.isArray(guardiansRaw) ? guardiansRaw.length : Number(guardiansRaw ?? 0);
    return {
      ...s,
      id: String(s.id ?? crypto.randomUUID()),
      registration: String(s.registrationNumber ?? s.registration ?? s.admissionNumber ?? ''),
      name: String(s.name ?? s.fullName ?? fullName ?? ''),
      className: String(classObj?.name ?? s.className ?? s.class_name ?? s.currentClass ?? ''),
      activeClassDetails: classObj ? {
        id: String(classObj.id ?? ''),
        name: String(classObj.name ?? ''),
        level: classObj.level,
        stream: String(classObj.stream ?? ''),
        combinationCode: String(classObj.combinationCode ?? ''),
        educationStage: String(classObj.educationStage ?? ''),
        academicYear: String(academicYear?.year ?? academicYear?.name ?? ''),
        term: String(term?.name ?? ''),
        enrolledAt: String(activeEnrolment?.enrolledAt ?? ''),
      } : null,
      schoolName: String(schoolObj?.name ?? s.schoolName ?? s.school_name ?? ''),
      stage: String(s.educationStage ?? s.stage ?? s.level ?? ''),
      status: String(s.status ?? (s.isActive === false ? 'INACTIVE' : 'ACTIVE')),
      guardians: guardiansCount,
      balance: Number(s.outstandingBalance ?? s.totalOwed ?? s.balance ?? s.fee_balance ?? 0),
      risk: String(s.riskLevel ?? s.academicRisk ?? s.risk ?? 'STABLE'),
    };
  });
}

export function toAuditEvents(value: unknown) {
  const payload = value as Record<string, unknown> | undefined;
  const direct = Array.isArray(value) ? value
    : Array.isArray(payload?.events) ? payload.events
    : Array.isArray(payload?.items) ? payload.items : [];
  const streams = arrayFromApi(payload?.auditStreams);
  const streamEvents = streams.flatMap((stream) => arrayFromApi((stream as Record<string, unknown>)?.items));
  const financeEvents = arrayFromApi(payload?.financeAudit);
  const notificationEvents = arrayFromApi(payload?.notificationLogs);
  const records = direct.length ? direct : [...streamEvents, ...financeEvents, ...notificationEvents].slice(0, 30);
  return records.filter((raw): raw is Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)).map((event, index) => {
    const label = (...values: unknown[]) => values.find((item): item is string => typeof item === 'string' && item.trim().length > 0);
    const details = event.payload && typeof event.payload === 'object' ? event.payload as Record<string, unknown> : event;
    return {
      ...event,
      id: String(event.id ?? `${event.action ?? event.eventType ?? 'audit'}-${index}`),
      time: label(event.time, event.createdAt, event.updatedAt, event.deliveredAt) ?? '',
      actor: label(event.actor, event.actorRole, event.performedByRole, event.recipientRole, event.sourceService) ?? 'System',
      action: label(event.action, event.eventType, event.subject) ?? 'System Event',
      entity: label(event.entity, event.entityType, event.channel, event.recipientEmail) ?? 'System',
      payload: details,
    };
  });
}

// ─── Query key factory ────────────────────────────────────────────────────────

export const departmentKeys = {
  all: ['departments'] as const,
  list: () => [...departmentKeys.all, 'list'] as const,
  hods: (id: string) => [...departmentKeys.all, 'hods', id] as const,
  byUser: (userId: string) => [...departmentKeys.all, 'by-user', userId] as const,
};

export function useDepartments() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...departmentKeys.list(), activeSchoolKey] as const,
    queryFn: () =>
      api.get('/students/departments').then((r) =>
        arrayFromApi(payloadOf(r), ['departments']).map((raw) => {
          const d = raw as Record<string, unknown>;
          const hods = Array.isArray(d.hodAssignments) ? d.hodAssignments as Record<string, unknown>[] : [];
          const activeHod = hods[0];
          return {
            ...d,
            id: String(d.id ?? ''),
            name: String(d.name ?? ''),
            code: String(d.code ?? ''),
            description: String(d.description ?? ''),
            schoolId: d.schoolId ? String(d.schoolId) : null,
            isGroupTemplate: !d.schoolId,
            isSystemDefault: Boolean(d.isSystemDefault),
            isActive: Boolean(d.isActive ?? true),
            activeHodName: activeHod
              ? `${activeHod.firstName ?? ''} ${activeHod.lastName ?? ''}`.trim()
              : '',
            activeHodUserId: String(activeHod?.userId ?? ''),
          };
        }),
      ),
    staleTime: 30_000,
  });
}

export function useDepartmentHods(departmentId: string | undefined) {
  return useQuery({
    queryKey: departmentKeys.hods(departmentId ?? ''),
    queryFn: () =>
      api
        .get(`/students/departments/${departmentId}/hods`)
        .then((r) => arrayFromApi(payloadOf(r), ['hods'])),
    enabled: !!departmentId,
    staleTime: 30_000,
  });
}

export function useDepartmentByUser(userId: string | undefined) {
  return useQuery({
    queryKey: departmentKeys.byUser(userId ?? ''),
    queryFn: () => api.get(`/students/departments/by-user/${userId}`).then(payloadOf),
    enabled: !!userId,
    staleTime: 60_000,
  });
}

export function useCreateDepartmentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/departments', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: departmentKeys.all }),
  });
}

export function useUpdateDepartmentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/students/departments/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: departmentKeys.all }),
  });
}

export function useDeleteDepartmentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/students/departments/${id}`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: departmentKeys.all }),
  });
}

export function useAssignHodMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ departmentId, payload }: { departmentId: string; payload: unknown }) =>
      api.post(`/students/departments/${departmentId}/hods`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: departmentKeys.list() });
      qc.invalidateQueries({ queryKey: departmentKeys.hods(v.departmentId) });
    },
  });
}

export function useRemoveHodMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ departmentId, userId, academicYearId }: { departmentId: string; userId: string; academicYearId: string }) =>
      api
        .delete(`/students/departments/${departmentId}/hods/${userId}`, { params: { academicYearId } })
        .then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: departmentKeys.list() });
      qc.invalidateQueries({ queryKey: departmentKeys.hods(v.departmentId) });
    },
  });
}

export const adminKeys = {
  all: ['admin'] as const,
  dashboard: () => [...adminKeys.all, 'dashboard'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  user: (id: string) => [...adminKeys.users(), id] as const,
  students: (params?: Record<string, unknown>) => [...adminKeys.all, 'students', params ?? {}] as const,
  classes: () => [...adminKeys.all, 'classes'] as const,
  subjects: () => [...adminKeys.all, 'subjects'] as const,
  classSubjects: (params?: Record<string, unknown>) => [...adminKeys.all, 'class-subjects', params ?? {}] as const,
  combinations: () => [...adminKeys.all, 'combinations'] as const,
  pathways: () => [...adminKeys.all, 'pathways'] as const,
  gradingScales: () => [...adminKeys.all, 'grading-scales'] as const,
  assessmentTypes: () => [...adminKeys.all, 'assessment-types'] as const,
  serviceHealth: () => [...adminKeys.all, 'service-health'] as const,
  notifTemplates: () => [...adminKeys.all, 'notif', 'templates'] as const,
  notifTemplate: (id: string) => [...adminKeys.notifTemplates(), id] as const,
  notifLogs: () => [...adminKeys.all, 'notif', 'logs'] as const,
  notifStats: () => [...adminKeys.all, 'notif', 'stats'] as const,
  audit: () => [...adminKeys.all, 'audit'] as const,
  reportJobs: () => [...adminKeys.all, 'report-jobs'] as const,
  systemSettings: () => [...adminKeys.all, 'system', 'settings'] as const,
  reportCardPolicy: () => [...adminKeys.all, 'report-card-policy'] as const,
  reportCardRecalculation: (termId: string) => [...adminKeys.reportCardPolicy(), 'recalculation', termId] as const,
  featureFlags: () => [...adminKeys.all, 'system', 'feature-flags'] as const,
  academicYears: () => [...adminKeys.all, 'academic-years'] as const,
  terms: () => [...adminKeys.all, 'terms'] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useAdminDashboard() {
  return useQuery({
    queryKey: adminKeys.dashboard(),
    queryFn: () => api.get('/admin/dashboard').then(payloadOf),
  });
}

export function useAdminUsers() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.users(), activeSchoolKey] as const,
    queryFn: async () => toAdminUsers(await fetchAllUsers()),
    staleTime: 30_000,
  });
}

/** Server-side paginated/searched/sorted users list for the Users table. */
export function useAdminUsersPage(params?: Record<string, unknown>) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.users(), 'page', params ?? {}, activeSchoolKey] as const,
    queryFn: () =>
      api.get('/auth/users', { params }).then((r) => {
        const payload = payloadOf(r) as Record<string, unknown>;
        return {
          users: toAdminUsers(payload),
          meta: {
            page: Number(payload.page ?? 1),
            limit: Number(payload.limit ?? 20),
            total: Number(payload.total ?? 0),
            totalPages: Number(payload.totalPages ?? 1),
          },
        };
      }),
    staleTime: 30_000,
  });
}

export function useTeachingStaff() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.users(), 'teaching-staff', activeSchoolKey] as const,
    queryFn: async () => {
      const [teachers, hods] = await Promise.all([
        fetchAllUsers({ role: 'TEACHER', isActive: true }).then(toAdminUsers),
        fetchAllUsers({ role: 'HEAD_OF_DEPARTMENT', isActive: true }).then(toAdminUsers),
      ]);
      const byId = new Map<string, AdminUserRow>();
      [...teachers, ...hods].forEach((user) => byId.set(user.id, user));
      return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
    },
    staleTime: 30_000,
  });
}

export function useAdminUser(id: string | undefined) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.user(id ?? ''), activeSchoolKey] as const,
    queryFn: () => api.get(`/auth/users/${id}`).then(payloadOf).then((value) => toAdminUsers([value])[0] ?? null),
    enabled: !!id,
    retry: false,
  });
}

export function useAdminStudents(params?: Record<string, unknown>) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.students(params), activeSchoolKey] as const,
    queryFn: () => api.get('/students', { params }).then((r) => toAdminStudents(payloadOf(r))),
    staleTime: 30_000,
  });
}

/** Fetch a single student profile so deep links do not depend on list pagination. */
export function useAdminStudent(id: string | undefined) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.students({ id }), 'profile', activeSchoolKey] as const,
    queryFn: async () => {
      const payload = await api.get(`/students/${id}`).then(payloadOf);
      return toAdminStudents([payload])[0] ?? null;
    },
    enabled: !!id,
    retry: false,
    staleTime: 30_000,
  });
}

export function useAdminStudentsPage(params?: Record<string, unknown>) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.students(params), 'page', activeSchoolKey] as const,
    queryFn: () =>
      api.get('/students', { params }).then((r) => {
        const payload = payloadOf(r) as Record<string, unknown>;
        return {
          students: toAdminStudents(payload),
          meta: payload.meta as { page?: number; limit?: number; total?: number; totalPages?: number } | undefined,
        };
      }),
    staleTime: 30_000,
  });
}

/** Rich class roster (overview + students + guardian/profile/account summary). */
export function useClassStudents(classId: string | undefined, filters: Record<string, unknown> = {}) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: ['class-students', classId ?? '', activeSchoolKey, filters],
    queryFn: () => api.get(`/students/classes/${classId}/students`, { params: filters }).then(payloadOf),
    enabled: !!classId,
    staleTime: 15_000,
  });
}

export type StudentLifecycleAction = 'UNENROL_STUDENTS' | 'DELETE_STUDENTS' | 'DELETE_CLASS_AND_STUDENTS' | 'DELETE_EMPTY_CLASS';

export type StudentLifecyclePreview = {
  class: { id: string; name: string; schoolId: string | null; schoolName: string | null };
  action: StudentLifecycleAction;
  candidateStudents: Array<{ id: string; name: string; registrationNumber: string }>;
  eligibleStudentIds: string[];
  blockedStudents: Array<{ id: string; name: string; reasons: string[] }>;
  localCounts: Record<string, number>;
  dependencyUsage: Array<{ source: string; protectedStudentIds: string[]; counts: Record<string, number>; classRecords?: Record<string, number> }>;
  classBlockers: string[];
  canExecute: boolean;
  confirmationText: string;
  fingerprint: string;
};

export function useStudentLifecyclePreviewMutation() {
  return useMutation({
    mutationFn: (body: { classId: string; action: StudentLifecycleAction; studentIds?: string[]; allClassStudents?: boolean }) =>
      api.post('/students/lifecycle/preview', body).then((r) => payloadOf(r) as StudentLifecyclePreview),
  });
}

export function useStudentLifecycleExecuteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { classId: string; action: StudentLifecycleAction; studentIds?: string[]; allClassStudents?: boolean; reason: string; confirmation: string; fingerprint: string; deleteLinkedAccounts?: boolean }) =>
      api.post('/students/lifecycle/execute', body).then((r) => payloadOf(r)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-students'] });
      qc.invalidateQueries({ queryKey: ['admin', 'classes'] });
      qc.invalidateQueries({ queryKey: ['import', 'classes'] });
    },
  });
}

export function useUnlinkGuardianMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, guardianId }: { studentId: string; guardianId: string }) =>
      api.delete(`/students/${studentId}/guardians/${guardianId}`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-students'] }),
  });
}

const invalidateRoster = (qc: ReturnType<typeof useQueryClient>) => qc.invalidateQueries({ queryKey: ['class-students'] });

/** Change a student's status (deactivate / reactivate / graduate / transfer-out). */
export function useChangeStudentStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api.patch(`/students/${id}/status`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => invalidateRoster(qc),
  });
}

/** Promote/transfer a student to another class (same or different school). */
export function usePromoteStudentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api.post(`/students/${id}/promote`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => invalidateRoster(qc),
  });
}

/** Edit a guardian's details / relationship / primary flag. */
export function useUpdateGuardianMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, guardianId, body }: { studentId: string; guardianId: string; body: Record<string, unknown> }) =>
      api.patch(`/students/${studentId}/guardians/${guardianId}`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => invalidateRoster(qc),
  });
}

/** Find existing guardians by phone/email to link (siblings). */
export function lookupGuardians(params: { phone?: string; email?: string }) {
  return api.get('/students/guardians/lookup', { params }).then((r) => (r.data?.data ?? r.data) as any[]);
}

export function useAdminClasses() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.classes(), activeSchoolKey] as const,
    queryFn: () =>
      api.get('/students/classes').then((r) =>
        arrayFromApi(payloadOf(r), ['classes']).map((raw) => {
          const c = raw as Record<string, unknown>;
          const teacherRaw = c.teacher ?? c.classTeacher ?? c.teacherName;
          const teacherObj = teacherRaw && typeof teacherRaw === 'object' ? (teacherRaw as Record<string, unknown>) : undefined;
          const pathwayRaw = c.pathway ?? c.nextClass ?? c.promotionTo;
          const pathwayObj = pathwayRaw && typeof pathwayRaw === 'object' ? (pathwayRaw as Record<string, unknown>) : undefined;
          const studentsRaw = c.students ?? c.studentCount ?? c.totalStudents ?? 0;
          return {
            ...c,
            id: String(c.id ?? crypto.randomUUID()),
            name: String(c.name ?? c.className ?? c.class_name ?? ''),
            level: String(c.level ?? c.formLevel ?? c.classLevel ?? ''),
            stream: String(c.stream ?? c.section ?? c.division ?? ''),
            stage: String(c.stage ?? c.educationStage ?? c.level_type ?? ''),
            curriculum: String(c.curriculum ?? c.curriculumCode ?? ''),
            students: Array.isArray(studentsRaw) ? studentsRaw.length : Number(studentsRaw),
            teacher: String(teacherObj ? (teacherObj.name ?? teacherObj.fullName ?? '') : (teacherRaw ?? '')),
            pathway: String(pathwayObj ? (pathwayObj.name ?? '') : (pathwayRaw ?? '')),
            status: String(c.status ?? (c.isActive === false ? 'INACTIVE' : 'ACTIVE')),
            year: String(c.year ?? c.academicYear ?? ''),
          };
        }),
      ),
    staleTime: 30_000,
  });
}

export function useAdminSubjects() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.subjects(), activeSchoolKey] as const,
    queryFn: () =>
      api.get('/academics/subjects').then((r) =>
        arrayFromApi(payloadOf(r), ['subjects']).map((raw) => {
          const s = raw as Record<string, unknown>;
          const deptRaw = s.department ?? s.departmentName ?? s.dept;
          const deptObj = deptRaw && typeof deptRaw === 'object' ? (deptRaw as Record<string, unknown>) : undefined;
          const classesRaw = s.classes ?? s.classCount ?? s.totalClasses ?? 0;
          const teachersRaw = s.teachers ?? s.teacherCount ?? s.totalTeachers ?? 0;
          return {
            ...s,
            id: String(s.id ?? crypto.randomUUID()),
            name: String(s.name ?? s.subjectName ?? ''),
            code: String(s.code ?? s.subjectCode ?? ''),
            stage: String(s.stage ?? s.educationStage ?? s.level ?? ''),
            department: String(deptObj ? (deptObj.name ?? '') : (deptRaw ?? '')),
            status: String(s.status ?? (s.isActive === false ? 'INACTIVE' : 'ACTIVE')),
            classes: Array.isArray(classesRaw) ? classesRaw.length : Number(classesRaw),
            teachers: Array.isArray(teachersRaw) ? teachersRaw.length : Number(teachersRaw),
          };
        }),
      ),
    staleTime: 30_000,
  });
}

export function useClassSubjects(params?: Record<string, unknown>) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.classSubjects(params), activeSchoolKey] as const,
    queryFn: () =>
      api.get('/academics/class-subjects', { params }).then((r) =>
        arrayFromApi(payloadOf(r), ['classSubjects', 'assignments']).map((raw) => {
          const item = raw as Record<string, unknown>;
          const subject = item.subject && typeof item.subject === 'object' ? item.subject as Record<string, unknown> : undefined;
          const combination = item.combination && typeof item.combination === 'object' ? item.combination as Record<string, unknown> : undefined;
          return {
            ...item,
            id: String(item.id ?? crypto.randomUUID()),
            classId: String(item.classId ?? ''),
            subjectId: String(item.subjectId ?? subject?.id ?? ''),
            subjectName: String(subject?.name ?? item.subjectName ?? ''),
            subjectCode: String(subject?.code ?? item.subjectCode ?? ''),
            teacherId: String(item.teacherId ?? ''),
            academicYearId: String(item.academicYearId ?? ''),
            educationStage: String(item.educationStage ?? ''),
            classLevel: item.classLevel == null ? '' : String(item.classLevel),
            combinationId: String(item.combinationId ?? ''),
            combinationName: String(combination?.name ?? ''),
            isActive: Boolean(item.isActive ?? true),
          };
        }),
      ),
    staleTime: 30_000,
  });
}

export function useSubjectCombinations() {
  return useQuery({
    queryKey: adminKeys.combinations(),
    queryFn: () =>
      api
        .get('/academics/subject-combinations')
        .then((r) => arrayFromApi(payloadOf(r), ['combinations', 'subjectCombinations'])),
    staleTime: 30_000,
  });
}

export function useStudentSubjectEnrollments(classId?: string, academicYearId?: string) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.combinations(), 'student-enrolments', activeSchoolKey, classId ?? '', academicYearId ?? ''],
    queryFn: () => api.get('/academics/student-subject-enrollments', {
      params: { classId, academicYearId },
    }).then((r) => arrayFromApi(payloadOf(r), ['items', 'enrollments'])),
    enabled: Boolean(classId && academicYearId),
    staleTime: 15_000,
  });
}

export function useAssignStudentCombinationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { studentIds: string[]; classId: string; academicYearId: string; combinationId: string; termId?: string }) =>
      api.post('/academics/student-subject-enrollments/bulk-combination', payload).then((r) => payloadOf(r)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.combinations() });
      qc.invalidateQueries({ queryKey: ['class-students'] });
    },
  });
}

export function useClassPathways() {
  return useQuery({
    queryKey: adminKeys.pathways(),
    queryFn: () =>
      api.get('/students/class-pathways').then((r) =>
        arrayFromApi(payloadOf(r), ['pathways', 'classPathways']).map((raw) => {
          const p = raw as Record<string, unknown>;
          const fromClass = p.fromClass && typeof p.fromClass === 'object' ? p.fromClass as Record<string, unknown> : undefined;
          const toClass = p.toClass && typeof p.toClass === 'object' ? p.toClass as Record<string, unknown> : undefined;
          const transitionType = String(p.transitionType ?? p.type ?? 'PROMOTION');
          return {
            ...p,
            id: String(p.id ?? `${p.fromClassId ?? p.from}-${p.academicYearId ?? ''}`),
            from: String(p.from ?? fromClass?.name ?? p.fromClassId ?? ''),
            to: String(p.to ?? toClass?.name ?? (transitionType === 'GRADUATION' ? 'Graduation' : 'No class / graduation')),
            type: transitionType.split('_').map((word) => word.charAt(0) + word.slice(1).toLowerCase()).join(' '),
            rule: String(p.rule ?? p.note ?? 'Universal progression mapping'),
          };
        }),
      ),
    staleTime: 60_000,
  });
}

export function useGradingScales() {
  return useQuery({
    queryKey: adminKeys.gradingScales(),
    queryFn: () =>
      api.get('/academics/grading-scales').then((r) =>
        arrayFromApi(payloadOf(r), ['gradingScales', 'scales']).map((raw) => {
          const s = raw as Record<string, unknown>;
          const grades = Array.isArray(s.grades) ? s.grades : Array.isArray(s.boundaries) ? s.boundaries : [];
          const stage = String(s.educationStage ?? s.stage ?? '');
          const classLevel = s.classLevel === null || s.classLevel === undefined ? '' : String(s.classLevel);
          return {
            ...s,
            id: String(s.id ?? crypto.randomUUID()),
            name: String(s.name ?? ''),
            active: Boolean(s.isActive ?? s.active),
            academicYearId: String(s.academicYearId ?? ''),
            educationStage: stage,
            classLevel,
            subjectId: String(s.subjectId ?? ''),
            scope: String(s.scope ?? [stage.replace('_', '-'), classLevel ? `Level ${classLevel}` : 'All levels'].filter(Boolean).join(' / ')),
            boundaries: grades.map((grade: unknown) => {
              const g = grade as Record<string, unknown>;
              return {
                label: String(g.label ?? g.grade ?? ''),
                min: Number(g.min ?? g.minScore ?? 0),
                max: Number(g.max ?? g.maxScore ?? 0),
                points: Number(g.points ?? 0),
                remark: String(g.remark ?? ''),
                isPassing: Boolean(g.isPassing ?? true),
              };
            }),
          };
        }),
      ),
    staleTime: 60_000,
  });
}

export function useAssessmentTypes() {
  return useQuery({
    queryKey: adminKeys.assessmentTypes(),
    queryFn: () =>
      api.get('/academics/assessment-types').then((r) =>
        dedupeById(arrayFromApi(payloadOf(r), ['assessmentTypes', 'types']).map((raw) => {
          const t = raw as Record<string, unknown>;
          return {
            ...t,
            id: String(t.id ?? crypto.randomUUID()),
            name: String(t.name ?? ''),
            code: String(t.code ?? ''),
            weight: Number(t.weight ?? t.percentage ?? t.weightPercent ?? t.weightPercentage ?? 0),
            maxScore: Number(t.maxScore ?? t.maximumScore ?? t.max_score ?? 100),
            academicYearId: String(t.academicYearId ?? ''),
            educationStage: String(t.educationStage ?? t.stage ?? ''),
            classLevel: t.classLevel === null || t.classLevel === undefined ? '' : String(t.classLevel),
            subjectId: String(t.subjectId ?? ''),
            schoolId: t.schoolId ? String(t.schoolId) : null,
            isGroupTemplate: !t.schoolId,
            isActive: Boolean(t.isActive ?? true),
            scope: String(t.scope ?? t.level ?? t.stageScope ?? t.educationStage ?? ''),
          };
        })),
      ),
    staleTime: 60_000,
  });
}

export function useServiceHealth() {
  return useQuery({
    queryKey: adminKeys.serviceHealth(),
    queryFn: () => api.get('/admin/system/health/deep').then((r) => toServiceHealth(payloadOf(r))),
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
}

export function useNotificationTemplates() {
  return useQuery({
    queryKey: adminKeys.notifTemplates(),
    queryFn: () =>
      api.get('/notifications/templates').then((r) =>
        arrayFromApi(payloadOf(r), ['templates', 'notificationTemplates']).map((raw) => {
          const t = raw as Record<string, unknown>;
          return {
            ...t,
            id: String(t.id ?? ''),
            name: String(t.name ?? t.subject ?? ''),
            channel: String(t.channel ?? t.deliveryChannel ?? ''),
            eventType: String(t.eventType ?? t.event_type ?? t.type ?? ''),
            status: String(t.status ?? (t.isActive === false ? 'INACTIVE' : 'ACTIVE')),
            // normalise date field – API may use updatedAt, updated_at, lastModifiedAt
            lastEdited: String(t.lastEdited ?? t.updatedAt ?? t.updated_at ?? t.lastModifiedAt ?? ''),
            editor: String(t.editor ?? t.updatedBy ?? t.lastModifiedBy ?? ''),
            body: String(t.body ?? t.content ?? t.template ?? ''),
          };
        }),
      ),
    staleTime: 60_000,
  });
}

export function useNotificationTemplate(id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.notifTemplate(id ?? ''),
    queryFn: () => api.get(`/notifications/templates/${id}`).then(payloadOf),
    enabled: !!id,
  });
}

export function useNotificationLogs() {
  return useQuery({
    queryKey: adminKeys.notifLogs(),
    queryFn: () =>
      api.get('/notifications/logs').then((r) =>
        arrayFromApi(payloadOf(r), ['logs', 'notifications']).map((raw) => {
          const l = raw as Record<string, unknown>;
          return {
            ...l,
            id: String(l.id ?? crypto.randomUUID()),
            time: String(l.time ?? l.createdAt ?? l.sentAt ?? l.timestamp ?? l.deliveredAt ?? ''),
            channel: String(l.channel ?? l.deliveryChannel ?? ''),
            recipient: String(l.recipient ?? l.recipientPhone ?? l.recipientEmail ?? l.recipientName ?? ''),
            eventType: String(l.eventType ?? l.event_type ?? l.type ?? ''),
            status: String(l.status ?? l.deliveryStatus ?? ''),
            attempts: Number(l.attempts ?? l.retryCount ?? 0),
            provider: String(l.provider ?? l.gateway ?? l.providerResponse ?? ''),
          };
        }),
      ),
    staleTime: 15_000,
  });
}

export function useNotificationStats() {
  return useQuery({
    queryKey: adminKeys.notifStats(),
    queryFn: () => api.get('/notifications/stats').then(payloadOf),
    staleTime: 15_000,
  });
}

export function useAdminAuditEvents() {
  return useQuery({
    queryKey: adminKeys.audit(),
    queryFn: () => api.get('/admin/system/audit').then((r) => toAuditEvents(payloadOf(r))),
    staleTime: 15_000,
  });
}

export function useAdminReportJobs() {
  return useQuery({
    queryKey: adminKeys.reportJobs(),
    queryFn: () =>
      api.get('/reports/jobs').then((r) =>
        arrayFromApi(payloadOf(r), ['jobs', 'reportJobs']).map((raw) => {
          const j = raw as Record<string, unknown>;
          return {
            ...j,
            id: String(j.id ?? crypto.randomUUID()),
            name: String(j.name ?? j.title ?? j.reportName ?? ''),
            status: String(j.status ?? j.jobStatus ?? ''),
            requestedBy: String(j.requestedBy ?? j.createdBy ?? j.requestedByName ?? ''),
            role: String(j.role ?? j.requestedByRole ?? ''),
            scope: String(j.scope ?? j.reportScope ?? ''),
            format: String(j.format ?? j.outputFormat ?? ''),
            // normalise created date — API may use createdAt, requestedAt, etc.
            created: String(j.created ?? j.createdAt ?? j.created_at ?? j.requestedAt ?? ''),
          };
        }),
      ),
    staleTime: 15_000,
  });
}

export function useSystemSettings() {
  return useQuery({
    queryKey: adminKeys.systemSettings(),
    queryFn: () => api.get('/admin/system/settings').then(payloadOf),
    staleTime: 60_000,
  });
}

export function useUpdateSystemSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (settings: Record<string, unknown>) =>
      api.patch('/admin/system/settings', { settings }).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.systemSettings() }),
  });
}

export function useReportCardPolicy() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.reportCardPolicy(), activeSchoolKey] as const,
    queryFn: () => api.get('/academics/report-card-policy').then(payloadOf),
    staleTime: 30_000,
  });
}

export function useReportCardRecalculationPreview(termId: string) {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.reportCardRecalculation(termId), activeSchoolKey] as const,
    queryFn: () => api.get('/academics/report-card-policy/recalculation-preview', { params: { termId } }).then(payloadOf),
    enabled: !!termId,
    staleTime: 10_000,
  });
}

export function useUpdateReportCardPolicyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (policy: Record<string, unknown>) =>
      api.patch('/academics/report-card-policy', policy).then(payloadOf),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.reportCardPolicy() }),
  });
}

export function useRecalculateReportCardsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (termId: string) =>
      api.post('/academics/report-card-policy/recalculate', { termId }).then(payloadOf),
    onSuccess: (_data, termId) => {
      qc.invalidateQueries({ queryKey: adminKeys.reportCardPolicy() });
      qc.invalidateQueries({ queryKey: adminKeys.reportCardRecalculation(termId) });
    },
  });
}

export function useAcademicYears() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.academicYears(), activeSchoolKey] as const,
    queryFn: () => api.get('/students/academic-years').then((r) => arrayFromApi(payloadOf(r), ['academicYears', 'years'])),
    staleTime: 60_000,
  });
}

export function useTerms() {
  const activeSchoolKey = useActiveSchoolKey();
  return useQuery({
    queryKey: [...adminKeys.terms(), activeSchoolKey] as const,
    queryFn: () => api.get('/students/terms').then((r) => arrayFromApi(payloadOf(r), ['terms'])),
    staleTime: 60_000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useDeactivateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.patch(`/auth/users/${id}/deactivate`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useActivateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.patch(`/auth/users/${id}/activate`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

/** A user's school memberships (active + historical). */
export function useUserMemberships(userId: string | undefined) {
  return useQuery({
    queryKey: ['user-memberships', userId ?? ''],
    queryFn: () => api.get(`/auth/users/${userId}/memberships`).then(payloadOf),
    enabled: !!userId,
    staleTime: 15_000,
  });
}

/** Linked-record summary explaining why a user can/can't be deleted or moved. */
export function useUserUsage(userId: string | undefined) {
  return useQuery({
    queryKey: ['user-usage', userId ?? ''],
    queryFn: () => api.get(`/auth/users/${userId}/usage`).then(payloadOf),
    enabled: !!userId,
    staleTime: 15_000,
  });
}

/** Add a school membership to a user. */
export function useAddMembershipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { authUserId: string; schoolId?: string; role: string }) =>
      api.post('/auth/memberships', body).then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['user-memberships', v.authUserId] });
      qc.invalidateQueries({ queryKey: adminKeys.users() });
    },
  });
}

/** Revoke a school membership by membership id. */
export function useRemoveMembershipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId }: { membershipId: string; userId?: string }) =>
      api.delete(`/auth/memberships/${membershipId}`).then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      if (v.userId) qc.invalidateQueries({ queryKey: ['user-memberships', v.userId] });
      qc.invalidateQueries({ queryKey: adminKeys.users() });
    },
  });
}

/** Safe delete — server blocks with a clear message when the user has links. */
export function useDeleteUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/auth/users/${id}`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

/** Move a staff user to another school (deactivates old membership, adds new). */
export function useMoveUserSchoolMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, toSchoolId }: { userId: string; toSchoolId: string }) =>
      api.post(`/auth/users/${userId}/move-school`, { toSchoolId }).then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['user-memberships', v.userId] });
      qc.invalidateQueries({ queryKey: adminKeys.users() });
    },
  });
}

export function useChangeUserRoleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api.patch(`/auth/users/${id}/role`, { role }).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useUnlockUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.patch(`/auth/users/${id}/unlock`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useResetUserPwMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/auth/users/${id}/reset-password`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useRevealTemporaryPasswordMutation() {
  return useMutation({
    mutationFn: (id: string) =>
      api.get(`/auth/users/${id}/temporary-password`).then((r) => r.data?.data ?? r.data),
  });
}

export function useCreateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/auth/users', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useInviteUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/auth/users/${id}/invite`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useActivateGradingScaleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.patch(`/academics/grading-scales/${id}/activate`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.gradingScales() }),
  });
}

export function useCreateGradingScaleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/academics/grading-scales', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.gradingScales() }),
  });
}

export function useUpdateGradingScaleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/academics/grading-scales/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.gradingScales() }),
  });
}

export function useSaveAssessmentTypesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { rows: Array<Record<string, unknown>>; deactivateIds?: string[] }) => {
      const deactivated = await Promise.all((payload.deactivateIds ?? []).map((id) =>
        api.patch(`/academics/assessment-types/${id}`, { isActive: false }).then((r) => r.data?.data ?? r.data),
      ));
      const saved = await Promise.all(payload.rows.map((row) => {
        const id = String(row.id ?? '');
        const isNew = !id || id.startsWith('new-');
        const body = { ...row };
        delete body.id;
        return isNew
          ? api.post('/academics/assessment-types', body).then((r) => r.data?.data ?? r.data)
          : api.patch(`/academics/assessment-types/${id}`, body).then((r) => r.data?.data ?? r.data);
      }));
      return { saved, deactivated };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.assessmentTypes() }),
  });
}

export function useUpdateNotificationTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/notifications/templates/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.notifTemplates() }),
  });
}

export function useCreateClassMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/classes', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.classes() }),
  });
}

export function useCreateClassPathwayMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/class-pathways', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.pathways() });
      qc.invalidateQueries({ queryKey: adminKeys.classes() });
    },
  });
}

export function useUpdateClassMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/students/classes/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.classes() }),
  });
}

export function useCreateSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/academics/subjects', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.subjects() }),
  });
}

export function useUpdateSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/academics/subjects/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.subjects() }),
  });
}

export function useCreateCombinationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/academics/subject-combinations', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.combinations() }),
  });
}

export function useUpdateCombinationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) =>
      api.patch(`/academics/subject-combinations/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.combinations() }),
  });
}

/** Seed the predefined A-Level combinations for an academic year (idempotent). */
export function useSeedPredefinedCombinationsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { academicYearId: string; codes?: string[] }) =>
      api.post('/academics/subject-combinations/seed-predefined', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.combinations() }),
  });
}

export function useDeleteCombinationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/academics/subject-combinations/${id}`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.combinations() }),
  });
}

export function useCreateAcademicYearMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/academic-years', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.academicYears() }),
  });
}

export function useCreateTermMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/terms', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.terms() }),
  });
}

export function useDeleteAcademicYearMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/students/academic-years/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.academicYears() }),
  });
}

export function useDeleteTermMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/students/terms/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.terms() });
      qc.invalidateQueries({ queryKey: adminKeys.academicYears() });
    },
  });
}

export function useDeleteClassMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/students/classes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.classes() }),
  });
}

export function useDeleteSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/academics/subjects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.subjects() }),
  });
}

export function useDeleteGradingScaleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/academics/grading-scales/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.gradingScales() }),
  });
}

export function useBulkPromoteMutation() {
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students/promotions/bulk', payload).then((r) => r.data?.data ?? r.data),
  });
}

export function useCreateStudentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/students', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.students() }),
  });
}

export function useSendManualNotificationMutation() {
  return useMutation({
    mutationFn: (payload: unknown) =>
      api.post('/notifications/send-manual', payload).then((r) => r.data?.data ?? r.data),
  });
}


export function useUpdateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api.patch(`/auth/users/${id}`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: [...adminKeys.all, 'users'] });
      qc.invalidateQueries({ queryKey: adminKeys.user(variables.id) });
    },
  });
}

// ─── Timetable System ─────────────────────────────────────────────────────────

export const timetableKeys = {
  venues: () => ['timetable', 'venues'] as const,
  activities: () => ['timetable', 'activities'] as const,
  sheets: (params?: Record<string, unknown>) => ['timetable', 'sheets', params ?? {}] as const,
  sheet: (id: string) => ['timetable', 'sheet', id] as const,
};

export function useVenues(filters?: Record<string, string>) {
  return useQuery({
    queryKey: timetableKeys.venues(),
    queryFn: () => api.get('/academics/venues', { params: filters }).then((r) => {
      const data = r.data?.data ?? r.data;
      return Array.isArray(data) ? data : [];
    }),
    staleTime: 60_000,
  });
}

export function useTimetableActivities(filters?: Record<string, string>) {
  return useQuery({
    queryKey: timetableKeys.activities(),
    queryFn: () => api.get('/academics/timetable-activities', { params: filters }).then((r) => {
      const data = r.data?.data ?? r.data;
      return Array.isArray(data) ? data : [];
    }),
    staleTime: 60_000,
  });
}

export function useTimetableSheets(params?: Record<string, string>) {
  return useQuery({
    queryKey: timetableKeys.sheets(params),
    queryFn: () => api.get('/academics/timetable-sheets', { params }).then((r) => {
      const data = r.data?.data ?? r.data;
      return Array.isArray(data) ? data : [];
    }),
    staleTime: 30_000,
  });
}

export function useTimetableSheet(id: string | undefined) {
  return useQuery({
    queryKey: timetableKeys.sheet(id ?? ''),
    queryFn: () => api.get(`/academics/timetable-sheets/${id}`).then((r) => r.data?.data ?? r.data),
    enabled: !!id,
    staleTime: 15_000,
  });
}

export function useCreateVenueMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) => api.post('/academics/venues', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.venues() }),
  });
}

export function useUpdateVenueMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) => api.patch(`/academics/venues/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.venues() }),
  });
}

export function useDeleteVenueMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/academics/venues/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.venues() }),
  });
}

export function useCreateTimetableActivityMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) => api.post('/academics/timetable-activities', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.activities() }),
  });
}

export function useUpdateTimetableActivityMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) => api.patch(`/academics/timetable-activities/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.activities() }),
  });
}

export function useDeleteTimetableActivityMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/academics/timetable-activities/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: timetableKeys.activities() }),
  });
}

export function useCreateTimetableSheetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) => api.post('/academics/timetable-sheets', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'sheets'] }),
  });
}

export function useUpdateTimetableSheetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) => api.patch(`/academics/timetable-sheets/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['timetable', 'sheets'] });
      qc.invalidateQueries({ queryKey: timetableKeys.sheet(id) });
    },
  });
}

export function useDeleteTimetableSheetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/academics/timetable-sheets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'sheets'] }),
  });
}

export function useCreateTimetableSlotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) => api.post('/academics/timetable-slots', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: (data: any) => {
      if (data?.sheetId) qc.invalidateQueries({ queryKey: timetableKeys.sheet(data.sheetId) });
    },
  });
}

export function useUpdateTimetableSlotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: unknown }) => api.patch(`/academics/timetable-slots/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: (data: any) => {
      if (data?.sheetId) qc.invalidateQueries({ queryKey: timetableKeys.sheet(data.sheetId) });
    },
  });
}

export function useDeleteTimetableSlotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, sheetId }: { id: string; sheetId: string }) => api.delete(`/academics/timetable-slots/${id}`).then(() => ({ sheetId })),
    onSuccess: ({ sheetId }) => qc.invalidateQueries({ queryKey: timetableKeys.sheet(sheetId) }),
  });
}

export function useAutoGenerateTimetableMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sheetId, payload }: { sheetId: string; payload: unknown }) =>
      api.post(`/academics/timetable-sheets/${sheetId}/auto-generate`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: (data: any) => {
      if (data?.id) qc.invalidateQueries({ queryKey: timetableKeys.sheet(data.id) });
      qc.invalidateQueries({ queryKey: ['timetable', 'sheets'] });
    },
  });
}

export function useRunEngineAdminMutation() {
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post('/analytics/reports/generate', {
        reportType: 'PERFORMANCE_ENGINE',
        scope: body.scope ?? 'WHOLE_SCHOOL',
        parameters: body.thresholds,
      }).then((r) => r.data?.data ?? r.data),
  });
}

// ─── Student sub-resource queries ─────────────────────────────────────────────

export function useStudentGuardians(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'student', id, 'guardians'],
    queryFn: () => id
      ? api.get(`/students/${id}/guardians`).then((r) => {
          const d = r.data?.data ?? r.data;
          return Array.isArray(d) ? d : [];
        }).catch(() => [] as unknown[])
      : Promise.resolve([] as unknown[]),
    enabled: !!id,
  });
}

export function useStudentAttendance(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'student', id, 'attendance'],
    queryFn: () => id
      ? api.get(`/students/attendance/summary/${id}`).then((r) => r.data?.data ?? r.data ?? null).catch(() => null)
      : Promise.resolve(null),
    enabled: !!id,
    retry: false,
  });
}

export function useStudentPerformance(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'student', id, 'performance'],
    queryFn: () => id
      ? api.get(`/students/performance/${id}`).then((r) => {
          const d = r.data?.data ?? r.data;
          if (Array.isArray(d)) return d;
          if (Array.isArray(d?.snapshots)) return d.snapshots;
          if (d?.chartData && typeof d.chartData === 'object') {
            const names = new Map(
              (Array.isArray(d?.trends) ? d.trends : []).map((trend: Record<string, unknown>) => [String(trend.subjectId ?? ''), String(trend.subjectName ?? 'Subject')]),
            );
            return Object.entries(d.chartData as Record<string, Array<Record<string, unknown>>>).flatMap(([subjectId, points]) =>
              (Array.isArray(points) ? points : []).map((point) => ({ ...point, subjectId, subjectName: names.get(subjectId) ?? 'Subject' })),
            );
          }
          if (Array.isArray(d?.trends)) return d.trends;
          return [];
        }).catch(() => [] as unknown[])
      : Promise.resolve([] as unknown[]),
    enabled: !!id,
    retry: false,
  });
}

export function useStudentFinance(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'student', id, 'finance'],
    queryFn: async () => {
      if (!id) return null;
      try {
        const invoicesPayload = await api.get(`/finance/invoices/student/${id}`).then((r) => r.data?.data ?? r.data);
        const invoices = Array.isArray(invoicesPayload) ? invoicesPayload : arrayFromApi(invoicesPayload, ['items', 'invoices']);
        const balance = invoices.reduce((sum, inv) => sum + Number((inv as Record<string, unknown>).outstandingBalance ?? 0), 0);
        const totalPaid = invoices.reduce((sum, inv) => sum + Number((inv as Record<string, unknown>).paidAmount ?? 0), 0);
        const totalInvoiced = invoices.reduce((sum, inv) => sum + Number((inv as Record<string, unknown>).totalAmount ?? 0), 0);
        const payments = invoices.flatMap((inv) => {
          const invoice = inv as Record<string, unknown>;
          return arrayFromApi(invoice.payments).map((payment) => ({
            ...(payment as Record<string, unknown>),
            invoiceNumber: invoice.invoiceNumber,
          }));
        });
        return {
          balance,
          totalPaid,
          totalInvoiced,
          invoices,
          payments,
          transactions: invoices.map((inv) => ({
            date: (inv as Record<string, unknown>).dueDate ?? (inv as Record<string, unknown>).createdAt,
            description: (inv as Record<string, unknown>).invoiceNumber ?? 'Invoice',
            amount: (inv as Record<string, unknown>).outstandingBalance ?? (inv as Record<string, unknown>).totalAmount ?? 0,
            type: 'charge',
          })),
        };
      } catch {
        return null;
      }
    },
    enabled: !!id,
    retry: false,
  });
}

export function useStudentDiscipline(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'student', id, 'discipline'],
    queryFn: () => id
      ? api.get(`/students/discipline/${id}`).then((r) => {
          const d = r.data?.data ?? r.data;
          return Array.isArray(d) ? d : [];
        }).catch(() => [] as unknown[])
      : Promise.resolve([] as unknown[]),
    enabled: !!id,
  });
}

export function useUpdateStudentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api.patch(`/students/${id}`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.students() });
      qc.invalidateQueries({ queryKey: ['class-students'] });
    },
  });
}

export function useAddGuardianMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, body }: { studentId: string; body: Record<string, unknown> }) =>
      api.post(`/students/${studentId}/guardians`, body).then((r) => r.data?.data ?? r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['admin', 'student', v.studentId, 'guardians'] });
      qc.invalidateQueries({ queryKey: ['class-students'] });
    },
  });
}

export function useAllDisciplineRecords(filters?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['discipline', 'all', filters ?? {}],
    queryFn: () =>
      api.get('/students/discipline', { params: filters }).then((r) => {
        const d = r.data?.data ?? r.data;
        return Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
      }).catch(() => [] as unknown[]),
    staleTime: 15_000,
  });
}

export function useResolveDisciplineMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ recordId, note }: { recordId: string; note: string }) =>
      api.patch(`/students/discipline/${recordId}/resolve`, { resolutionNote: note }).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['discipline'] }),
  });
}

export function useStudentPortalInviteMutation() {
  return useMutation({
    mutationFn: (studentId: string) =>
      api.post(`/students/${studentId}/portal-invite`).then((r) => r.data?.data ?? r.data),
  });
}

export function useStudentPortalPasswordResetMutation() {
  return useMutation({
    mutationFn: (studentId: string) =>
      api.post(`/students/${studentId}/reset-portal-password`).then((r) => r.data?.data ?? r.data),
  });
}

// ─── System / cache mutations ─────────────────────────────────────────────────

export function useClearCacheMutation() {
  return useMutation({
    mutationFn: (domain: string) =>
      api.post('/admin/system/cache/clear', { domain }).then((r) => r.data?.data ?? r.data),
  });
}

// ─── Announcements ────────────────────────────────────────────────────────────

export function useCancelAnnouncementMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/notifications/announcements/${id}/cancel`, { reason }).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['announcements'] });
      qc.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
}

export function useCreateAnnouncementAdminMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post('/notifications/announcements', body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['announcements'] });
      qc.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
}

// ─── Fee categories ───────────────────────────────────────────────────────────

export function useDeleteFeeCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/finance/fee-categories/${id}`).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance', 'fee-categories'] }),
  });
}

export function useCreateFeeCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; description?: string; isOptional: boolean; isBillablePerTerm: boolean }) =>
      api.post('/finance/fee-categories', body).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance', 'fee-categories'] }),
  });
}

export function useUpdateFeeCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string; isOptional?: boolean; isBillablePerTerm?: boolean; isActive?: boolean } }) =>
      api.patch(`/finance/fee-categories/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance', 'fee-categories'] }),
  });
}

// ─── Class-subject assignment ─────────────────────────────────────────────────

export function useAssignSubjectToClassMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      classId: string;
      subjectId: string;
      academicYearId: string;
      teacherId: string;
      educationStage?: string;
      classLevel?: number;
      combinationId?: string;
      isActive?: boolean;
    }) =>
      api.post('/academics/class-subjects', payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.classes() });
      qc.invalidateQueries({ queryKey: adminKeys.subjects() });
      qc.invalidateQueries({ queryKey: [...adminKeys.all, 'class-subjects'] });
    },
  });
}

export function useUnassignSubjectFromClassMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api.patch(`/academics/class-subjects/${id}`, { isActive: false }).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.classes() });
      qc.invalidateQueries({ queryKey: adminKeys.subjects() });
      qc.invalidateQueries({ queryKey: [...adminKeys.all, 'class-subjects'] });
    },
  });
}

export function useUpdateClassSubjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.patch(`/academics/class-subjects/${id}`, payload).then((r) => r.data?.data ?? r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.classes() });
      qc.invalidateQueries({ queryKey: adminKeys.subjects() });
      qc.invalidateQueries({ queryKey: [...adminKeys.all, 'class-subjects'] });
    },
  });
}
