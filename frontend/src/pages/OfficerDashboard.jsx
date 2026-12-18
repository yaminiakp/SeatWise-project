import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Users,
  Building2,
  Grid3X3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { analyticsApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import toast from 'react-hot-toast';

export default function OfficerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsApi
      .getDashboard()
      .then((res) => setData(res.data.data))
      .catch(() => toast.error('Failed to load officer dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="empty-state">
        <div className="spinner" />
        <p>Loading examination operations...</p>
      </div>
    );
  }

  const s = data?.summary || {};
  const hallData = data?.charts?.hallUtilization || [];
  const deptData = data?.charts?.departmentDistribution || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Exam Officer Dashboard</h1>
          <p className="page-subtitle">
            Monitor upcoming examinations, seat allocations, hall capacities, and timetable conflicts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/officer/examinations" className="btn btn-secondary">
            Schedule Exam
          </Link>
          <Link to="/officer/seat-planner" className="btn btn-accent">
            Visual Seat Planner <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {s.timetableConflicts > 0 && (
        <div className="alert alert-danger" style={{ marginBottom: 20 }}>
          <AlertTriangle size={18} />
          <div>
            <strong>{s.timetableConflicts} Timetable Conflict(s) Detected!</strong> Review overlapping
            schedules in Reports & Exports before publishing seating plans.
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Upcoming Examinations</div>
            <div className="stat-value">{s.upcomingExaminations ?? 0}</div>
          </div>
          <div className="stat-icon"><CalendarClock size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Students</div>
            <div className="stat-value">{s.totalStudents ?? 0}</div>
          </div>
          <div className="stat-icon"><Users size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Available Halls</div>
            <div className="stat-value">{s.availableHalls ?? 0}</div>
          </div>
          <div className="stat-icon"><Building2 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Allocated Seats</div>
            <div className="stat-value">{s.totalAllocatedSeats ?? 0}</div>
          </div>
          <div className="stat-icon"><Grid3X3 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Pending Seating Plans</div>
            <div className="stat-value">{s.pendingPlans ?? 0}</div>
          </div>
          <div className="stat-icon"><Clock size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Published Plans</div>
            <div className="stat-value">{s.publishedPlans ?? 0}</div>
          </div>
          <div className="stat-icon"><CheckCircle2 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Timetable Conflicts</div>
            <div className="stat-value">{s.timetableConflicts ?? 0}</div>
          </div>
          <div className="stat-icon"><AlertTriangle size={20} /></div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Hall Capacity & Cumulative Allocations</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={hallData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hallNumber" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="totalCapacity" name="Hall Capacity" fill="#0f2447" radius={[5, 5, 0, 0]} />
                <Bar dataKey="totalAssignments" name="Total Seatings" fill="#3b5bdb" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Students by Department</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={deptData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="students" name="Active Students" fill="#3b5bdb" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Upcoming Examination Queue</h3>
          <Link to="/officer/examinations" className="btn btn-secondary btn-sm">
            Manage Schedules
          </Link>
        </div>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Examination</th>
                <th>Subject</th>
                <th>Date & Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentExaminations || []).map((exam) => (
                <tr key={exam._id}>
                  <td style={{ fontWeight: 600 }}>{exam.examName}</td>
                  <td>{exam.subject?.code} — {exam.subject?.name}</td>
                  <td>
                    {new Date(exam.examDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}{' '}
                    ({exam.startTime}–{exam.endTime})
                  </td>
                  <td><StatusBadge status={exam.status} /></td>
                  <td>
                    <Link
                      to={`/officer/seat-planner?examId=${exam._id}`}
                      className="btn btn-primary btn-sm"
                    >
                      Seat Planner
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
