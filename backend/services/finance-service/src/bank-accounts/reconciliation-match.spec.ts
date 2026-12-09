import { selectAutomaticBankMatch } from './reconciliation-match';

const statement = { transactionDate: '2026-12-09', description: 'Invoice 102 parent payment', amount: '50000', referenceNumber: null };
const ledger = { id: 'p1', transactionDate: new Date('2026-12-09'), description: 'Invoice 102  parent payment', amount: '50000', referenceNumber: 'PAY-1' };

describe('automatic bank matching', () => {
  it('matches date, narration and amount from the three-column statement', () => {
    expect(selectAutomaticBankMatch(statement, [ledger])?.id).toBe('p1');
  });

  it('does not guess when the date or narration differs', () => {
    expect(selectAutomaticBankMatch(statement, [{ ...ledger, transactionDate: new Date('2026-12-10') }])).toBeUndefined();
    expect(selectAutomaticBankMatch(statement, [{ ...ledger, description: 'Another student' }])).toBeUndefined();
  });

  it('leaves duplicate exact matches for manual review', () => {
    expect(selectAutomaticBankMatch(statement, [ledger, { ...ledger, id: 'p2' }])).toBeUndefined();
  });

  it('keeps unique reference matching when a statement supplies one', () => {
    expect(selectAutomaticBankMatch({ ...statement, referenceNumber: 'PAY-1' }, [{ ...ledger, description: 'Bank wording', transactionDate: new Date('2026-12-10') }])?.id).toBe('p1');
  });
});
