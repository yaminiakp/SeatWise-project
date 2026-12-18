import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  Building2,
  CalendarClock,
  Grid3X3,
  FileBarChart2,
  ShieldAlert,
  LogOut,
  Menu,
  GraduationCap,
  UserCircle2,
  Home,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const NAV_BY_ROLE = {
  super_admin: [
    { section: 'Overview' },
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { section: 'Academic Control' },
    { to: '/admin/students', label: 'Students', icon: GraduationCap },
    { to: '/admin/officers', label: 'Exam Officers', icon: UserCheck },
    { to: '/admin/academics', label: 'Departments & Subjects', icon: BookOpen },
    { section: 'Infrastructure & Exams' },
    { to: '/admin/infrastructure', label: 'Buildings & Halls', icon: Building2 },
    { to: '/admin/examinations', label: 'Examinations', icon: CalendarClock },
    { to: '/admin/seat-planner', label: 'Visual Seat Planner', icon: Grid3X3 },
    { section: 'Governance' },
    { to: '/admin/reports', label: 'Reports & Exports', icon: FileBarChart2 },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
  ],
  officer: [
    { section: 'Operations' },
    { to: '/officer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/officer/examinations', label: 'Examinations', icon: CalendarClock },
    { to: '/officer/seat-planner', label: 'Visual Seat Planner', icon: Grid3X3 },
    { section: 'Resources' },
    { to: '/officer/halls', label: 'Examination Halls', icon: Building2 },
    { to: '/officer/students', label: 'Student Directory', icon: Users },
    { to: '/officer/reports', label: 'Reports & Exports', icon: FileBarChart2 },
  ],
  student: [
    { section: 'Student Portal' },
    { to: '/student/dashboard', label: 'My Exam Schedule', icon: LayoutDashboard },
    { to: '/student/profile', label: 'My Profile', icon: UserCircle2 },
  ],
};

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  officer: 'Exam Officer',
  student: 'Student',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out of SeatWise');
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Grid3X3 size={20} />
          </div>
          <div>
            <div className="brand-title">SeatWise</div>
            <div className="brand-sub">Examination Operations</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) => {
            if (item.section) {
              return (
                <div key={`sec-${idx}`} className="nav-section-label">
                  {item.section}
                </div>
              );
            }
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#ffffff' }}>
            {user?.name}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: 10 }}>
            {ROLE_LABELS[user?.role]} • {user?.email}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={handleLogout}
          >
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            zIndex: 35,
          }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              <Menu size={20} />
            </button>
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--navy-900)' }}>
              Smarter Seating. Smoother Examinations.
            </span>
          </div>

          <div className="topbar-right">
            <NavLink to="/" className="btn btn-secondary btn-sm">
              <Home size={15} />
              Public Lookup
            </NavLink>
            <span className="badge badge-navy">{ROLE_LABELS[user?.role]}</span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
