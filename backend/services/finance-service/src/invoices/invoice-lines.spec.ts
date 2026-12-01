import { invoiceTotalCents, lineNetCents, pdfRows } from './invoice-lines';

const tuition = { feeCategoryName: 'Tuition Fee', amount: 500000, discountAmount: 100000, waivedAmount: 0 };
const books = { feeCategoryName: 'Books', amount: 200000, discountAmount: 0, waivedAmount: 50000 };
const meals = { feeCategoryName: 'Meals', amount: 300000 };

describe('invoice line money', () => {
  it('owes each fee minus its own discount and waiver', () => {
    expect(lineNetCents(tuition)).toBe(40000000);
    expect(lineNetCents(books)).toBe(15000000);
    expect(lineNetCents(meals)).toBe(30000000);
  });

  it('totals the invoice from the lines and the whole-invoice discount', () => {
    expect(invoiceTotalCents([tuition, books, meals], 0)).toBe(85000000);
    expect(invoiceTotalCents([tuition, books, meals], 50000)).toBe(80000000);
    expect(invoiceTotalCents([meals], 999999)).toBe(0);
  });

  it('prints rows whose balances add up to what is still owed', () => {
    const rows = pdfRows([tuition, books, meals], 50000, 450000);
    const balance = rows.reduce((s, r) => s + r.balance, 0);
    expect(balance).toBe(800000 - 450000);
    expect(rows.map((r) => r.name)).toEqual(['Tuition Fee', 'Books', 'Meals', 'Discount: Tuition Fee', 'Waived: Books', 'Discount']);
    expect(rows[0]).toMatchObject({ amount: 500000, paid: 400000, balance: 100000 });
    expect(rows[1]).toMatchObject({ amount: 200000, paid: 50000, balance: 150000 });
  });
});
