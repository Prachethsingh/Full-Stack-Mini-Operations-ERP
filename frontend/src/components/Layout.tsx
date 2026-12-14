import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_MODE } from '../api/demo';
const WarehouseScene = React.lazy(() => import('./WarehouseScene'));
import {
  Package, ClipboardList, ArrowLeftRight, ShoppingCart,
  LogOut, Menu, X
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { path: '/inventory', label: 'Inventory', icon: Package, roles: ['admin', 'operations', 'sales'] },
  { path: '/work-orders', label: 'Work Orders', icon: ClipboardList, roles: ['admin', 'operations', 'sales'] },
  { path: '/transfers', label: 'Transfers', icon: ArrowLeftRight, roles: ['admin', 'operations', 'sales'] },
  { path: '/orders', label: 'Customer Orders', icon: ShoppingCart, roles: ['admin', 'sales'] },
];

const flowSteps = ['Inventory', 'Work Orders', 'Transfers', 'Customer Orders'];

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  const visibleItems = navItems.filter(item => item.roles.includes(user?.role || ''));

  const initials = user?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || '?';

  return (
    <>
      {/* Mobile menu toggle */}
      <button
        className="mobile-menu-toggle"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle menu"
      >
        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      <div className="app-layout">
        {/* Sidebar */}
        <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">E</div>
            <div>
              <div className="sidebar-logo-text">Mini ERP</div>
              <div className="sidebar-logo-sub">Operations</div>
            </div>
          </div>

          <nav className="sidebar-nav">
            {visibleItems.map(item => (
              <button
                key={item.path}
                className={`sidebar-nav-item ${location.pathname === item.path ? 'active' : ''}`}
                onClick={() => handleNav(item.path)}
              >
                <item.icon />
                {item.label}
              </button>
            ))}
          </nav>

          {DEMO_MODE && (
            <div className="demo-chip-row">
              <span className="demo-chip">Demo data — sample records</span>
            </div>
          )}

          <div className="sidebar-user">
            <div className="sidebar-user-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.full_name}</div>
              <div className="sidebar-user-role">{user?.role}</div>
            </div>
            <button className="sidebar-logout-btn" onClick={handleLogout} title="Logout">
              <LogOut size={18} />
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="main-content">
          {/* Living warehouse hero band */}
          <div className="hero-band">
            <React.Suspense fallback={null}><WarehouseScene variant="band" /></React.Suspense>
            <div className="hero-band-caption">
              {flowSteps.map((step, i) => (
                <React.Fragment key={step}>
                  {i > 0 && <span className="flow-arrow">→</span>}
                  <span className="flow-chip">{step}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="page-enter" key={location.pathname}>
            {children}
          </div>
        </main>
      </div>
    </>
  );
}
