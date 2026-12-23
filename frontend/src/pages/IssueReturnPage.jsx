import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { bookApi, loanApi, userApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';
import StatusBadge from '../components/StatusBadge';

export default function IssueReturnPage() {
  const [searchParams] = useSearchParams();
  const [members, setMembers] = useState([]);
  const [books, setBooks] = useState([]);
  const [loansPage, setLoansPage] = useState(null);
  const [memberId, setMemberId] = useState('');
  const [bookId, setBookId] = useState(searchParams.get('bookId') || '');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [actionLoanId, setActionLoanId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDropdowns = useCallback(async () => {
    const [mData, bData] = await Promise.all([
      userApi.listMembers({ active: true, page: 0, size: 100 }),
      bookApi.searchBooks({ page: 0, size: 100, sort: 'title,asc' })
    ]);
    setMembers(mData.content || []);
    setBooks(bData.content || []);
  }, []);

  const loadLoans = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const data = await loanApi.listLoans({
        status: statusFilter || undefined,
        page: targetPage,
        size: 10,
        sort: 'id,desc'
      });
      setLoansPage(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load loans.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadDropdowns().catch(() => {});
  }, [loadDropdowns]);

  useEffect(() => {
    loadLoans(page);
  }, [page, loadLoans]);

  const handleIssue = async (e) => {
    e.preventDefault();
    if (!memberId || !bookId) {
      setError('Please select both a member and a book.');
      return;
    }
    setIssuing(true);
    setError('');
    setNotice('');
    try {
      const loan = await loanApi.issueLoan({ memberId: Number(memberId), bookId: Number(bookId) });
      setNotice(`Issued "${loan.bookTitle}" to ${loan.memberName} (Loan #${loan.id}, Status: ${loan.status}).`);
      await Promise.all([loadLoans(0), loadDropdowns()]);
      setPage(0);
    } catch (err) {
      setError(extractApiError(err, 'Failed to issue loan.'));
    } finally {
      setIssuing(false);
    }
  };

  const handleReturn = async (loanId) => {
    setActionLoanId(loanId);
    setError('');
    setNotice('');
    try {
      const updated = await loanApi.returnLoan(loanId);
      setNotice(`Loan #${loanId} returned (${updated.bookTitle}).`);
      await Promise.all([loadLoans(page), loadDropdowns()]);
    } catch (err) {
      setError(extractApiError(err, 'Failed to return book.'));
    } finally {
      setActionLoanId(null);
    }
  };

  const handleSimulateOverdue = async (loanId) => {
    setActionLoanId(loanId);
    setError('');
    setNotice('');
    try {
      const updated = await loanApi.simulateOverdue(loanId, 4);
      setNotice(`Loan #${loanId} due date shifted back 4 days (${updated.dueDate}) for overdue testing.`);
      loadLoans(page);
    } catch (err) {
      setError(extractApiError(err, 'Failed to simulate overdue.'));
    } finally {
      setActionLoanId(null);
    }
  };

  return (
    <div>
      <h1 className="h3 mb-3">Issue &amp; Return Desk</h1>
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body">
          <h2 className="h5 mb-3">Issue a Book</h2>
          <form onSubmit={handleIssue} className="row g-2 align-items-end">
            <div className="col-md-5">
              <label htmlFor="issue-member" className="form-label small">Member</label>
              <select
                id="issue-member"
                className="form-select"
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                required
              >
                <option value="">Select active member...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                ))}
              </select>
            </div>
            <div className="col-md-5">
              <label htmlFor="issue-book" className="form-label small">Book</label>
              <select
                id="issue-book"
                className="form-select"
                value={bookId}
                onChange={(e) => setBookId(e.target.value)}
                required
              >
                <option value="">Select book...</option>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.availableCopies}/{b.totalCopies} avail)
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <button type="submit" className="btn btn-success w-100" disabled={issuing}>
                {issuing ? 'Issuing...' : 'Issue Book'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center mb-2">
        <h2 className="h5 mb-0">Loans</h2>
        <select
          aria-label="Filter loans by status"
          className="form-select w-auto"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING">PENDING</option>
          <option value="RETURNED">RETURNED</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading loans..." />
      ) : !loansPage || loansPage.content.length === 0 ? (
        <EmptyState title="No loans match this filter" />
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive table-wrapper" tabIndex={0} role="region" aria-label="All loans table">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loansPage.content.map((loan) => (
                  <tr key={loan.id}>
                    <td>#{loan.id}</td>
                    <td>{loan.memberName}<br /><small className="text-muted">{loan.memberEmail}</small></td>
                    <td className="fw-medium">{loan.bookTitle}</td>
                    <td>
                      {loan.dueDate}
                      {loan.overdue && <span className="badge bg-danger ms-2">OVERDUE</span>}
                    </td>
                    <td><StatusBadge status={loan.status} /></td>
                    <td>
                      {loan.status === 'ACTIVE' ? (
                        <div className="d-flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={actionLoanId === loan.id}
                            onClick={() => handleReturn(loan.id)}
                          >
                            Return
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-warning btn-sm"
                            disabled={actionLoanId === loan.id}
                            onClick={() => handleSimulateOverdue(loan.id)}
                          >
                            Mark 4d Overdue
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted small">Returned {loan.returnedAt || ''}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-3 pt-0">
            <PaginationBar
              page={loansPage.page}
              totalPages={loansPage.totalPages}
              totalElements={loansPage.totalElements}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
