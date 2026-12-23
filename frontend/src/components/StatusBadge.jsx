const BADGE_CLASSES = {
  ACTIVE: 'bg-success',
  PENDING: 'bg-warning text-dark',
  RETURNED: 'bg-secondary',
  FAILED: 'bg-danger',
  WAITING: 'bg-info text-dark',
  READY: 'bg-success',
  FULFILLED: 'bg-primary',
  CANCELLED: 'bg-secondary',
  EXPIRED: 'bg-dark',
  UNPAID: 'bg-danger',
  PAID: 'bg-success',
  MEMBER: 'bg-info text-dark',
  LIBRARIAN: 'bg-primary',
  ADMIN: 'bg-dark'
};

export default function StatusBadge({ status }) {
  const cls = BADGE_CLASSES[status] || 'bg-secondary';
  return <span className={`badge ${cls}`}>{status}</span>;
}
