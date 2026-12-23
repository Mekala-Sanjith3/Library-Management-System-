import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { bookApi, reservationApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';

export default function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reserving, setReserving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    bookApi.getBook(id)
      .then((data) => { if (active) setBook(data); })
      .catch((err) => { if (active) setError(extractApiError(err, 'Book not found.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleReserve = async () => {
    setReserving(true);
    setError('');
    setNotice('');
    try {
      await reservationApi.createReservation(book.id);
      setNotice('Reservation placed successfully.');
    } catch (err) {
      setError(extractApiError(err, 'Could not place reservation.'));
    } finally {
      setReserving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading book details..." />;

  return (
    <div>
      <Link to="/books" className="btn btn-link ps-0 mb-3">&larr; Back to Catalogue</Link>
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      {book && (
        <div className="card shadow-sm border-0">
          <div className="card-body p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <span className="badge bg-light text-dark border me-2">{book.category?.name}</span>
                {!book.active && <span className="badge bg-secondary">Inactive</span>}
              </div>
              <span className={`badge fs-6 ${book.availableCopies > 0 ? 'bg-success' : 'bg-danger'}`}>
                {book.availableCopies} of {book.totalCopies} copies available
              </span>
            </div>

            <h1 className="h3 mb-2">{book.title}</h1>
            <p className="text-muted mb-3">
              <strong>Authors:</strong> {book.authors?.map((a) => a.name).join(', ')} <br />
              <strong>ISBN:</strong> {book.isbn} | <strong>Published:</strong> {book.publishedYear || 'N/A'}
            </p>
            <p className="mb-4">{book.description || 'No description available.'}</p>

            <div className="d-flex gap-2">
              {user?.role === 'MEMBER' && book.availableCopies === 0 && book.active && (
                <button type="button" className="btn btn-warning" disabled={reserving} onClick={handleReserve}>
                  {reserving ? 'Reserving...' : 'Reserve Book'}
                </button>
              )}
              {user?.role === 'LIBRARIAN' && book.availableCopies > 0 && book.active && (
                <Link to={`/issue-return?bookId=${book.id}`} className="btn btn-success">
                  Issue This Book
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
