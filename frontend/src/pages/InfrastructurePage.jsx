import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Eye, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { infrastructureApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';

export default function InfrastructurePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin';

  const [tab, setTab] = useState('halls');
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [previewHall, setPreviewHall] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [b, f, h] = await Promise.all([
        infrastructureApi.getBuildings(),
        infrastructureApi.getFloors(),
        infrastructureApi.getHalls(),
      ]);
      setBuildings(b.data.data);
      setFloors(f.data.data);
      setHalls(h.data.data);
    } catch {
      toast.error('Failed to load infrastructure');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openModal = (item = null) => {
    setEditing(item);
    if (tab === 'buildings') {
      setForm(item ? { name: item.name, code: item.code, location: item.location, description: item.description } : { name: '', code: '', location: '', description: '' });
    } else if (tab === 'floors') {
      setForm(item ? { floorNumber: item.floorNumber, label: item.label, building: item.building?._id } : { floorNumber: 1, label: 'First Floor', building: buildings[0]?._id || '' });
    } else {
      const defaultBuilding = item?.building?._id || buildings[0]?._id || '';
      const matchingFloor = floors.find((fl) => String(fl.building?._id) === String(defaultBuilding));
      setForm(
        item
          ? {
              hallName: item.hallName,
              hallNumber: item.hallNumber,
              building: item.building?._id,
              floor: item.floor?._id,
              rows: item.rows,
              columns: item.columns,
              isAvailable: item.isAvailable,
            }
          : {
              hallName: '',
              hallNumber: '',
              building: defaultBuilding,
              floor: matchingFloor?._id || '',
              rows: 5,
              columns: 6,
              isAvailable: true,
            }
      );
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (tab === 'buildings') {
        editing ? await infrastructureApi.updateBuilding(editing._id, form) : await infrastructureApi.createBuilding(form);
      } else if (tab === 'floors') {
        const payload = { ...form, floorNumber: Number(form.floorNumber) };
        editing ? await infrastructureApi.updateFloor(editing._id, payload) : await infrastructureApi.createFloor(payload);
      } else {
        const payload = { ...form, rows: Number(form.rows), columns: Number(form.columns) };
        editing ? await infrastructureApi.updateHall(editing._id, payload) : await infrastructureApi.createHall(payload);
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
      if (tab === 'buildings') await infrastructureApi.deleteBuilding(deleteTarget._id);
      if (tab === 'floors') await infrastructureApi.deleteFloor(deleteTarget._id);
      if (tab === 'halls') await infrastructureApi.deleteHall(deleteTarget._id);
      toast.success('Deleted');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete record');
    }
  };

  const floorsForBuilding = floors.filter(
    (fl) => !form.building || String(fl.building?._id) === String(form.building)
  );

  const totalCapacity = halls.reduce((sum, h) => sum + (h.totalCapacity || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Buildings & Examination Halls</h1>
          <p className="page-subtitle">
            {buildings.length} building(s) • {halls.length} hall(s) • Total campus capacity: <strong>{totalCapacity} seats</strong>
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
            <Plus size={16} /> Add {tab === 'buildings' ? 'Building' : tab === 'floors' ? 'Floor' : 'Hall'}
          </button>
        )}
      </div>

      {isAdmin && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          {[
            { key: 'halls', label: 'Examination Halls' },
            { key: 'buildings', label: 'Buildings' },
            { key: 'floors', label: 'Floors' },
          ].map((t) => (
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
      )}

      <div className="card">
        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : (
          <div className="table-wrapper">
            {tab === 'halls' && (
              <table className="table">
                <thead>
                  <tr>
                    <th>Hall Number</th>
                    <th>Hall Name</th>
                    <th>Building & Floor</th>
                    <th>Grid (R × C)</th>
                    <th>Total Capacity</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {halls.map((h) => (
                    <tr key={h._id}>
                      <td style={{ fontWeight: 700, color: 'var(--navy-900)' }}>{h.hallNumber}</td>
                      <td style={{ fontWeight: 600 }}>{h.hallName}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Building2 size={14} color="var(--text-muted)" />
                          <span>{h.building?.name} • {h.floor?.label}</span>
                        </div>
                      </td>
                      <td>{h.rows} rows × {h.columns} cols</td>
                      <td><strong>{h.totalCapacity}</strong> seats</td>
                      <td><StatusBadge status={h.isAvailable ? 'available' : 'unavailable'} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" title="Preview Layout" onClick={() => setPreviewHall(h)}>
                            <Eye size={15} />
                          </button>
                          {isAdmin && (
                            <>
                              <button type="button" className="btn-icon" onClick={() => openModal(h)}>
                                <Edit2 size={15} />
                              </button>
                              <button type="button" className="btn-icon" onClick={() => setDeleteTarget(h)}>
                                <Trash2 size={15} color="#dc2626" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'buildings' && (
              <table className="table">
                <thead>
                  <tr><th>Code</th><th>Building Name</th><th>Location</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {buildings.map((b) => (
                    <tr key={b._id}>
                      <td><span className="badge badge-navy">{b.code}</span></td>
                      <td style={{ fontWeight: 600 }}>{b.name}</td>
                      <td>{b.location}</td>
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

            {tab === 'floors' && (
              <table className="table">
                <thead>
                  <tr><th>Building</th><th>Floor Number</th><th>Label</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {floors.map((fl) => (
                    <tr key={fl._id}>
                      <td>{fl.building?.code} — {fl.building?.name}</td>
                      <td style={{ fontWeight: 700 }}>{fl.floorNumber}</td>
                      <td>{fl.label}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-icon" onClick={() => openModal(fl)}><Edit2 size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => setDeleteTarget(fl)}><Trash2 size={15} color="#dc2626" /></button>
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

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`${editing ? 'Edit' : 'Add'} ${tab === 'buildings' ? 'Building' : tab === 'floors' ? 'Floor' : 'Examination Hall'}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="infra-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="infra-form" onSubmit={handleSave} className="form-grid">
          {tab === 'buildings' && (
            <>
              <div className="form-group">
                <label className="form-label">Building Name *</label>
                <input className="input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Building Code *</label>
                <input className="input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-group full">
                <label className="form-label">Location *</label>
                <input className="input" required value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
            </>
          )}

          {tab === 'floors' && (
            <>
              <div className="form-group full">
                <label className="form-label">Building *</label>
                <select className="select" required value={form.building || ''} onChange={(e) => setForm({ ...form, building: e.target.value })}>
                  {buildings.map((b) => <option key={b._id} value={b._id}>{b.code} — {b.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Floor Number *</label>
                <input type="number" className="input" required value={form.floorNumber ?? 0} onChange={(e) => setForm({ ...form, floorNumber: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Label</label>
                <input className="input" value={form.label || ''} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </div>
            </>
          )}

          {tab === 'halls' && (
            <>
              <div className="form-group">
                <label className="form-label">Hall Number *</label>
                <input className="input" required value={form.hallNumber || ''} onChange={(e) => setForm({ ...form, hallNumber: e.target.value.toUpperCase() })} />
              </div>
              <div className="form-group">
                <label className="form-label">Hall Name *</label>
                <input className="input" required value={form.hallName || ''} onChange={(e) => setForm({ ...form, hallName: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Building *</label>
                <select
                  className="select"
                  required
                  value={form.building || ''}
                  onChange={(e) => {
                    const bId = e.target.value;
                    const firstFloor = floors.find((fl) => String(fl.building?._id) === bId);
                    setForm({ ...form, building: bId, floor: firstFloor?._id || '' });
                  }}
                >
                  {buildings.map((b) => <option key={b._id} value={b._id}>{b.code} — {b.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Floor *</label>
                <select className="select" required value={form.floor || ''} onChange={(e) => setForm({ ...form, floor: e.target.value })}>
                  <option value="">Select Floor</option>
                  {floorsForBuilding.map((fl) => <option key={fl._id} value={fl._id}>{fl.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Number of Rows *</label>
                <input type="number" min={1} max={50} className="input" required value={form.rows || 1} onChange={(e) => setForm({ ...form, rows: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Number of Columns *</label>
                <input type="number" min={1} max={50} className="input" required value={form.columns || 1} onChange={(e) => setForm({ ...form, columns: e.target.value })} />
              </div>
              <div className="form-group full">
                <div className="alert alert-info">
                  Calculated Total Capacity: <strong>{(Number(form.rows) || 0) * (Number(form.columns) || 0)} Seats</strong>
                </div>
              </div>
              <div className="form-group full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(form.isAvailable)} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
                  Hall is Available for Examination Scheduling
                </label>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Hall Layout Preview Modal */}
      <Modal
        isOpen={Boolean(previewHall)}
        onClose={() => setPreviewHall(null)}
        title={`Hall Layout Preview: ${previewHall?.hallNumber} — ${previewHall?.hallName}`}
        maxWidth={780}
      >
        {previewHall && (
          <div>
            <div style={{ marginBottom: 14, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {previewHall.building?.name} • {previewHall.floor?.label} • Dimensions: {previewHall.rows} Rows × {previewHall.columns} Columns ({previewHall.totalCapacity} Seats)
            </div>
            <div className="seat-grid-scroll">
              <div
                className="seat-grid"
                style={{ gridTemplateColumns: `repeat(${previewHall.columns}, 88px)` }}
              >
                {Array.from({ length: previewHall.rows * previewHall.columns }, (_, idx) => {
                  const r = Math.floor(idx / previewHall.columns) + 1;
                  const c = (idx % previewHall.columns) + 1;
                  return (
                    <div
                      key={`${r}-${c}`}
                      style={{
                        border: '1px dashed var(--border-strong)',
                        borderRadius: 8,
                        padding: '10px 6px',
                        textAlign: 'center',
                        background: 'var(--bg-subtle)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--navy-900)',
                      }}
                    >
                      R{r}-C{c}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        variant="danger"
        title="Confirm Deletion"
        message={`Are you sure you want to delete ${deleteTarget?.hallName || deleteTarget?.name || deleteTarget?.label}?`}
        confirmText="Delete"
      />
    </div>
  );
}
