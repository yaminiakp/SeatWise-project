import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { academicApi } from '../services/api';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

const TABS = [
  { key: 'departments', label: 'Departments' },
  { key: 'branches', label: 'Branches' },
  { key: 'subjects', label: 'Subjects' },
  { key: 'years', label: 'Academic Years' },
  { key: 'semesters', label: 'Semesters' },
];

export default function AcademicsPage() {
  const [tab, setTab] = useState('departments');
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [d, b, sub, y, sem] = await Promise.all([
        academicApi.getDepartments(),
        academicApi.getBranches(),
        academicApi.getSubjects(),
        academicApi.getAcademicYears(),
        academicApi.getSemesters(),
      ]);
      setDepartments(d.data.data);
      setBranches(b.data.data);
      setSubjects(sub.data.data);
      setYears(y.data.data);
      setSemesters(sem.data.data);
    } catch {
      toast.error('Failed to load academic setup');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openModal = (item = null) => {
    setEditing(item);
    if (tab === 'departments') {
      setForm(item ? { name: item.name, code: item.code, description: item.description } : { name: '', code: '', description: '' });
    } else if (tab === 'branches') {
      setForm(item ? { name: item.name, code: item.code, department: item.department?._id } : { name: '', code: '', department: departments[0]?._id || '' });
    } else if (tab === 'subjects') {
      setForm(item ? {
        name: item.name, code: item.code, department: item.department?._id,
        branch: item.branch?._id || '', semester: item.semester?._id, credits: item.credits,
      } : {
        name: '', code: '', department: departments[0]?._id || '',
        branch: '', semester: semesters[0]?._id || '', credits: 4,
      });
    } else if (tab === 'years') {
      setForm(item ? { name: item.name, startYear: item.startYear, endYear: item.endYear, isCurrent: item.isCurrent } : { name: '2027-2028', startYear: 2027, endYear: 2028, isCurrent: false });
    } else if (tab === 'semesters') {
      setForm(item ? { name: item.name, number: item.number, academicYear: item.academicYear?._id || '', type: item.type } : { name: 'Semester 2', number: 2, academicYear: years[0]?._id || '', type: 'even' });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (tab === 'departments') {
        editing ? await academicApi.updateDepartment(editing._id, form) : await academicApi.createDepartment(form);
      } else if (tab === 'branches') {
        editing ? await academicApi.updateBranch(editing._id, form) : await academicApi.createBranch(form);
      } else if (tab === 'subjects') {
        const payload = { ...form, branch: form.branch || null, credits: Number(form.credits) };
        editing ? await academicApi.updateSubject(editing._id, payload) : await academicApi.createSubject(payload);
      } else if (tab === 'years') {
        const payload = { ...form, startYear: Number(form.startYear), endYear: Number(form.endYear) };
        editing ? await academicApi.updateAcademicYear(editing._id, payload) : await academicApi.createAcademicYear(payload);
      } else if (tab === 'semesters') {
        const payload = { ...form, number: Number(form.number), academicYear: form.academicYear || null };
        editing ? await academicApi.updateSemester(editing._id, payload) : await academicApi.createSemester(payload);
      }
      toast.success('Saved successfully');
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    }
  };

  const handleDelete = async () => {
    try {
      if (tab === 'departments') await academicApi.deleteDepartment(deleteTarget._id);
      if (tab === 'branches') await academicApi.deleteBranch(deleteTarget._id);
      if (tab === 'subjects') await academicApi.deleteSubject(deleteTarget._id);
      if (tab === 'years') await academicApi.deleteAcademicYear(deleteTarget._id);
      if (tab === 'semesters') await academicApi.deleteSemester(deleteTarget._id);
      toast.success('Deleted');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Academic Configuration</h1>
          <p className="page-subtitle">Manage departments, branches, subjects, academic years, and semesters.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
          <Plus size={16} /> Add {TABS.find((t) => t.key === tab)?.label.slice(0, -1)}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`btn btn-sm ${tab === t.key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card">
        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : (
          <div className="table-wrapper">
            {tab === 'departments' && (
              <table className="table">
                <thead>
                  <tr><th>Code</th><th>Department Name</th><th>Description</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d._id}>
                      <td><span className="badge badge-navy">{d.code}</span></td>
                      <td style={{ fontWeight: 600 }}>{d.name}</td>
                      <td>{d.description || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(d)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(d)}><Trash2 size={15} color="#dc2626" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'branches' && (
              <table className="table">
                <thead>
                  <tr><th>Code</th><th>Branch Name</th><th>Department</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {branches.map((b) => (
                    <tr key={b._id}>
                      <td><span className="badge badge-navy">{b.code}</span></td>
                      <td style={{ fontWeight: 600 }}>{b.name}</td>
                      <td>{b.department?.code} — {b.department?.name}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(b)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(b)}><Trash2 size={15} color="#dc2626" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'subjects' && (
              <table className="table">
                <thead>
                  <tr><th>Code</th><th>Subject Name</th><th>Department</th><th>Semester</th><th>Credits</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s._id}>
                      <td><span className="badge badge-navy">{s.code}</span></td>
                      <td style={{ fontWeight: 600 }}>{s.name}</td>
                      <td>{s.department?.code}</td>
                      <td>{s.semester?.name}</td>
                      <td>{s.credits}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(s)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(s)}><Trash2 size={15} color="#dc2626" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'years' && (
              <table className="table">
                <thead>
                  <tr><th>Academic Year</th><th>Start</th><th>End</th><th>Current</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {years.map((y) => (
                    <tr key={y._id}>
                      <td style={{ fontWeight: 700 }}>{y.name}</td>
                      <td>{y.startYear}</td>
                      <td>{y.endYear}</td>
                      <td>{y.isCurrent ? <span className="badge badge-green">Current</span> : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(y)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(y)}><Trash2 size={15} color="#dc2626" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'semesters' && (
              <table className="table">
                <thead>
                  <tr><th>Number</th><th>Semester Name</th><th>Type</th><th>Academic Year</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {semesters.map((s) => (
                    <tr key={s._id}>
                      <td style={{ fontWeight: 700 }}>{s.number}</td>
                      <td style={{ fontWeight: 600 }}>{s.name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{s.type}</td>
                      <td>{s.academicYear?.name || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(s)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(s)}><Trash2 size={15} color="#dc2626" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`${editing ? 'Edit' : 'Add'} ${TABS.find((t) => t.key === tab)?.label.slice(0, -1)}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="acad-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="acad-form" onSubmit={handleSave} className="form-grid">
          {tab === 'departments' && (
            <>
              <div className="form-group">
                <label className="form-label">Department Name *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Code *</label>
                <input className="input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-group full">
                <label className="form-label">Description</label>
                <input className="input" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
            </>
          )}

          {tab === 'branches' && (
            <>
              <div className="form-group">
                <label className="form-label">Branch Name *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Code *</label>
                <input className="input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-group full">
                <label className="form-label">Department *</label>
                <select className="select" required value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  {departments.map((d) => <option key={d._id} value={d._id}>{d.code} — {d.name}</option>)}
                </select>
              </div>
            </>
          )}

          {tab === 'subjects' && (
            <>
              <div className="form-group">
                <label className="form-label">Subject Name *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Subject Code *</label>
                <input className="input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-group">
                <label className="form-label">Department *</label>
                <select className="select" required value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  {departments.map((d) => <option key={d._id} value={d._id}>{d.code} — {d.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Semester *</label>
                <select className="select" required value={form.semester || ''} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                  {semesters.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Credits</label>
                <input type="number" min={1} max={10} className="input" value={form.credits || 4} onChange={(e) => setForm({ ...form, credits: e.target.value })} />
              </div>
            </>
          )}

          {tab === 'years' && (
            <>
              <div className="form-group full">
                <label className="form-label">Label (e.g., 2026-2027) *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Start Year *</label>
                <input type="number" className="input" required value={form.startYear || 2026} onChange={(e) => setForm({ ...form, startYear: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">End Year *</label>
                <input type="number" className="input" required value={form.endYear || 2027} onChange={(e) => setForm({ ...form, endYear: e.target.value })} />
              </div>
              <div className="form-group full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(form.isCurrent)} onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })} />
                  Set as Current Academic Year
                </label>
              </div>
            </>
          )}

          {tab === 'semesters' && (
            <>
              <div className="form-group">
                <label className="form-label">Semester Name *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Semester Number *</label>
                <input type="number" min={1} max={12} className="input" required value={form.number || 1} onChange={(e) => setForm({ ...form, number: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Type</label>
                <select className="select" value={form.type || 'odd'} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="odd">Odd</option>
                  <option value="even">Even</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Academic Year</label>
                <select className="select" value={form.academicYear || ''} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
                  <option value="">None</option>
                  {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
                </select>
              </div>
            </>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        variant="danger"
        title="Confirm Deletion"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmText="Delete"
      />
    </div>
  );
}
