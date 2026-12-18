import { useEffect, useState } from 'react';
import { Download, AlertTriangle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { analyticsApi, seatingApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsApi
      .getReports()
      .then((res) => setData(res.data.data))
      .catch(() => toast.error('Failed to load reports'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="empty-state"><div className="spinner" /></div>
    );
  }

  const plans = data?.examinationPlans || [];
  const halls = data?.hallCapacity || [];
  const depts = data?.departmentDistribution || [];
  const conflicts = data?.timetableConflicts || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Exports</h1>
          <p className="page-subtitle">
            Examination-wise seating reports, hall capacities, department distribution, and PDF/Excel/CSV exports.
          </p>
        </div>
      </div>

      {/* Examination-wise Seating Reports */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <h3 className="card-title">Examination Seating Reports & Unallocated Students</h3>
        </div>
        {plans.length === 0 ? (
          <div className="empty-state">No seating plans generated yet.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Examination</th>
                  <th>Status</th>
                  <th>Allocated</th>
                  <th>Unallocated</th>
                  <th>Halls Assigned</th>
                  <th>Exports</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => {
                  const exam = p.examination;
                  return (
                    <tr key={p._id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{exam?.examName}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {exam?.subject?.code} — {exam?.subject?.name} •{' '}
                          {exam?.examDate ? new Date(exam.examDate).toISOString().slice(0, 10) : ''}
                        </div>
                      </td>
                      <td><StatusBadge status={p.status} /></td>
                      <td><strong>{p.totalAllocated}</strong> / {p.totalEligibleStudents}</td>
                      <td>
                        {p.totalUnallocated > 0 ? (
                          <span className="badge badge-red">{p.totalUnallocated} Unallocated</span>
                        ) : (
                          <span className="badge badge-green">0</span>
                        )}
                      </td>
                      <td>{(p.halls || []).map((h) => h.hallNumber).join(', ') || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              seatingApi.downloadFile(
                                `/seating/exam/${exam._id}/export/pdf`,
                                `SeatingChart_${exam?.subject?.code || 'EXAM'}.pdf`
                              )
                            }
                          >
                            <Download size={13} /> PDF
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              seatingApi.downloadFile(
                                `/seating/exam/${exam._id}/export/excel`,
                                `SeatingReport_${exam?.subject?.code || 'EXAM'}.xlsx`
                              )
                            }
                          >
                            <Download size={13} /> Excel
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              seatingApi.downloadFile(
                                `/seating/exam/${exam._id}/export/csv`,
                                `SeatingReport_${exam?.subject?.code || 'EXAM'}.csv`
                              )
                            }
                          >
                            <Download size={13} /> CSV
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid-2" style={{ marginBottom: 22 }}>
        {/* Hall Capacity Report */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Hall Capacity Report</h3>
          </div>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr><th>Hall</th><th>Location</th><th>Dimensions</th><th>Capacity</th><th>Status</th></tr>
              </thead>
              <tbody>
                {halls.map((h) => (
                  <tr key={h._id}>
                    <td style={{ fontWeight: 700 }}>{h.hallNumber}</td>
                    <td>{h.building?.code} • {h.floor?.label}</td>
                    <td>{h.rows} × {h.columns}</td>
                    <td><strong>{h.totalCapacity}</strong></td>
                    <td><StatusBadge status={h.isAvailable ? 'available' : 'unavailable'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Department Distribution */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Department-Wise Student Distribution</h3>
          </div>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr><th>Code</th><th>Department Name</th><th>Active Students</th></tr>
              </thead>
              <tbody>
                {depts.map((d) => (
                  <tr key={d.code}>
                    <td><span className="badge badge-navy">{d.code}</span></td>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td><strong>{d.count}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Timetable Conflict Report */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Timetable Conflict Audit</h3>
          {conflicts.length === 0 ? (
            <span className="badge badge-green">0 Conflicts</span>
          ) : (
            <span className="badge badge-red">{conflicts.length} Conflict(s)</span>
          )}
        </div>
        {conflicts.length === 0 ? (
          <div className="alert alert-success">
            <CheckCircle2 size={18} /> All scheduled examinations are free of overlapping student cohort clashes.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {conflicts.map((c, idx) => (
              <div key={idx} className="alert alert-danger">
                <AlertTriangle size={18} />
                <div>
                  <strong>{c.examA.examName}</strong> ({c.examA.startTime}–{c.examA.endTime}) overlaps with{' '}
                  <strong>{c.examB.examName}</strong> ({c.examB.startTime}–{c.examB.endTime}) affecting{' '}
                  {c.affectedStudentsCount} student(s).
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
