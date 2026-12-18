import { useAuth } from '../context/AuthContext';

export default function StudentProfilePage() {
  const { user, profile } = useAuth();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Academic Profile</h1>
          <p className="page-subtitle">Personal & enrollment information registered with SeatWise.</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 720 }}>
        <div className="form-grid">
          <div>
            <div className="form-label">Full Name</div>
            <div style={{ fontWeight: 600, marginTop: 4 }}>{profile?.fullName || user?.name}</div>
          </div>
          <div>
            <div className="form-label">Roll Number</div>
            <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--navy-900)' }}>
              {profile?.rollNumber || '—'}
            </div>
          </div>
          <div>
            <div className="form-label">Email Address</div>
            <div style={{ marginTop: 4 }}>{profile?.email || user?.email}</div>
          </div>
          <div>
            <div className="form-label">Phone Number</div>
            <div style={{ marginTop: 4 }}>{profile?.phoneNumber || '—'}</div>
          </div>
          <div>
            <div className="form-label">Department</div>
            <div style={{ marginTop: 4 }}>
              {profile?.department?.name} ({profile?.department?.code})
            </div>
          </div>
          <div>
            <div className="form-label">Branch</div>
            <div style={{ marginTop: 4 }}>{profile?.branch?.name || 'General'}</div>
          </div>
          <div>
            <div className="form-label">Academic Year</div>
            <div style={{ marginTop: 4 }}>{profile?.academicYear?.name || '—'}</div>
          </div>
          <div>
            <div className="form-label">Year & Semester</div>
            <div style={{ marginTop: 4 }}>
              Year {profile?.year || '—'} • {profile?.semester?.name || '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
