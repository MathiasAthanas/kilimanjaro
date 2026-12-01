export type FinanceStatus =
  | 'PAID'
  | 'PARTIAL'
  | 'OVERDUE'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'VOID'
  | 'CANCELLED'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'DISPOSED'
  | 'ISSUED'
  | 'PARTIALLY_PAID'
  | 'WAIVED'
  | 'DRAFT'
  | 'CONFIRMED'
  | 'REFUNDED';

export type PaymentMethod = 'CASH' | 'BANK' | 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'SCHOLARSHIP' | 'WAIVER' | 'OTHER';

export type Invoice = {
  id: string;
  number: string;
  studentId: string;
  student: string;
  registration: string;
  guardian: string;
  className: string;
  term: string;
  total: number;
  paid: number;
  outstanding: number;
  status: Extract<FinanceStatus, 'PAID' | 'PARTIAL' | 'PARTIALLY_PAID' | 'ISSUED' | 'DRAFT' | 'WAIVED' | 'OVERDUE' | 'VOID' | 'CANCELLED'>;
  dueDate: string;
  lastPayment: string;
  lineItems: Array<{ id?: string; category: string; amount: number; mandatory: boolean; discountAmount?: number; discountReason?: string; waivedAmount?: number; waiverReason?: string }>;
};

export type Payment = {
  id: string;
  number?: string;
  paymentNumber?: string;
  invoiceId: string;
  invoiceNumber: string;
  student: string;
  registration?: string;
  method: PaymentMethod;
  amount: number;
  status: Extract<FinanceStatus, 'PENDING' | 'APPROVED' | 'CONFIRMED' | 'REJECTED' | 'REFUNDED' | 'CANCELLED'>;
  enteredBy: string;
  date: string;
  receiptId?: string;
  reference?: string;
  evidence?: string;
  notes: string;
};

export type Receipt = {
  id: string;
  number: string;
  paymentId: string;
  paymentNumber?: string;
  student: string;
  amount: number;
  method: PaymentMethod;
  issuedAt: string;
  status: Extract<FinanceStatus, 'ACTIVE' | 'VOID'>;
};

export type FeeCategory = {
  id: string;
  order: number;
  name: string;
  code: string;
  amount: number;
  frequency: string;
  mandatory: boolean;
  active: boolean;
  usedByStructures: number;
  usedByAssignments?: number;
  usedByInvoices?: number;
};

export type FeeStructure = {
  id: string;
  category: string;
  className: string;
  educationStage: 'Primary' | 'O-Level' | 'A-Level';
  classLevel?: number;
  studentGroup?: string;
  amount: number;
  effectiveTerm: string;
  active: boolean;
};

export type FeeAssignment = {
  id: string;
  student: string;
  className: string;
  category: string;
  amount: number;
  term: string;
  effectiveDate: string;
};

export type Asset = {
  id: string;
  name: string;
  assetNumber?: string;
  isGroup?: boolean;
  groupType?: string;
  parentAssetId?: string;
  childCount?: number;
  groupPurchaseCost?: number;
  groupCurrentValue?: number;
  childAssets?: Asset[];
  category: string;
  type: string;
  quantity?: number;
  unitCost?: number;
  brand: string;
  serial: string;
  purchaseDate: string;
  purchaseCost: number;
  currentValue: number;
  location: string;
  assignedTo: string;
  condition: string;
  warrantyExpiry: string;
  status: Extract<FinanceStatus, 'ACTIVE' | 'DISPOSED'>;
};

export type AuditEntry = {
  id: string;
  date: string;
  actor: string;
  action: string;
  entity: string;
  correlationId: string;
  before: Record<string, string | number | boolean>;
  after: Record<string, string | number | boolean>;
};

export type FinanceOverview = {
  totalInvoiced: number;
  totalCollected: number;
  outstanding: number;
  collectionRate: number;
  today: number;
  overdueInvoices: number;
};
