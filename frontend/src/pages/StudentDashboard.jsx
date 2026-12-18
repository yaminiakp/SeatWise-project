import { useEffect, useState } from 'react';
import {
  CalendarClock,
  BookOpen,
  Building2,
  Armchair,
  Download,
  MapPin,
  Info,
} from 'lucide-react';
import { studentApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import toast from 'react-hot-toast';

export default function StudentDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    studentApi
      .getDashboard()
      .then((res) => setData(res.data.data))
      .catch(() => toast.error('Failed to load your examination schedule'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="empty-state">
        <div className="spinner" />
        <p>Loading your timetable & seating allocations...</p>
      </div>
    );
  }

  const student = data?.student;
  const schedule = data?.schedule || [];
  const nextPublished = schedule.find((item) => item.isPublished) || schedule[0];

  const handleDownloadTicket = async (item) => {
    setDownloadingId(item.examination._id);
    try {
      const code = item.examination.subject?.code || 'EXAM';
      await studentApi.downloadHallTicket(
        item.examination._id,
        `HallTicket_${student.rollNumber}_${code}.pdf`
      );
      toast.success('Hall ticket PDF downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to download hall ticket');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {student?.fullName}</h1>
          <p className="page-subtitle">
            Roll Number: <strong>{student?.rollNumber}</strong> • {student?.department?.name} •{' '}
            {student?.semester?.name} ({student?.academicYear?.name})
          </p>
        </div>
        {nextPublished?.isPublished && (
          <button
            type="button"
            className="btn btn-accent"
            disabled={downloadingId === nextPublished.examination._id}
            onClick={() => handleDownloadTicket(nextPublished)}
          >
            <Download size={16} />
            Quick Hall Ticket PDF
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Upcoming Examinations</div>
            <div className="stat-value">{schedule.length}</div>
          </div>
          <div className="stat-icon"><CalendarClock size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Subjects</div>
            <div className="stat-value">
              {new Set(schedule.map((s) => s.examination.subject?._id)).size}
            </div>
          </div>
          <div className="stat-icon"><BookOpen size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Next Examination</div>
            <div className="stat-value" style={{ fontSize: '1.05rem', marginTop: 8 }}>
              {nextPublished
                ? `${nextPublished.examination.subject?.code} (${new Date(
                    nextPublished.examination.examDate
                  ).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    timeZone: 'UTC',
                  })})`
                : 'None'}
            </div>
          </div>
          <div className="stat-icon"><CalendarClock size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Allocated Hall</div>
            <div className="stat-value" style={{ fontSize: '1.2rem', marginTop: 8 }}>
              {nextPublished?.isPublished
                ? nextPublished.seatAllocation.hall?.hallNumber
                : 'Pending'}
            </div>
          </div>
          <div className="stat-icon"><Building2 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Allocated Seat</div>
            <div className="stat-value" style={{ fontSize: '1.25rem', marginTop: 8 }}>
              {nextPublished?.isPublished ? nextPublished.seatAllocation.seatNumber : 'Pending'}
            </div>
          </div>
          <div className="stat-icon"><Armchair size={20} /></div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h3 className="card-title">My Examination Timetable & Seat Allocations</h3>
        </div>
        {schedule.length === 0 ? (
          <div className="empty-state">No examinations scheduled for your semester yet.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Subject & Examination</th>
                  <th>Date & Time</th>
                  <th>Building & Floor</th>
                  <th>Hall</th>
                  <th>Seat</th>
                  <th>Status</th>
                  <th>Hall Ticket</th>
                </tr>
              </thead>
              <tbody>
                {schedule.map((item) => {
                  const exam = item.examination;
                  const alloc = item.seatAllocation;
                  return (
                    <tr key={exam._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {exam.subject?.code} — {exam.subject?.name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {exam.examName}
                        </div>
                      </td>
                      <td>
                        <div>
                          {new Date(exam.examDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'UTC',
                          })}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {exam.startTime} – {exam.endTime}
                        </div>
                      </td>
                      <td>
                        {item.isPublished ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <MapPin size={14} color="var(--indigo-600)" />
                            <span>
                              {alloc.hall?.building?.name} • {alloc.hall?.floor?.label}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Awaiting Publication</span>
                        )}
                      </td>
                      <td>
                        {item.isPublished ? (
                          <strong>
                            {alloc.hall?.hallNumber} ({alloc.hall?.hallName})
                          </strong>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {item.isPublished ? (
                          <span className="badge badge-navy">{alloc.seatNumber}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusBadge status={item.isPublished ? item.planStatus : 'pending'} />
                      </td>
                      <td>
                        {item.isPublished ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={downloadingId === exam._id}
                            onClick={() => handleDownloadTicket(item)}
                          >
                            <Download size={14} />
                            {downloadingId === exam._id ? 'Generating...' : 'PDF'}
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Not published
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Info size={18} color="var(--indigo-600)" /> Examination Instructions
          </h3>
        </div>
        <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <li>Report to your assigned examination hall at least 20 minutes prior to the start time.</li>
          <li>Carry your valid Institutional ID Card along with your printed SeatWise Hall Ticket PDF.</li>
          <li>Mobile phones, smartwatches, and programmable devices are strictly prohibited inside halls.</li>
          <li>Verify your allocated hall and seat number before every examination session.</li>
        </ul>
      </div>
    </div>
  );
}
