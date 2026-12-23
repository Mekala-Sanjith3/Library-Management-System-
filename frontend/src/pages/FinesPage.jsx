import { useCallback, useEffect, useState } from 'react';
import { fineApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { useAuth } from '../context/AuthContext';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';
import StatusBadge from '../components/StatusBadge';

export default function FinesPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'LIBRARIAN' || user?.role === 'ADMIN';
  const [finesPage, setFinesPage] = useState(null);
  const [unpaidTotal, setUnpaidTotal] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [payingId, setPayingId] = useState(null);

  const loadFines = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      if (isStaff) {
        const data = await fineApi.listFines({
          status: statusFilter || undefined,
          page: targetPage,
          size: 10,
          sort: 'id,desc'
        });
        setFinesPage(data);
      } else {
        const [data, summary] = await Promise.all([
          fineApi.getMyFines({ page: targetPage, size: 10, sort: 'id,desc' }),
          fineApi.getMyUnpaidTotal()
        ]);
        setFinesPage(data);
        setUnpaidTotal(summary.unpaidTotal);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fines.'));
    } finally {
      setLoading(false);
    }
  }, [isStaff, statusFilter, page]);

  useEffect(() => {
    loadFines(page);
  }, [page, loadFines]);

  const handlePay = async (fineId) => {
    setPayingId(fineId);
    setError('');
    setNotice('');
    try {
      const paid = await fineApi.payFine(fineId);
      setNotice(`Fine #${fineId} marked PAID (Ref: ${paid.paymentReference}).`);
      loadFines(page);
    } catch (err) {
      setError(extractApiError(err, 'Failed to mark fine as paid.'));
    } finally {
      setPayingId(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading fines..." />;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h1 className="h3 mb-0">{isStaff ? 'All Fines' : 'My Fines'}</h1>
        {isStaff && (
          <select
            aria-label="Filter fines by status"
            className="form-select w-auto"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            <option value="UNPAID">UNPAID</option>
            <option value="PAID">PAID</option>
          </select>
        )}
      </div>

      {!isStaff && unpaidTotal !== null && (
        <div className={`alert ${Number(unpaidTotal) > 100 ? 'alert-danger' : 'alert-info'}`}>
          Total Unpaid Fines: <strong>Rs {Number(unpaidTotal).toFixed(2)}</strong>
          {Number(unpaidTotal) > 100 && ' — Borrowing is blocked until unpaid fines are Rs 100 or less.'}
        </div>
      )}

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      {!finesPage || finesPage.content.length === 0 ? (
        <EmptyState title="No fines recorded" description="Return books on time to keep your account clear." />
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive table-wrapper" tabIndex={0} role="region" aria-label="Fines table">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Loan</th>
                  {isStaff && <th>Member</th>}
                  <th>Book</th>
                  <th>Days Late</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Ref</th>
                  {user?.role === 'LIBRARIAN' && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {finesPage.content.map((f) => (
                  <tr key={f.id}>
                    <td>#{f.id}</td>
                    <td>#{f.loanId}</td>
                    {isStaff && <td>{f.memberEmail}</td>}
                    <td>{f.bookTitle}</td>
                    <td>{f.overdueDays}</td>
                    <td className="fw-semibold">Rs {Number(f.amount).toFixed(2)}</td>
                    <td><StatusBadge status={f.status} /></td>
                    <td>{f.paymentReference || '-'}</td>
                    {user?.role === 'LIBRARIAN' && (
                      <td>
                        {f.status === 'UNPAID' ? (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={payingId === f.id}
                            onClick={() => handlePay(f.id)}
                          >
                            {payingId === f.id ? 'Processing...' : 'Mark Paid'}
                          </button>
                        ) : (
                          <span className="text-muted small">Paid</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-3 pt-0">
            <PaginationBar
              page={finesPage.page}
              totalPages={finesPage.totalPages}
              totalElements={finesPage.totalElements}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
