import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  UserCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  BookOpen,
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
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { analyticsApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import toast from 'react-hot-toast';

const PIE_COLORS = ['#0f2447', '#3b5bdb', '#15803d', '#b45309', '#64748b'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsApi
      .getDashboard()
      .then((res) => setData(res.data.data))
      .catch(() => toast.error('Failed to load dashboard statistics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="empty-state">
        <div className="spinner" />
        <p>Loading institutional analytics...</p>
      </div>
    );
  }

  const s = data?.summary || {};
  const deptData = data?.charts?.departmentDistribution || [];
  const planStatusData = (data?.charts?.planStatusBreakdown || []).map((item) => ({
    name: item.status.toUpperCase(),
    value: item.count,
  }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Super Admin Dashboard</h1>
          <p className="page-subtitle">
            Institution-wide overview of students, officers, halls, and examination seating operations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/audit-logs" className="btn btn-secondary">
            View Audit Logs
          </Link>
          <Link to="/admin/seat-planner" className="btn btn-primary">
            Open Seat Planner <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Students</div>
            <div className="stat-value">{s.totalStudents ?? 0}</div>
          </div>
          <div className="stat-icon"><GraduationCap size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Officers</div>
            <div className="stat-value">{s.totalOfficers ?? 0}</div>
          </div>
          <div className="stat-icon"><UserCheck size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Departments</div>
            <div className="stat-value">{s.totalDepartments ?? 0}</div>
          </div>
          <div className="stat-icon"><BookOpen size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Examination Halls</div>
            <div className="stat-value">{s.totalHalls ?? 0}</div>
          </div>
          <div className="stat-icon"><Building2 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Examinations</div>
            <div className="stat-value">{s.totalExaminations ?? 0}</div>
          </div>
          <div className="stat-icon"><CalendarClock size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Published Seating Plans</div>
            <div className="stat-value">{s.publishedPlans ?? 0}</div>
          </div>
          <div className="stat-icon"><CheckCircle2 size={20} /></div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Department-Wise Student Distribution</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={deptData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="students" name="Students" fill="#0f2447" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Seating Plan Status Distribution</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            {planStatusData.length === 0 ? (
              <div className="empty-state">No seating plans created yet.</div>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={planStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label
                  >
                    {planStatusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Scheduled Examinations</h3>
          <Link to="/admin/examinations" className="btn btn-secondary btn-sm">
            Manage All
          </Link>
        </div>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Examination</th>
                <th>Subject</th>
                <th>Date</th>
                <th>Time</th>
                <th>Departments</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentExaminations || []).map((exam) => (
                <tr key={exam._id}>
                  <td style={{ fontWeight: 600 }}>{exam.examName}</td>
                  <td>
                    {exam.subject?.code} — {exam.subject?.name}
                  </td>
                  <td>
                    {new Date(exam.examDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </td>
                  <td>
                    {exam.startTime} – {exam.endTime}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {(exam.eligibleDepartments || []).map((d) => (
                        <span key={d._id} className="badge badge-gray">
                          {d.code}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={exam.status} />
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
