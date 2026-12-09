import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api/client';
import { arrayFromApi, payloadOf } from '../../../lib/api/response';
import { useAuthStore } from '../../../lib/auth/authStore';
import { useSchoolStore } from '../../../lib/school/schoolStore';

const key = ['finance', 'bank-accounting'] as const;
const base = '/finance/bank-accounting';
function useBankSchoolId() {
  const selected = useSchoolStore(s => s.activeSchool?.id);
  const user = useAuthStore(s => s.session?.user);
  return selected ?? (user?.scope === 'SCHOOL' && user.schoolIds?.length === 1 ? user.schoolIds[0] : undefined);
}
export const useBankAccounts = () => {
  const schoolId = useBankSchoolId();
  return useQuery({ queryKey: [...key, 'accounts', schoolId], queryFn: () => api.get(`${base}/accounts`).then(r => arrayFromApi(payloadOf(r), ['items'])), enabled: Boolean(schoolId) });
};
export const useBankLedger = (id: string, page = 1, limit = 10) => {
  const schoolId = useBankSchoolId();
  return useQuery({ queryKey: [...key, 'ledger', schoolId, id, page, limit], queryFn: () => api.get(`${base}/accounts/${id}/ledger`, { params: { page, limit } }).then(payloadOf), enabled: Boolean(schoolId && id) });
};
export const useReconciliations = () => {
  const schoolId = useBankSchoolId();
  return useQuery({ queryKey: [...key, 'reconciliations', schoolId], queryFn: () => api.get(`${base}/reconciliations`).then(r => arrayFromApi(payloadOf(r), ['items'])), enabled: Boolean(schoolId) });
};
export const useReconciliation = (id: string) => {
  const schoolId = useBankSchoolId();
  return useQuery({ queryKey: [...key, 'reconciliation', schoolId, id], queryFn: () => api.get(`${base}/reconciliations/${id}`).then(payloadOf), enabled: Boolean(schoolId && id) });
};
function mutation(path: string | ((v: any) => string), method: 'post' | 'delete' = 'post') {
  return () => { const qc = useQueryClient(); return useMutation({ mutationFn: (v: any) => api[method](typeof path === 'function' ? path(v) : path, v.body ?? v).then(payloadOf), onSuccess: () => qc.invalidateQueries({ queryKey: key }) }); };
}
export const useCreateBankAccount = mutation(`${base}/accounts`);
export const useCreateReconciliation = mutation(`${base}/reconciliations`);
export const useAddStatementLines = mutation(v => `${base}/reconciliations/${v.id}/statement-lines`);
export const useMatchStatementLine = mutation(v => `${base}/reconciliations/${v.id}/statement-lines/${v.lineId}/match`);
export const useUnmatchStatementLine = mutation(v => `${base}/reconciliations/${v.id}/statement-lines/${v.lineId}/unmatch`);
export const useAutoMatchReconciliation = mutation(v => `${base}/reconciliations/${v.id}/auto-match`);
export const useCompleteReconciliation = mutation(v => `${base}/reconciliations/${v.id}/complete`);
export const useDeleteReconciliation = mutation(v => `${base}/reconciliations/${v.id}`, 'delete');
