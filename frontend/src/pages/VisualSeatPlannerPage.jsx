import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Wand2,
  CheckCircle2,
  Lock,
  Unlock,
  Send,
  ShieldCheck,
  Search,
  ArrowLeftRight,
  Download,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { examApi, infrastructureApi, seatingApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';

const WORKFLOW_STEPS = ['draft', 'generated', 'reviewed', 'published', 'locked'];

export default function VisualSeatPlannerPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin';
  const [searchParams, setSearchParams] = useSearchParams();

  const [exams, setExams] = useState([]);
  const [allHalls, setAllHalls] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(searchParams.get('examId') || '');

  const [examDetails, setExamDetails] = useState(null);
  const [plan, setPlan] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [validation, setValidation] = useState(null);
  const [conflictSeatIds, setConflictSeatIds] = useState([]);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const [selectedHallIds, setSelectedHallIds] = useState([]);
  const [activeHallId, setActiveHallId] = useState('');
  const [rollSearch, setRollSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Selected seat for inspection / swap
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [swapMode, setSwapMode] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState(null);

  const [confirmAction, setConfirmAction] = useState(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');

  useEffect(() => {
    Promise.all([examApi.getAll(), infrastructureApi.getHalls({ available: 'true' })])
      .then(([exRes, hRes]) => {
        const examList = exRes.data.data || [];
        setExams(examList);
        setAllHalls(hRes.data.data || []);
        if (!selectedExamId && examList.length > 0) {
          setSelectedExamId(examList[0]._id);
        }
      })
      .catch(() => toast.error('Failed to load examinations or halls'));
  }, []);

  const loadPlan = useCallback(async (examId) => {
    if (!examId) return;
    setLoadingPlan(true);
    setGenError(null);
    setSelectedSeat(null);
    setSwapMode(false);
    try {
      const res = await seatingApi.getByExam(examId);
      const { examination, plan: p, allocations: allocs, validation: val, conflictSeatIds: conflicts } =
        res.data.data;
      setExamDetails(examination);
      setPlan(p);
      setAllocations(allocs || []);
      setValidation(val || null);
      setConflictSeatIds(conflicts || []);

      if (p?.halls?.length > 0) {
        const hallIds = p.halls.map((h) => h._id);
        setSelectedHallIds(hallIds);
        setActiveHallId(hallIds[0]);
      } else {
        setSelectedHallIds([]);
        setActiveHallId('');
      }
    } catch {
      toast.error('Failed to load seating plan');
    } finally {
      setLoadingPlan(false);
    }
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      if (searchParams.get('examId') !== selectedExamId) {
        setSearchParams({ examId: selectedExamId }, { replace: true });
      }
      loadPlan(selectedExamId);
    }
  }, [selectedExamId, loadPlan, searchParams, setSearchParams]);

  const currentExamSummary = useMemo(
    () => exams.find((e) => e._id === selectedExamId),
    [exams, selectedExamId]
  );

  const selectedCapacity = useMemo(
    () =>
      allHalls
        .filter((h) => selectedHallIds.includes(h._id))
        .reduce((sum, h) => sum + h.totalCapacity, 0),
    [allHalls, selectedHallIds]
  );

  const toggleHallSelection = (hallId) => {
    setSelectedHallIds((prev) =>
      prev.includes(hallId) ? prev.filter((id) => id !== hallId) : [...prev, hallId]
    );
  };

  const handleGenerate = async () => {
    if (selectedHallIds.length === 0) {
      toast.error('Select at least one examination hall');
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      const res = await seatingApi.generate(selectedExamId, selectedHallIds);
      toast.success(res.data.message);
      await loadPlan(selectedExamId);
    } catch (err) {
      const data = err.response?.data;
      setGenError(data || { message: 'Failed to generate seating plan' });
      toast.error(data?.message || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleSeatClick = async (seatInfo) => {
    const isLockedOrPublished = ['published', 'locked'].includes(plan?.status);

    if (!swapMode || !selectedSeat) {
      setSelectedSeat(seatInfo);
      return;
    }

    if (isLockedOrPublished) {
      toast.error(`Cannot swap seats when plan is ${plan.status}`);
      setSwapMode(false);
      return;
    }

    // Same seat clicked -> cancel
    if (
      seatInfo.hallId === selectedSeat.hallId &&
      seatInfo.row === selectedSeat.row &&
      seatInfo.column === selectedSeat.column
    ) {
      setSwapMode(false);
      return;
    }

    if (!selectedSeat.allocation) {
      toast.error('Select an occupied seat first to swap or move.');
      setSwapMode(false);
      return;
    }

    try {
      const payload = seatInfo.allocation
        ? {
            allocationIdA: selectedSeat.allocation._id,
            allocationIdB: seatInfo.allocation._id,
          }
        : {
            allocationIdA: selectedSeat.allocation._id,
            targetHallId: seatInfo.hallId,
            targetRow: seatInfo.row,
            targetColumn: seatInfo.column,
          };

      const res = await seatingApi.swap(plan._id, payload);
      toast.success(res.data.message);
      setSwapMode(false);
      setSelectedSeat(null);
      await loadPlan(selectedExamId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Seat swap rejected due to department separation rule');
    }
  };

  const handleWorkflowAction = async () => {
    if (!plan || !confirmAction) return;
    try {
      if (confirmAction === 'review') await seatingApi.review(plan._id);
      if (confirmAction === 'publish') await seatingApi.publish(plan._id);
      if (confirmAction === 'lock') await seatingApi.lock(plan._id);
      toast.success(`Seating plan ${confirmAction}ed successfully`);
      setConfirmAction(null);
      await loadPlan(selectedExamId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
      setConfirmAction(null);
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    try {
      await seatingApi.unlock(plan._id, unlockReason);
      toast.success('Seating plan unlocked to reviewed state');
      setUnlockOpen(false);
      setUnlockReason('');
      await loadPlan(selectedExamId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unlock failed');
    }
  };

  const activeHall = useMemo(
    () => (plan?.halls || []).find((h) => h._id === activeHallId) || plan?.halls?.[0],
    [plan, activeHallId]
  );

  const allocMapForActiveHall = useMemo(() => {
    const map = new Map();
    if (!activeHall) return map;
    allocations
      .filter((a) => String(a.hall?._id || a.hall) === String(activeHall._id))
      .forEach((a) => map.set(`${a.row}:${a.column}`, a));
    return map;
  }, [allocations, activeHall]);

  const conflictSet = useMemo(() => new Set(conflictSeatIds), [conflictSeatIds]);

  const isPlanLocked = ['published', 'locked'].includes(plan?.status);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Automated Allocation & Visual Seat Planner</h1>
          <p className="page-subtitle">
            Generate department-separated seating, inspect grids, swap seats, and publish plans.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ minWidth: 290 }}
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
          >
            {exams.map((ex) => (
              <option key={ex._id} value={ex._id}>
                {ex.subject?.code} — {ex.examName} ({new Date(ex.examDate).toISOString().slice(0, 10)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Workflow Status Bar */}
      {examDetails && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {examDetails.subject?.code} — {examDetails.subject?.name} •{' '}
                {new Date(examDetails.examDate).toISOString().slice(0, 10)} ({examDetails.startTime}–{examDetails.endTime})
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--navy-900)' }}>
                {examDetails.examName}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {WORKFLOW_STEPS.map((step, idx) => {
                const currentStepIdx = WORKFLOW_STEPS.indexOf(plan?.status || 'draft');
                const active = idx <= currentStepIdx;
                return (
                  <span
                    key={step}
                    className={`badge ${active ? 'badge-navy' : 'badge-gray'}`}
                    style={{ opacity: active ? 1 : 0.6 }}
                  >
                    {idx + 1}. {step}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Hall Selection & Auto-Generation Panel */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3 className="card-title">1. Hall Selection & Constraint-Based Auto-Allocation</h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Eligible Students: <strong>{plan?.totalEligibleStudents ?? currentExamSummary?.eligibleCount ?? 0}</strong> •
              Selected Hall Capacity: <strong>{selectedCapacity} seats</strong>
              {plan && (
                <>
                  {' '}• Allocated: <strong>{plan.totalAllocated}</strong> • Unallocated: <strong>{plan.totalUnallocated}</strong>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-accent"
            disabled={generating || isPlanLocked}
            onClick={handleGenerate}
          >
            <Wand2 size={16} />
            {generating
              ? 'Generating...'
              : plan
              ? 'Regenerate Automatic Seating'
              : 'Generate Automatic Seating'}
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {allHalls.map((h) => {
            const checked = selectedHallIds.includes(h._id);
            return (
              <label
                key={h._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: `1.5px solid ${checked ? 'var(--indigo-600)' : 'var(--border)'}`,
                  background: checked ? 'var(--indigo-50)' : '#fff',
                  cursor: isPlanLocked ? 'not-allowed' : 'pointer',
                  fontSize: '0.85rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={isPlanLocked}
                  onChange={() => toggleHallSelection(h._id)}
                />
                <span>
                  <strong>{h.hallNumber}</strong> ({h.rows}×{h.columns} = {h.totalCapacity})
                </span>
              </label>
            );
          })}
        </div>

        {genError && (
          <div className="alert alert-danger" style={{ marginTop: 14 }}>
            <AlertTriangle size={18} />
            <div>
              <strong>Allocation Halted ({genError.reason || 'CONSTRAINT_ERROR'}):</strong>{' '}
              {genError.message}
            </div>
          </div>
        )}
      </div>

      {/* Visual Seat Grid & Inspector */}
      {loadingPlan ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : !plan ? (
        <div className="card empty-state">
          Select one or more available examination halls above and click <strong>Generate Automatic Seating</strong>.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 330px', gap: 20, alignItems: 'start' }}>
          {/* Main Interactive Seat Grid */}
          <div className="card">
            <div className="toolbar">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(plan.halls || []).map((h) => (
                  <button
                    key={h._id}
                    type="button"
                    className={`btn btn-sm ${activeHall?._id === h._id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveHallId(h._id)}
                  >
                    {h.hallNumber} ({h.hallName})
                  </button>
                ))}
              </div>

              <div className="toolbar-filters">
                <div className="search-box" style={{ minWidth: 190 }}>
                  <Search size={15} />
                  <input
                    className="input"
                    placeholder="Find roll no..."
                    value={rollSearch}
                    onChange={(e) => setRollSearch(e.target.value)}
                  />
                </div>
                <select
                  className="select"
                  style={{ width: 150 }}
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                >
                  <option value="">All Depts</option>
                  {(examDetails?.eligibleDepartments || []).map((d) => (
                    <option key={d._id} value={d._id}>{d.code}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.8rem', marginBottom: 14 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#22c55e' }} /> Allocated
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#cbd5e1' }} /> Available
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#ef4444' }} /> Conflict
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#2563eb' }} /> Selected
              </span>
              {swapMode && (
                <span className="badge badge-blue">
                  Swap Mode Active: Click target seat to swap/move
                </span>
              )}
            </div>

            {activeHall && (
              <div className="seat-grid-scroll">
                <div
                  className="seat-grid"
                  style={{ gridTemplateColumns: `repeat(${activeHall.columns}, 126px)` }}
                >
                  {Array.from({ length: activeHall.rows * activeHall.columns }, (_, idx) => {
                    const row = Math.floor(idx / activeHall.columns) + 1;
                    const column = (idx % activeHall.columns) + 1;
                    const seatNumber = `R${row}-C${column}`;
                    const alloc = allocMapForActiveHall.get(`${row}:${column}`) || null;

                    const isSelected =
                      selectedSeat &&
                      selectedSeat.hallId === activeHall._id &&
                      selectedSeat.row === row &&
                      selectedSeat.column === column;

                    const isConflict = alloc && conflictSet.has(String(alloc._id));

                    let statusClass = alloc ? 'allocated' : 'available';
                    if (isConflict) statusClass = 'conflict';
                    if (isSelected) statusClass = 'selected';

                    const matchesSearch =
                      !rollSearch.trim() ||
                      (alloc?.student?.rollNumber || '')
                        .toLowerCase()
                        .includes(rollSearch.trim().toLowerCase()) ||
                      (alloc?.student?.fullName || '')
                        .toLowerCase()
                        .includes(rollSearch.trim().toLowerCase());

                    const matchesDept =
                      !deptFilter ||
                      String(alloc?.department?._id || alloc?.department) === deptFilter;

                    const dimmed = (rollSearch.trim() || deptFilter) && (!alloc || !matchesSearch || !matchesDept);

                    return (
                      <button
                        key={seatNumber}
                        type="button"
                        className={`seat-cell ${statusClass} ${dimmed ? 'dimmed' : ''}`}
                        onClick={() =>
                          handleSeatClick({
                            hallId: activeHall._id,
                            hallNumber: activeHall.hallNumber,
                            row,
                            column,
                            seatNumber,
                            allocation: alloc,
                          })
                        }
                      >
                        <div className="seat-num">
                          <span>{seatNumber}</span>
                          {alloc && <span className="seat-dept">{alloc.department?.code}</span>}
                        </div>
                        {alloc ? (
                          <>
                            <div className="seat-roll">{alloc.student?.rollNumber}</div>
                            <div className="seat-name">{alloc.student?.fullName}</div>
                          </>
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Empty Seat</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Side Panel: Inspector, Validation & Publishing */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Seat Inspector & Swap */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Seat Inspector</h3>
                <StatusBadge status={plan.status} />
              </div>

              {selectedSeat ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {selectedSeat.hallNumber} • Seat <strong>{selectedSeat.seatNumber}</strong>
                  </div>
                  {selectedSeat.allocation ? (
                    <>
                      <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--navy-900)' }}>
                        {selectedSeat.allocation.student?.fullName}
                      </div>
                      <div style={{ fontSize: '0.88rem' }}>
                        Roll: <strong>{selectedSeat.allocation.student?.rollNumber}</strong> •{' '}
                        <span className="badge badge-navy">
                          {selectedSeat.allocation.department?.code}
                        </span>
                      </div>
                      {!isPlanLocked && (
                        <button
                          type="button"
                          className={`btn btn-sm ${swapMode ? 'btn-danger' : 'btn-accent'}`}
                          onClick={() => setSwapMode((m) => !m)}
                        >
                          <ArrowLeftRight size={15} />
                          {swapMode ? 'Cancel Seat Swap' : 'Swap / Move Seat'}
                        </button>
                      )}
                    </>
                  ) : (
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      This seat is currently vacant.
                    </div>
                  )}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  Click any seat in the hall grid to view student details or initiate a validated seat swap.
                </p>
              )}
            </div>

            {/* Validation Checklist */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Validation Checks</h3>
                {validation?.isValid ? (
                  <span className="badge badge-green">All Passed</span>
                ) : (
                  <span className="badge badge-red">Issues Found</span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.85rem' }}>
                {[
                  { label: 'Hall Capacity Sufficient', ok: validation?.capacitySufficient },
                  { label: 'Department Separation Rule', ok: validation?.departmentSeparationValid },
                  { label: 'No Duplicate Assignments', ok: validation?.noDuplicates },
                  { label: 'All Eligible Students Seated', ok: validation?.allEligibleAssigned },
                  { label: 'Timetable Clash-Free', ok: validation?.timetableValid },
                ].map((chk) => (
                  <div key={chk.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>{chk.label}</span>
                    {chk.ok ? (
                      <CheckCircle2 size={16} color="#15803d" />
                    ) : (
                      <XCircle size={16} color="#dc2626" />
                    )}
                  </div>
                ))}
              </div>

              {validation?.issues?.length > 0 && (
                <div className="alert alert-danger" style={{ marginTop: 12, flexDirection: 'column', gap: 4 }}>
                  {validation.issues.map((iss, i) => (
                    <div key={i} style={{ fontSize: '0.8rem' }}>• {iss}</div>
                  ))}
                </div>
              )}
            </div>

            {/* Publishing, Locking & Exports */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Workflow & Exports</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {plan.status === 'generated' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!validation?.isValid}
                    onClick={() => setConfirmAction('review')}
                  >
                    <ShieldCheck size={16} /> Mark as Reviewed
                  </button>
                )}

                {['generated', 'reviewed'].includes(plan.status) && (
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={!validation?.isValid}
                    onClick={() => setConfirmAction('publish')}
                  >
                    <Send size={16} /> Publish Seating Plan
                  </button>
                )}

                {plan.status === 'published' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setConfirmAction('lock')}
                  >
                    <Lock size={16} /> Lock Published Plan
                  </button>
                )}

                {isPlanLocked && isAdmin && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setUnlockOpen(true)}
                  >
                    <Unlock size={16} /> Admin Controlled Unlock
                  </button>
                )}

                <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '6px 0' }} />

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    seatingApi.downloadFile(
                      `/seating/exam/${selectedExamId}/export/pdf`,
                      `SeatingChart_${examDetails?.subject?.code || 'EXAM'}.pdf`
                    )
                  }
                >
                  <Download size={15} /> Download Seating PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    seatingApi.downloadFile(
                      `/seating/exam/${selectedExamId}/export/excel`,
                      `SeatingReport_${examDetails?.subject?.code || 'EXAM'}.xlsx`
                    )
                  }
                >
                  <Download size={15} /> Export Excel (.xlsx)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    seatingApi.downloadFile(
                      `/seating/exam/${selectedExamId}/export/csv`,
                      `SeatingReport_${examDetails?.subject?.code || 'EXAM'}.csv`
                    )
                  }
                >
                  <Download size={15} /> Export CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleWorkflowAction}
        title={`Confirm ${confirmAction?.toUpperCase()}`}
        message={
          confirmAction === 'publish'
            ? 'Publishing makes seat allocations visible to students and the public roll-number lookup. Proceed?'
            : confirmAction === 'lock'
            ? 'Locking permanently prevents edits or regeneration by officers. Only a Super Admin unlock with audit reason can reopen it.'
            : 'Mark this seating plan as reviewed and ready for publication?'
        }
        confirmText={confirmAction === 'publish' ? 'Publish Plan' : confirmAction === 'lock' ? 'Lock Plan' : 'Mark Reviewed'}
      />

      <Modal
        isOpen={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        title="Controlled Administrative Unlock"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setUnlockOpen(false)}>Cancel</button>
            <button type="submit" form="unlock-form" className="btn btn-danger">Unlock Plan</button>
          </>
        }
      >
        <form id="unlock-form" onSubmit={handleUnlock} className="form-group">
          <label className="form-label">Audit Justification Reason *</label>
          <textarea
            className="textarea"
            rows={3}
            required
            minLength={5}
            placeholder="Describe why this published/locked plan requires administrative modification..."
            value={unlockReason}
            onChange={(e) => setUnlockReason(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
