export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="d-flex align-items-center justify-content-center py-5" role="status" aria-live="polite">
      <div className="spinner-border text-primary me-2" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorAlert({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="btn-close" aria-label="Dismiss error" onClick={onDismiss} />
      )}
    </div>
  );
}

export function SuccessAlert({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="alert alert-success d-flex justify-content-between align-items-center" role="status" aria-live="polite">
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="btn-close" aria-label="Dismiss notice" onClick={onDismiss} />
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="text-center py-5 px-3 bg-white border rounded-3">
      <h2 className="h5 text-secondary mb-2">{title}</h2>
      {description && <p className="text-muted mb-3">{description}</p>}
      {action}
    </div>
  );
}
