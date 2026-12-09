type MatchableLine = {
  amount: unknown;
  transactionDate: Date | string;
  description: string;
  referenceNumber?: string | null;
};

function day(value: Date | string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

function narration(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Never guess from amount alone: repeated school-fee amounts are common. */
export function selectAutomaticBankMatch<T extends MatchableLine>(line: MatchableLine, candidates: T[]): T | undefined {
  const sameAmount = candidates.filter((candidate) => Math.abs(Number(candidate.amount) - Number(line.amount)) <= 0.01);
  const reference = line.referenceNumber?.trim().toLowerCase();
  if (reference) {
    const byReference = sameAmount.filter((candidate) => candidate.referenceNumber?.trim().toLowerCase() === reference);
    if (byReference.length === 1) return byReference[0];
  }
  const exact = sameAmount.filter((candidate) =>
    day(candidate.transactionDate) === day(line.transactionDate)
    && narration(candidate.description) === narration(line.description),
  );
  return exact.length === 1 ? exact[0] : undefined;
}
