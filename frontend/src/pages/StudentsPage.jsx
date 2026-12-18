import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Upload, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { academicApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';

const SAMPLE_CSV = `fullName,rollNumber,email,departmentCode,branchCode,academicYear,year,semesterNumber,phoneNumber
Kiran Kumar,24CSE051,kiran.kumar@seatwise.edu,CSE,CSE-CORE,2026-2027,3,5,+91-9811122334
Maya Nair,24ECE051,maya.nair@seatwise.edu,ECE,ECE-VLSI,2026-2027,3,5,+91-9811122335`;

const EMPTY_FORM = {
  fullName: '',
  rollNumber: '',
  email: '',
  department: '',
  branch: '',
  academicYear: '',
  year: 3,
  semester: '',
  phoneNumber: '',
};

export default function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin';

  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [semesters, setSemesters] = useState([]);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [importing, setImporting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([
      academicApi.getDepartments(),
      academicApi.getBranches(),
      academicApi.getAcademicYears(),
      academicApi.getSemesters(),
    ])
      .then(([d, b, y, s]) => {
        setDepartments(d.data.data);
        setBranches(b.data.data);
        setAcademicYears(y.data.data);
        setSemesters(s.data.data);
      })
      .catch(() => {});
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await academicApi.getStudents({
        page,
        limit: 12,
        search: search || undefined,
        department: deptFilter || undefined,
        semester: semFilter || undefined,
      });
      setStudents(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error('Failed to fetch students');
    } finally {
      setLoading(false);
    }
  }, [page, search, deptFilter, semFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      department: departments[0]?._id || '',
      academicYear: academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '',
      semester: semesters[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditingId(s._id);
    setForm({
      fullName: s.fullName,
      rollNumber: s.rollNumber,
      email: s.email,
      department: s.department?._id || '',
      branch: s.branch?._id || '',
      academicYear: s.academicYear?._id || '',
      year: s.year,
      semester: s.semester?._id || '',
      phoneNumber: s.phoneNumber || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, branch: form.branch || null, year: Number(form.year) };
      if (editingId) {
        await academicApi.updateStudent(editingId, payload);
        toast.success('Student updated');
      } else {
        await academicApi.createStudent(payload);
        toast.success('Student added');
      }
      setModalOpen(false);
      loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await academicApi.deleteStudent(deleteTarget._id);
      toast.success('Student deleted');
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete student');
    } finally {
      setDeleting(false);
    }
  };

  const handleCsvImport = async (e) => {
    e.preventDefault();
    setImporting(true);
    try {
      const res = await academicApi.importStudentsCsv(csvText);
      const { importedCount, skippedCount, errors } = res.data.data;
      toast.success(`Imported ${importedCount} student(s). ${skippedCount} skipped.`);
      if (errors?.length > 0) {
        toast.error(errors[0]);
      }
      setCsvModalOpen(false);
      loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'CSV import failed');
    } finally {
      setImporting(false);
    }
  };

  const filteredBranches = branches.filter(
    (b) => !form.department || String(b.department?._id) === String(form.department)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Student Management</h1>
          <p className="page-subtitle">
            {pagination.total} registered student(s) across academic departments and semesters.
          </p>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCsvModalOpen(true)}>
              <Upload size={16} /> Import CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={16} /> Add Student
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-filters">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                className="input"
                placeholder="Search name, roll no, email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select
              className="select"
              style={{ width: 190 }}
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 165 }}
              value={semFilter}
              onChange={(e) => {
                setSemFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Semesters</option>
              {semesters.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : students.length === 0 ? (
          <div className="empty-state">No students match your filters.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Roll Number</th>
                  <th>Full Name</th>
                  <th>Department</th>
                  <th>Branch</th>
                  <th>Year / Sem</th>
                  <th>Email & Phone</th>
                  <th>Status</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id}>
                    <td style={{ fontWeight: 700, color: 'var(--navy-900)' }}>{s.rollNumber}</td>
                    <td style={{ fontWeight: 600 }}>{s.fullName}</td>
                    <td><span className="badge badge-navy">{s.department?.code}</span></td>
                    <td>{s.branch?.code || '—'}</td>
                    <td>Yr {s.year} • {s.semester?.name}</td>
                    <td>
                      <div>{s.email}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {s.phoneNumber || 'No phone'}
                      </div>
                    </td>
                    <td><StatusBadge status={s.isActive ? 'active' : 'inactive'} /></td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openEdit(s)} title="Edit">
                            <Edit2 size={15} />
                          </button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(s)} title="Delete">
                            <Trash2 size={15} color="#dc2626" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Student Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Student' : 'Add New Student'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="student-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Student' : 'Create Student'}
            </button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input
              className="input"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Roll Number *</label>
            <input
              className="input"
              required
              value={form.rollNumber}
              onChange={(e) => setForm({ ...form, rollNumber: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input
              type="email"
              className="input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              className="input"
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select
              className="select"
              required
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value, branch: '' })}
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.code} — {d.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Branch</label>
            <select
              className="select"
              value={form.branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
            >
              <option value="">Select Branch (Optional)</option>
              {filteredBranches.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Academic Year *</label>
            <select
              className="select"
              required
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
            >
              <option value="">Select Year</option>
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
              <option value="">Select Semester</option>
              {semesters.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Year of Study *</label>
            <input
              type="number"
              min={1}
              max={6}
              className="input"
              required
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Bulk Import Students via CSV"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCsvModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="csv-form" className="btn btn-primary" disabled={importing}>
              {importing ? 'Importing...' : 'Import Students'}
            </button>
          </>
        }
      >
        <form id="csv-form" onSubmit={handleCsvImport} className="form-group">
          <div className="alert alert-info" style={{ marginBottom: 8 }}>
            Upload a `.csv` file or paste CSV rows below. Duplicate roll numbers/emails are automatically validated and skipped.
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            className="input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => setCsvText(String(ev.target?.result || ''));
              reader.readAsText(file);
            }}
          />
          <label className="form-label" style={{ marginTop: 8 }}>CSV Payload</label>
          <textarea
            className="textarea"
            rows={8}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            required
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Student"
        message={`Are you sure you want to delete ${deleteTarget?.fullName} (${deleteTarget?.rollNumber})?`}
        confirmText="Delete Student"
      />
    </div>
  );
}
