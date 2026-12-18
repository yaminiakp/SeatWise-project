import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { academicApi } from '../services/api';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';

const EMPTY_OFFICER = {
  fullName: '',
  employeeId: '',
  email: '',
  department: '',
  designation: 'Examination Officer',
  phoneNumber: '',
  password: '',
};

export default function OfficersPage() {
  const [officers, setOfficers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_OFFICER);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [offRes, deptRes] = await Promise.all([
        academicApi.getOfficers({ search: search || undefined }),
        academicApi.getDepartments(),
      ]);
      setOfficers(offRes.data.data);
      setDepartments(deptRes.data.data);
    } catch {
      toast.error('Failed to load officers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, department: form.department || null };
      if (!payload.password) delete payload.password;
      if (editingId) {
        await academicApi.updateOfficer(editingId, payload);
        toast.success('Officer updated');
      } else {
        await academicApi.createOfficer(payload);
        toast.success('Officer created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save officer');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await academicApi.deleteOfficer(deleteTarget._id);
      toast.success('Officer removed');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Examination Officers</h1>
          <p className="page-subtitle">Manage examination controllers and officer credentials.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingId(null);
            setForm(EMPTY_OFFICER);
            setModalOpen(true);
          }}
        >
          <Plus size={16} /> Add Officer
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search officer name, ID, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : officers.length === 0 ? (
          <div className="empty-state">No officers found.</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Full Name</th>
                  <th>Designation</th>
                  <th>Department</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {officers.map((o) => (
                  <tr key={o._id}>
                    <td style={{ fontWeight: 700, color: 'var(--navy-900)' }}>{o.employeeId}</td>
                    <td style={{ fontWeight: 600 }}>{o.fullName}</td>
                    <td>{o.designation}</td>
                    <td>{o.department ? `${o.department.code} — ${o.department.name}` : 'All Departments'}</td>
                    <td>
                      <div>{o.email}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{o.phoneNumber || '—'}</div>
                    </td>
                    <td><StatusBadge status={o.isActive ? 'active' : 'inactive'} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => {
                            setEditingId(o._id);
                            setForm({
                              fullName: o.fullName,
                              employeeId: o.employeeId,
                              email: o.email,
                              department: o.department?._id || '',
                              designation: o.designation || '',
                              phoneNumber: o.phoneNumber || '',
                              password: '',
                            });
                            setModalOpen(true);
                          }}
                        >
                          <Edit2 size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(o)}>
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
        title={editingId ? 'Edit Officer' : 'Add Examination Officer'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="officer-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Officer'}
            </button>
          </>
        }
      >
        <form id="officer-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Employee ID *</label>
            <input className="input" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value.toUpperCase() })} />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Designation</label>
            <input className="input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <select className="select" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">Institution-Wide</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.code} — {d.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="input" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
          </div>
          <div className="form-group full">
            <label className="form-label">{editingId ? 'Reset Password (optional)' : 'Initial Password (default: Officer@123)'}</label>
            <input type="password" className="input" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        variant="danger"
        title="Delete Officer"
        message={`Remove ${deleteTarget?.fullName} (${deleteTarget?.employeeId})?`}
        confirmText="Delete"
      />
    </div>
  );
}
