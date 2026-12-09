import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportWorkflow } from './ReportWorkflowDialog';

describe('report card overview', () => {
  it('shows report contents and available data before the actions', () => {
    const { container } = render(<ReportWorkflow
      title="Attendance summary"
      description="Student attendance by class and date."
      rows={[
        { id: 'a', className: 'Form 1', status: 'Present' },
        { id: 'b', className: 'Form 1', status: 'Absent' },
      ]}
      onDownload={vi.fn()}
    />);

    const overview = screen.getByLabelText('Report overview');
    expect(within(overview).getByText('Student attendance by class and date.')).toBeTruthy();
    expect(within(overview).getByText(/2 records currently available/)).toBeTruthy();
    expect(within(overview).getByText(/Present 1/)).toBeTruthy();
    expect((container.querySelector('[aria-label="Report overview"]')?.compareDocumentPosition(screen.getByRole('button', { name: 'View' })) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('does not count report job metadata as report records', () => {
    render(<ReportWorkflow title="Generated report" description="School health overview." rows={[{ id: 'job-1', report: 'Generated report', status: 'READY' }]} onDownload={vi.fn()} />);
    expect(screen.queryByText(/1 record currently available/)).toBeNull();
  });
});
