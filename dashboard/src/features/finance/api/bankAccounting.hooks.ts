import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api/client';
import { arrayFromApi, payloadOf } from '../../../lib/api/response';

const key = ['finance', 'bank-accounting'] as const;
const base = '/finance/bank-accounting';
export const useBankAccounts = () => useQuery({ queryKey: [...key, 'accounts'], queryFn: () => api.get(`${base}/accounts`).then(r => arrayFromApi(payloadOf(r), ['items'])) });
export const useBankLedger = (id: string, page = 1, limit = 10) => useQuery({ queryKey: [...key, 'ledger', id, page, limit], queryFn: () => api.get(`${base}/accounts/${id}/ledger`, { params: { page, limit } }).then(payloadOf), enabled: Boolean(id) });
export const useReconciliations = () => useQuery({ queryKey: [...key, 'reconciliations'], queryFn: () => api.get(`${base}/reconciliations`).then(r => arrayFromApi(payloadOf(r), ['items'])) });
export const useReconciliation = (id: string) => useQuery({ queryKey: [...key, 'reconciliation', id], queryFn: () => api.get(`${base}/reconciliations/${id}`).then(payloadOf), enabled: Boolean(id) });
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
