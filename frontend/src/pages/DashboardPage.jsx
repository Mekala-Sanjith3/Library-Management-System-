import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fineApi, loanApi, notificationApi, reportApi, reservationApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert, LoadingSpinner } from '../components/StateBlocks';

export default function DashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (user?.role === 'MEMBER') {
          const [loans, reservations, unpaid, notifications] = await Promise.all([
            loanApi.getMyLoans({ page: 0, size: 5 }),
            reservationApi.getMyReservations({ page: 0, size: 5 }),
            fineApi.getMyUnpaidTotal(),
            notificationApi.getMyNotifications({ page: 0, size: 5 })
          ]);
          if (!active) return;
          setStats({
            activeLoans: loans.content.filter((l) => l.status === 'ACTIVE').length,
            totalLoans: loans.totalElements,
            activeReservations: reservations.content.filter(
              (r) => r.status === 'WAITING' || r.status === 'READY'
            ).length,
            unpaidFine: unpaid.unpaidTotal ?? 0,
            unreadNotifications: notifications.content.filter((n) => !n.read).length
          });
        } else {
          const [loanReport, fineReport] = await Promise.all([
            reportApi.getLoanReport(),
            reportApi.getFineReport()
          ]);
          if (!active) return;
          setStats({ loanReport, fineReport });
        }
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load dashboard summary.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.role]);

  if (loading) return <LoadingSpinner label="Loading dashboard..." />;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 mb-1">Welcome, {user?.name}</h1>
          <p className="text-muted mb-0">Role: {user?.role} | {user?.email}</p>
        </div>
        <Link to="/books" className="btn btn-primary">Browse Book Catalogue</Link>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {user?.role === 'MEMBER' && stats && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Active Loans (Max 3)</div>
                  <div className="fs-3 fw-bold">{stats.activeLoans}</div>
                  <Link to="/my-loans" className="small">View My Loans</Link>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Active Reservations</div>
                  <div className="fs-3 fw-bold">{stats.activeReservations}</div>
                  <Link to="/reservations" className="small">View Reservations</Link>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Unpaid Fines (Limit Rs 100)</div>
                  <div className="fs-3 fw-bold">Rs {Number(stats.unpaidFine).toFixed(2)}</div>
                  <Link to="/fines" className="small">View Fines</Link>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Unread Notifications</div>
                  <div className="fs-3 fw-bold">{stats.unreadNotifications}</div>
                  <Link to="/notifications" className="small">View Notifications</Link>
                </div>
              </div>
            </div>
          </div>
          <div className="card shadow-sm border-0">
            <div className="card-body">
              <h2 className="h5">Borrowing Rules</h2>
              <ul className="mb-0 text-muted">
                <li>Maximum 3 active loans per member; loan period is 14 days.</li>
                <li>One renewal per loan (+14 days), allowed when not overdue and no one else is waiting.</li>
                <li>Overdue fine is Rs 5/day; new loans are blocked if unpaid fines exceed Rs 100.</li>
                <li>Out-of-stock books can be reserved and held for 2 days once returned.</li>
              </ul>
            </div>
          </div>
        </>
      )}

      {(user?.role === 'LIBRARIAN' || user?.role === 'ADMIN') && stats && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Active Loans</div>
                  <div className="fs-3 fw-bold">{stats.loanReport.activeLoans}</div>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Overdue Loans</div>
                  <div className="fs-3 fw-bold text-danger">{stats.loanReport.overdueLoans}</div>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Active Reservations</div>
                  <div className="fs-3 fw-bold">{stats.loanReport.activeReservations}</div>
                </div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card card-stat shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small">Unpaid Fines Total</div>
                  <div className="fs-3 fw-bold">Rs {Number(stats.fineReport.totalUnpaidAmount).toFixed(2)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {user?.role === 'LIBRARIAN' && (
              <Link to="/issue-return" className="btn btn-success">Issue / Return Books</Link>
            )}
            <Link to="/manage/books" className="btn btn-outline-primary">Manage Books</Link>
            <Link to="/manage/members" className="btn btn-outline-primary">Manage Users</Link>
            <Link to="/fines" className="btn btn-outline-primary">Manage Fines</Link>
            <Link to="/reports" className="btn btn-outline-secondary">Full Reports</Link>
          </div>
        </>
      )}
    </div>
  );
}
