import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Grid3X3,
  Search,
  Building2,
  ShieldCheck,
  CalendarCheck2,
  FileDown,
  MapPin,
  Clock,
  CheckCircle2,
  ArrowRight,
  Mail,
  Phone,
  BookOpenCheck,
} from 'lucide-react';
import { publicApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getDashboardPathForRole } from '../routes/ProtectedRoute';

export default function LandingPage() {
  const { user } = useAuth();
  const [rollNumber, setRollNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [stats, setStats] = useState({
    totalDepartments: 0,
    totalHalls: 0,
    totalExams: 0,
    publishedPlans: 0,
  });

  useEffect(() => {
    publicApi
      .getStats()
      .then((res) => setStats(res.data.data))
      .catch(() => {});
  }, []);

  const handleSeatLookup = async (e) => {
    e.preventDefault();
    const trimmed = rollNumber.trim();
    if (!trimmed) return;
    setSearching(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const res = await publicApi.lookupSeat(trimmed);
      setLookupResult(res.data.data);
    } catch (err) {
      setLookupError(
        err.response?.data?.message || 'Unable to find seating information for that roll number.'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      {/* Navbar */}
      <header className="landing-nav">
        <div
          className="landing-container"
          style={{
            height: 68,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <a href="#home" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-icon" style={{ background: 'var(--navy-900)' }}>
              <Grid3X3 size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--navy-900)' }}>
                SeatWise
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Smarter Seating. Smoother Examinations.
              </div>
            </div>
          </a>

          <nav style={{ display: 'flex', alignItems: 'center', gap: 24, fontSize: '0.92rem', fontWeight: 500 }}>
            <a href="#home" style={{ color: 'var(--text-secondary)' }}>Home</a>
            <a href="#about" style={{ color: 'var(--text-secondary)' }}>About</a>
            <a href="#features" style={{ color: 'var(--text-secondary)' }}>Features</a>
            <a href="#contact" style={{ color: 'var(--text-secondary)' }}>Contact</a>
            {user ? (
              <Link to={getDashboardPathForRole(user.role)} className="btn btn-primary btn-sm">
                Go to Dashboard
              </Link>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">
                Login
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="landing-hero">
        <div className="landing-container">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 44,
              alignItems: 'center',
            }}
          >
            <div>
              <span className="badge badge-navy" style={{ marginBottom: 14 }}>
                Academic Examination Operations Platform
              </span>
              <h1
                style={{
                  fontSize: 'clamp(2rem, 4vw, 2.95rem)',
                  lineHeight: 1.15,
                  fontWeight: 800,
                  color: 'var(--navy-900)',
                  margin: '0 0 16px',
                }}
              >
                Examination Seating, Simplified.
              </h1>
              <p
                style={{
                  fontSize: '1.05rem',
                  color: 'var(--text-secondary)',
                  margin: '0 0 28px',
                  maxWidth: 560,
                }}
              >
                Manage examination halls, automate student seating, prevent timetable conflicts,
                and provide instant seat information through one intelligent platform.
              </p>

              {/* Public Roll Number Lookup */}
              <form
                onSubmit={handleSeatLookup}
                className="card"
                style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}
              >
                <div style={{ flex: '1 1 220px', position: 'relative' }}>
                  <Search
                    size={17}
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    type="text"
                    className="input"
                    style={{ paddingLeft: 38 }}
                    placeholder="Enter Roll Number (e.g., 24CSE001)"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-accent" disabled={searching}>
                  {searching ? 'Searching...' : 'Find My Seat'}
                  <ArrowRight size={16} />
                </button>
              </form>
              <div style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Only published examination seating plans are visible publicly. Try sample roll numbers
                like <strong>24CSE001</strong> or <strong>24ECE002</strong>.
              </div>
            </div>

            {/* Examination Hall Illustration */}
            <div className="card" style={{ padding: 26, background: '#0f2447', color: '#ffffff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#93c5fd', fontWeight: 600 }}>
                    LIVE SEATING MATRIX PREVIEW
                  </div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 700 }}>
                    Hall MAB-101 • Department-Separated
                  </div>
                </div>
                <span className="badge badge-green">0 Conflicts</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                {[
                  { seat: 'R1-C1', dept: 'CSE', bg: '#1e3a8a' },
                  { seat: 'R1-C2', dept: 'ECE', bg: '#1d4ed8' },
                  { seat: 'R1-C3', dept: 'EEE', bg: '#3b5bdb' },
                  { seat: 'R1-C4', dept: 'MECH', bg: '#1e40af' },
                  { seat: 'R2-C1', dept: 'ECE', bg: '#1d4ed8' },
                  { seat: 'R2-C2', dept: 'CSE', bg: '#1e3a8a' },
                  { seat: 'R2-C3', dept: 'MECH', bg: '#1e40af' },
                  { seat: 'R2-C4', dept: 'EEE', bg: '#3b5bdb' },
                  { seat: 'R3-C1', dept: 'EEE', bg: '#3b5bdb' },
                  { seat: 'R3-C2', dept: 'MECH', bg: '#1e40af' },
                  { seat: 'R3-C3', dept: 'CSE', bg: '#1e3a8a' },
                  { seat: 'R3-C4', dept: 'ECE', bg: '#1d4ed8' },
                ].map((cell) => (
                  <div
                    key={cell.seat}
                    style={{
                      background: cell.bg,
                      border: '1px solid rgba(255,255,255,0.18)',
                      borderRadius: 8,
                      padding: '10px 8px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', color: '#bfdbfe' }}>{cell.seat}</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{cell.dept}</div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid rgba(255,255,255,0.14)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                  color: '#cbd5e1',
                }}
              >
                <span>Orthogonal separation enforced</span>
                <span>PDF Hall Tickets ready</span>
              </div>
            </div>
          </div>

          {/* Public Lookup Result Panel */}
          {(lookupError || lookupResult) && (
            <div style={{ marginTop: 30 }}>
              {lookupError && (
                <div className="alert alert-danger">{lookupError}</div>
              )}

              {lookupResult && (
                <div className="card">
                  <div className="card-header" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <h3 className="card-title">
                        Seating Lookup: {lookupResult.student.fullName} ({lookupResult.student.rollNumber})
                      </h3>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Department: {lookupResult.student.department?.name} (
                        {lookupResult.student.department?.code})
                      </div>
                    </div>
                    <span className="badge badge-green">Published Allocations</span>
                  </div>

                  {lookupResult.allocations.length === 0 ? (
                    <div className="alert alert-warning">{lookupResult.message}</div>
                  ) : (
                    <div className="grid-2">
                      {lookupResult.allocations.map((alloc, idx) => (
                        <div
                          key={idx}
                          style={{
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            padding: 16,
                            background: 'var(--bg-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                            <div>
                              <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>
                                {alloc.subject?.code} — {alloc.subject?.name}
                              </div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                {alloc.examName}
                              </div>
                            </div>
                            <div
                              style={{
                                background: 'var(--navy-900)',
                                color: '#fff',
                                padding: '6px 12px',
                                borderRadius: 8,
                                fontWeight: 800,
                                fontSize: '0.95rem',
                              }}
                            >
                              Seat {alloc.seatNumber}
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: 8,
                              marginTop: 12,
                              fontSize: '0.84rem',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Clock size={14} />
                              {new Date(alloc.examDate).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                timeZone: 'UTC',
                              })}{' '}
                              ({alloc.startTime}–{alloc.endTime})
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Building2 size={14} />
                              {alloc.hallNumber} ({alloc.hallName})
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, gridColumn: '1 / -1' }}>
                              <MapPin size={14} />
                              {alloc.building?.name} ({alloc.building?.code}) • {alloc.floor?.label}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Live Statistics Section */}
      <section style={{ padding: '44px 0', borderBottom: '1px solid var(--border)' }}>
        <div className="landing-container">
          <div className="stats-grid" style={{ marginBottom: 0 }}>
            <div className="stat-card">
              <div>
                <div className="stat-label">Academic Departments</div>
                <div className="stat-value">{stats.totalDepartments}</div>
              </div>
              <div className="stat-icon"><BookOpenCheck size={20} /></div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-label">Examination Halls</div>
                <div className="stat-value">{stats.totalHalls}</div>
              </div>
              <div className="stat-icon"><Building2 size={20} /></div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-label">Scheduled Examinations</div>
                <div className="stat-value">{stats.totalExams}</div>
              </div>
              <div className="stat-icon"><CalendarCheck2 size={20} /></div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-label">Published Seating Plans</div>
                <div className="stat-value">{stats.publishedPlans}</div>
              </div>
              <div className="stat-icon"><CheckCircle2 size={20} /></div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" style={{ padding: '64px 0', background: 'var(--bg-subtle)' }}>
        <div className="landing-container">
          <div style={{ textAlign: 'center', maxWidth: 620, margin: '0 auto 40px' }}>
            <h2 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--navy-900)', margin: '0 0 10px' }}>
              Built for Institutional Examination Rigor
            </h2>
            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
              Every module enforces academic constraints, capacity verification, and role-based governance.
            </p>
          </div>

          <div className="grid-3">
            {[
              {
                icon: CalendarCheck2,
                title: 'Timetable Clash Detection',
                desc: 'Compares exact examination date, overlapping time windows, and student department eligibility before scheduling.',
              },
              {
                icon: Grid3X3,
                title: 'Department-Separated Engine',
                desc: 'Constraint-based backtracking algorithm prevents students of the same department from sitting orthogonally adjacent.',
              },
              {
                icon: Building2,
                title: 'Visual Hall Seat Planner',
                desc: 'Interactive row-by-column grid to inspect seats, filter departments, swap students, and validate changes live.',
              },
              {
                icon: ShieldCheck,
                title: 'Publish & Lock Governance',
                desc: 'Multi-stage workflow from Draft to Published and Locked with full audit logging and Super Admin accountability.',
              },
              {
                icon: FileDown,
                title: 'Hall Tickets & Reports',
                desc: 'Instant printable PDF hall tickets for students plus PDF, Excel, and CSV seating charts for invigilators.',
              },
              {
                icon: Search,
                title: 'Public Roll Lookup',
                desc: 'Zero-login roll lookup exposes only published venue & seat details while keeping student PII strictly private.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="card">
                  <div className="stat-icon" style={{ marginBottom: 14 }}>
                    <Icon size={20} />
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem', color: 'var(--navy-900)' }}>
                    {feat.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works & About */}
      <section id="about" style={{ padding: '64px 0', background: '#ffffff' }}>
        <div className="landing-container">
          <div style={{ textAlign: 'center', maxWidth: 600, margin: '0 auto 38px' }}>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--navy-900)', margin: '0 0 10px' }}>
              How SeatWise Works
            </h2>
            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
              A streamlined 4-step operational pipeline from academic setup to examination day.
            </p>
          </div>
          <div className="stats-grid" style={{ marginBottom: 0 }}>
            {[
              { step: '01', title: 'Configure Halls & Students', text: 'Organize buildings, floors, hall grids, departments, and student rosters.' },
              { step: '02', title: 'Schedule Clash-Free Exams', text: 'Create exams with automated overlap checks across student cohorts.' },
              { step: '03', title: 'Auto-Allocate & Review', text: 'Run constraint-based seating generation and refine seats in the visual grid.' },
              { step: '04', title: 'Publish & Issue Hall Tickets', text: 'Lock verified plans, publish public lookup, and generate PDF hall tickets.' },
            ].map((item) => (
              <div key={item.step} className="card">
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--indigo-600)', marginBottom: 6 }}>
                  STEP {item.step}
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--navy-900)' }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact & Footer */}
      <footer id="contact" style={{ background: 'var(--navy-900)', color: '#cbd5e1', padding: '44px 0' }}>
        <div
          className="landing-container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 24,
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#ffffff' }}>
              SeatWise — Smart Examination Seating & Hall Allocation System
            </div>
            <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
              Smarter Seating. Smoother Examinations.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: '0.88rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Mail size={15} /> examcell@seatwise.edu
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Phone size={15} /> +91-80-4000-2026
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
