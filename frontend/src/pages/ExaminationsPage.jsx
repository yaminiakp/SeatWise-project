import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, AlertTriangle, CheckCircle2, Edit2, Trash2, Grid3X3 } from 'lucide-react';
import toast from 'react-hot-toast';
import { academicApi, examApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';

export default function ExaminationsPage() {
  const { user } = useAuth();
  const plannerBase = user?.role === 'super_admin' ? '/admin/seat-planner' : '/officer/seat-planner';

  const [exams, setExams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    examName: '',
    academicYear: '',
    semester: '',
    subject: '',
    examDate: '2026-12-28',
    startTime: '09:30',
    endTime: '12:30',
    eligibleDepartments: [],
    instructions: '',
  });
  const [clashInfo, setClashInfo] = useState(null);
  const [checkingClash, setCheckingClash] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    Promise.all([
      academicApi.getDepartments(),
      academicApi.getSubjects(),
      academicApi.getAcademicYears(),
      academicApi.getSemesters(),
    ])
      .then(([d, sub, y, sem]) => {
        setDepartments(d.data.data);
        setSubjects(sub.data.data);
        setAcademicYears(y.data.data);
        setSemesters(sem.data.data);
      })
      .catch(() => {});
  }, []);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await examApi.getAll({
        search: search || undefined,
        department: deptFilter || undefined,
        subject: subjectFilter || undefined,
        date: dateFilter || undefined,
      });
      setExams(res.data.data);
    } catch {
      toast.error('Failed to load examinations');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, subjectFilter, dateFilter]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const openModal = (exam = null) => {
    setClashInfo(null);
    setEditing(exam);
    if (exam) {
      setForm({
        examName: exam.examName,
        academicYear: exam.academicYear?._id || '',
        semester: exam.semester?._id || '',
        subject: exam.subject?._id || '',
        examDate: new Date(exam.examDate).toISOString().slice(0, 10),
        startTime: exam.startTime,
        endTime: exam.endTime,
        eligibleDepartments: (exam.eligibleDepartments || []).map((d) => d._id),
        instructions: exam.instructions || '',
      });
    } else {
      const currentYear = academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '';
      const defaultSem = semesters.find((s) => s.number === 5)?._id || semesters[0]?._id || '';
      setForm({
        examName: '',
        academicYear: currentYear,
        semester: defaultSem,
        subject: subjects[0]?._id || '',
        examDate: '2026-12-28',
        startTime: '09:30',
        endTime: '12:30',
        eligibleDepartments: departments.map((d) => d._id),
        instructions: '',
      });
    }
    setModalOpen(true);
  };

  const toggleDept = (deptId) => {
    setClashInfo(null);
    setForm((prev) => ({
      ...prev,
      eligibleDepartments: prev.eligibleDepartments.includes(deptId)
        ? prev.eligibleDepartments.filter((id) => id !== deptId)
        : [...prev.eligibleDepartments, deptId],
    }));
  };

  const handleCheckClashes = async () => {
    setCheckingClash(true);
    setClashInfo(null);
    try {
      const res = await examApi.checkClashes({
        ...form,
        excludeExamId: editing?._id,
      });
      setClashInfo(res.data.data);
      if (res.data.data.hasClash) {
        toast.error('Timetable clash detected!');
      } else {
        toast.success('No timetable clashes found');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Fill all required schedule fields first');
    } finally {
      setCheckingClash(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setClashInfo(null);
    try {
      if (editing) {
        await examApi.update(editing._id, form);
        toast.success('Examination updated');
      } else {
        await examApi.create(form);
        toast.success('Examination scheduled successfully');
      }
      setModalOpen(false);
      loadExams();
    } catch (err) {
      const clashes = err.response?.data?.clashes;
      if (clashes) {
        setClashInfo({ hasClash: true, conflicts: clashes });
      }
      toast.error(err.response?.data?.message || 'Failed to schedule examination');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await examApi.remove(deleteTarget._id);
      toast.success('Examination deleted');
      setDeleteTarget(null);
      loadExams();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete examination');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Examination Management</h1>
          <p className="page-subtitle">
            Schedule examinations with real-time time-interval and student-cohort clash detection.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} /> Schedule Examination
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-filters">
            <div className="search-box">
              <Search size={16} />
              <input
                className="input"
                placeholder="Search exam name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <input
              type="date"
              className="input"
              style={{ width: 165 }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />

            <select
              className="select"
              style={{ width: 185 }}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>{s.code} — {s.name}</option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 165 }}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.code}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : exams.length === 0 ? (
          <div className="empty-state">No examinations match your filters.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Examination & Subject</th>
                  <th>Date & Time</th>
                  <th>Departments</th>
                  <th>Eligible</th>
                  <th>Seating Plan</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((ex) => (
                  <tr key={ex._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>{ex.examName}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {ex.subject?.code} — {ex.subject?.name} • {ex.semester?.name}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {new Date(ex.examDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          timeZone: 'UTC',
                        })}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {ex.startTime} – {ex.endTime}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(ex.eligibleDepartments || []).map((d) => (
                          <span key={d._id} className="badge badge-gray">{d.code}</span>
                        ))}
                      </div>
                    </td>
                    <td><strong>{ex.eligibleCount ?? 0}</strong> students</td>
                    <td>
                      {ex.seatingPlan ? (
                        <div>
                          <StatusBadge status={ex.seatingPlan.status} />
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                            {ex.seatingPlan.totalAllocated}/{ex.seatingPlan.totalEligibleStudents} seated
                          </div>
                        </div>
                      ) : (
                        <StatusBadge status="draft" />
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Link
                          to={`${plannerBase}?examId=${ex._id}`}
                          className="btn btn-accent btn-sm"
                        >
                          <Grid3X3 size={14} /> Planner
                        </Link>
                        <button type="button" className="btn-icon" onClick={() => openModal(ex)} title="Edit">
                          <Edit2 size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(ex)} title="Delete">
                          <Trash2 size={15} color="#dc2626" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Examination Schedule' : 'Schedule New Examination'}
        maxWidth={680}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCheckClashes}
              disabled={checkingClash}
            >
              {checkingClash ? 'Checking...' : 'Check Timetable Clashes'}
            </button>
            <button type="submit" form="exam-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Examination' : 'Save Examination'}
            </button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group full">
            <label className="form-label">Examination Name *</label>
            <input
              className="input"
              required
              placeholder="e.g., End-Semester Examination — Operating Systems"
              value={form.examName}
              onChange={(e) => setForm({ ...form, examName: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Academic Year *</label>
            <select
              className="select"
              required
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
            >
              {academicYears.map((y) => (
                <option key={y._id} value={y._id}>{y.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Semester *</label>
            <select
              className="select"
              required
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
            >
              {semesters.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group full">
            <label className="form-label">Subject *</label>
            <select
              className="select"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            >
              {subjects.map((sub) => (
                <option key={sub._id} value={sub._id}>{sub.code} — {sub.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Examination Date *</label>
            <input
              type="date"
              className="input"
              required
              value={form.examDate}
              onChange={(e) => {
                setClashInfo(null);
                setForm({ ...form, examDate: e.target.value });
              }}
            />
          </div>

          <div className="form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label className="form-label">Start Time *</label>
              <input
                type="time"
                className="input"
                required
                value={form.startTime}
                onChange={(e) => {
                  setClashInfo(null);
                  setForm({ ...form, startTime: e.target.value });
                }}
              />
            </div>
            <div>
              <label className="form-label">End Time *</label>
              <input
                type="time"
                className="input"
                required
                value={form.endTime}
                onChange={(e) => {
                  setClashInfo(null);
                  setForm({ ...form, endTime: e.target.value });
                }}
              />
            </div>
          </div>

          <div className="form-group full">
            <label className="form-label">Eligible Departments *</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
              {departments.map((d) => {
                const checked = form.eligibleDepartments.includes(d._id);
                return (
                  <label
                    key={d._id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: `1px solid ${checked ? 'var(--indigo-600)' : 'var(--border-strong)'}`,
                      background: checked ? 'var(--indigo-50)' : '#fff',
                      cursor: 'pointer',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDept(d._id)}
                    />
                    {d.code}
                  </label>
                );
              })}
            </div>
          </div>

          {clashInfo && (
            <div className="form-group full">
              {clashInfo.hasClash ? (
                <div className="alert alert-danger" style={{ flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <AlertTriangle size={18} />
                    Timetable Clash Detected — Scheduling Blocked
                  </div>
                  {clashInfo.conflicts.map((c, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#ffffff',
                        border: '1px solid var(--red-border)',
                        borderRadius: 8,
                        padding: 10,
                        fontSize: '0.84rem',
                      }}
                    >
                      <div>
                        <strong>Conflicting Exam:</strong> {c.examName} ({c.subject?.code})
                      </div>
                      <div>
                        <strong>Date & Time:</strong>{' '}
                        {new Date(c.examDate).toISOString().slice(0, 10)} • {c.startTime}–{c.endTime}
                      </div>
                      <div>
                        <strong>Affected Students ({c.totalAffectedStudents}):</strong>{' '}
                        {(c.affectedStudents || [])
                          .slice(0, 6)
                          .map((st) => st.rollNumber)
                          .join(', ')}
                        {c.totalAffectedStudents > 6 ? ` +${c.totalAffectedStudents - 6} more` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="alert alert-success">
                  <CheckCircle2 size={18} />
                  No timetable conflicts found for the selected time window and student cohorts.
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        variant="danger"
        title="Delete Examination"
        message={`Delete "${deleteTarget?.examName}"?`}
        confirmText="Delete"
      />
    </div>
  );
}
