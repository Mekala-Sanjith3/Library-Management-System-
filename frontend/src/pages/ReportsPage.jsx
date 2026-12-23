import { useEffect, useState } from 'react';
import { reportApi } from '../api/endpoints';
import { extractApiError } from '../api/http';
import { ErrorAlert, LoadingSpinner } from '../components/StateBlocks';

export default function ReportsPage() {
  const [loanReport, setLoanReport] = useState(null);
  const [fineReport, setFineReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([reportApi.getLoanReport(), reportApi.getFineReport()])
      .then(([loans, fines]) => {
        setLoanReport(loans);
        setFineReport(fines);
      })
      .catch((err) => setError(extractApiError(err, 'Failed to load reports.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading reports..." />;

  return (
    <div>
      <h1 className="h3 mb-4">Library Reports</h1>
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loanReport && fineReport && (
        <div className="row g-4">
          <div className="col-md-6">
            <div className="card shadow-sm border-0 h-100">
              <div className="card-body">
                <h2 className="h5 mb-3">Loan Statistics</h2>
                <ul className="list-group list-group-flush">
                  <li className="list-group-item d-flex justify-content-between"><span>Total Loans</span><strong>{loanReport.totalLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Active Loans</span><strong>{loanReport.activeLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Overdue Loans</span><strong className="text-danger">{loanReport.overdueLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Pending Loans</span><strong>{loanReport.pendingLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Returned Loans</span><strong>{loanReport.returnedLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Failed Loans</span><strong>{loanReport.failedLoans}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Active Reservations</span><strong>{loanReport.activeReservations}</strong></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="col-md-6">
            <div className="card shadow-sm border-0 h-100">
              <div className="card-body">
                <h2 className="h5 mb-3">Fine Summary</h2>
                <ul className="list-group list-group-flush">
                  <li className="list-group-item d-flex justify-content-between"><span>Total Fine Records</span><strong>{fineReport.totalFinesCount}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Unpaid Fines Count</span><strong className="text-danger">{fineReport.unpaidFinesCount}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Paid Fines Count</span><strong className="text-success">{fineReport.paidFinesCount}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Total Unpaid Amount</span><strong className="text-danger">Rs {Number(fineReport.totalUnpaidAmount).toFixed(2)}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Total Collected Amount</span><strong className="text-success">Rs {Number(fineReport.totalCollectedAmount).toFixed(2)}</strong></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
