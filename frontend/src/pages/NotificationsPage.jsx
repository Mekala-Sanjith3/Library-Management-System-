import { useCallback, useEffect, useState } from 'react';
import { notificationApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateBlocks';

export default function NotificationsPage() {
  const [notifPage, setNotifPage] = useState(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = await notificationApi.getMyNotifications({
        page: targetPage,
        size: 10,
        sort: 'createdAt,desc'
      });
      setNotifPage(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadNotifications(page);
  }, [page, loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationApi.markAsRead(id);
      loadNotifications(page);
    } catch (err) {
      setError(extractApiError(err, 'Could not mark notification as read.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div>
      <h1 className="h3 mb-3">Notifications</h1>
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {!notifPage || notifPage.content.length === 0 ? (
        <EmptyState title="No notifications" description="Loan, due-date, and reservation notices appear here." />
      ) : (
        <>
          <div className="list-group shadow-sm">
            {notifPage.content.map((n) => (
              <div
                key={n.id}
                className={`list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2 ${
                  n.read ? 'bg-white' : 'bg-light border-start border-4 border-primary'
                }`}
              >
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="badge bg-secondary">{n.type}</span>
                    <small className="text-muted">{new Date(n.createdAt).toLocaleString()}</small>
                  </div>
                  <div className={n.read ? 'text-muted' : 'fw-semibold'}>{n.message}</div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => handleMarkRead(n.id)}
                  >
                    Mark as read
                  </button>
                )}
              </div>
            ))}
          </div>
          <PaginationBar
            page={notifPage.page}
            totalPages={notifPage.totalPages}
            totalElements={notifPage.totalElements}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
