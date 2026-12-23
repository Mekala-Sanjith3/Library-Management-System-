import { useCallback, useEffect, useState } from 'react';
import { reservationApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { useAuth } from '../context/AuthContext';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';
import StatusBadge from '../components/StatusBadge';

export default function ReservationsPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'LIBRARIAN' || user?.role === 'ADMIN';
  const [resPage, setResPage] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadReservations = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = isStaff
        ? await reservationApi.listReservations({
            status: statusFilter || undefined,
            page: targetPage,
            size: 10,
            sort: 'id,desc'
          })
        : await reservationApi.getMyReservations({ page: targetPage, size: 10, sort: 'id,desc' });
      setResPage(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load reservations.'));
    } finally {
      setLoading(false);
    }
  }, [isStaff, statusFilter, page]);

  useEffect(() => {
    loadReservations(page);
  }, [page, loadReservations]);

  const handleCancel = async (id) => {
    setError('');
    setNotice('');
    try {
      await reservationApi.cancelReservation(id);
      setNotice('Reservation cancelled.');
      loadReservations(page);
    } catch (err) {
      setError(extractApiError(err, 'Failed to cancel reservation.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading reservations..." />;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h1 className="h3 mb-0">{isStaff ? 'All Reservations' : 'My Reservations'}</h1>
        {isStaff && (
          <select
            aria-label="Filter reservations by status"
            className="form-select w-auto"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            <option value="WAITING">WAITING</option>
            <option value="READY">READY</option>
            <option value="FULFILLED">FULFILLED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>
        )}
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      {!resPage || resPage.content.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description="Out-of-stock books can be reserved from the Book Catalogue."
        />
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive table-wrapper" tabIndex={0} role="region" aria-label="Reservations table">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Book</th>
                  {isStaff && <th>Member</th>}
                  <th>Status</th>
                  <th>Hold Expires</th>
                  {!isStaff && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {resPage.content.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.id}</td>
                    <td className="fw-medium">{r.bookTitle}</td>
                    {isStaff && <td>{r.memberEmail}</td>}
                    <td><StatusBadge status={r.status} /></td>
                    <td>{r.expiresAt ? new Date(r.expiresAt).toLocaleString() : '-'}</td>
                    {!isStaff && (
                      <td>
                        {(r.status === 'WAITING' || r.status === 'READY') ? (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => handleCancel(r.id)}
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-muted small">-</span>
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
              page={resPage.page}
              totalPages={resPage.totalPages}
              totalElements={resPage.totalElements}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
