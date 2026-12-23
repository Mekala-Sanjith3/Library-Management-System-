import { useCallback, useEffect, useState } from 'react';
import { loanApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';
import StatusBadge from '../components/StatusBadge';

export default function MyLoansPage() {
  const [loansPage, setLoansPage] = useState(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [renewingId, setRenewingId] = useState(null);

  const loadLoans = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = await loanApi.getMyLoans({ page: targetPage, size: 10, sort: 'id,desc' });
      setLoansPage(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load loans.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadLoans(page);
  }, [page, loadLoans]);

  const handleRenew = async (loanId) => {
    setRenewingId(loanId);
    setError('');
    setNotice('');
    try {
      const updated = await loanApi.renewLoan(loanId);
      setNotice(`Loan renewed! New due date: ${updated.dueDate}.`);
      loadLoans(page);
    } catch (err) {
      setError(extractApiError(err, 'Could not renew loan.'));
    } finally {
      setRenewingId(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your loans..." />;

  return (
    <div>
      <h1 className="h3 mb-3">My Loans</h1>
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      {!loansPage || loansPage.content.length === 0 ? (
        <EmptyState
          title="No loans yet"
          description="Visit the library desk with a book from the catalogue to borrow it."
        />
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive table-wrapper" tabIndex={0} role="region" aria-label="My loans table">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Book</th>
                  <th>Issued</th>
                  <th>Due Date</th>
                  <th>Returned</th>
                  <th>Renewals</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loansPage.content.map((loan) => (
                  <tr key={loan.id}>
                    <td>#{loan.id}</td>
                    <td className="fw-medium">{loan.bookTitle}</td>
                    <td>{loan.issuedAt}</td>
                    <td>
                      {loan.dueDate}
                      {loan.overdue && <span className="badge bg-danger ms-2">OVERDUE</span>}
                    </td>
                    <td>{loan.returnedAt || '-'}</td>
                    <td>{loan.renewCount} / 1</td>
                    <td><StatusBadge status={loan.status} /></td>
                    <td>
                      {loan.status === 'ACTIVE' && loan.renewCount < 1 && !loan.overdue ? (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          disabled={renewingId === loan.id}
                          onClick={() => handleRenew(loan.id)}
                        >
                          {renewingId === loan.id ? 'Renewing...' : 'Renew (+14d)'}
                        </button>
                      ) : (
                        <span className="text-muted small">-</span>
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
