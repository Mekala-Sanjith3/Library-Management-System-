import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookApi, reservationApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { useAuth } from '../context/AuthContext';
import PaginationBar from '../components/PaginationBar';
import { EmptyState, ErrorAlert, LoadingSpinner, SuccessAlert } from '../components/StateBlocks';

export default function CataloguePage() {
  const { user } = useAuth();
  const [booksPage, setBooksPage] = useState(null);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reservingId, setReservingId] = useState(null);

  const loadBooks = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const data = await bookApi.searchBooks({
        q: query.trim() || undefined,
        categoryId: categoryId || undefined,
        availableOnly,
        page: targetPage,
        size: 9,
        sort: 'title,asc'
      });
      setBooksPage(data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load book catalogue.'));
    } finally {
      setLoading(false);
    }
  }, [query, categoryId, availableOnly, page]);

  useEffect(() => {
    bookApi.listCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    loadBooks(page);
  }, [page, loadBooks]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (page === 0) {
      loadBooks(0);
    } else {
      setPage(0);
    }
  };

  const handleReserve = async (bookId) => {
    setReservingId(bookId);
    setError('');
    setNotice('');
    try {
      await reservationApi.createReservation(bookId);
      setNotice('Book reserved! You will be notified when a copy becomes available.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to reserve this book.'));
    } finally {
      setReservingId(null);
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Book Catalogue</h1>
      </div>

      <search>
        <form onSubmit={handleSearchSubmit} className="card shadow-sm border-0 p-3 mb-4">
          <div className="row g-2 align-items-end">
            <div className="col-md-5">
              <label htmlFor="cat-search" className="form-label small mb-1">Search title, ISBN, or author</label>
              <input
                id="cat-search"
                type="search"
                className="form-control"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Clean Code, Martin, 978-..."
              />
            </div>
            <div className="col-md-3">
              <label htmlFor="cat-filter" className="form-label small mb-1">Category</label>
              <select
                id="cat-filter"
                className="form-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <div className="form-check mb-2">
                <input
                  id="cat-avail"
                  type="checkbox"
                  className="form-check-input"
                  checked={availableOnly}
                  onChange={(e) => {
                    setAvailableOnly(e.target.checked);
                    setPage(0);
                  }}
                />
                <label htmlFor="cat-avail" className="form-check-label small">Available only</label>
              </div>
            </div>
            <div className="col-md-2">
              <button type="submit" className="btn btn-primary w-100">Search</button>
            </div>
          </div>
        </form>
      </search>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <SuccessAlert message={notice} onDismiss={() => setNotice('')} />

      {loading ? (
        <LoadingSpinner label="Searching catalogue..." />
      ) : !booksPage || booksPage.content.length === 0 ? (
        <EmptyState
          title="No matching books found"
          description="Try clearing your search or category filter."
        />
      ) : (
        <>
          <div className="row g-3">
            {booksPage.content.map((book) => (
              <div key={book.id} className="col-md-6 col-lg-4">
                <div className="card h-100 shadow-sm border-0">
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <span className="badge bg-light text-dark border">{book.category?.name}</span>
                      <span className={`badge ${book.availableCopies > 0 ? 'bg-success' : 'bg-danger'}`}>
                        {book.availableCopies} / {book.totalCopies} available
                      </span>
                    </div>
                    <h2 className="h5 card-title mb-1">{book.title}</h2>
                    <p className="text-muted small mb-2">
                      By {book.authors?.map((a) => a.name).join(', ')}
                    </p>
                    <p className="small text-secondary flex-grow-1">{book.description || 'No description provided.'}</p>
                    <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                      <Link to={`/books/${book.id}`} className="btn btn-outline-primary btn-sm">
                        Details
                      </Link>
                      {user?.role === 'MEMBER' && book.availableCopies === 0 && (
                        <button
                          type="button"
                          className="btn btn-warning btn-sm"
                          disabled={reservingId === book.id}
                          onClick={() => handleReserve(book.id)}
                        >
                          {reservingId === book.id ? 'Reserving...' : 'Reserve'}
                        </button>
                      )}
                      {user?.role === 'LIBRARIAN' && book.availableCopies > 0 && (
                        <Link to={`/issue-return?bookId=${book.id}`} className="btn btn-success btn-sm">
                          Issue Copy
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <PaginationBar
            page={booksPage.page}
            totalPages={booksPage.totalPages}
            totalElements={booksPage.totalElements}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
