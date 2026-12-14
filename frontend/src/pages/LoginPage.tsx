import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_MODE } from '../api/demo';
const WarehouseScene = React.lazy(() => import('../components/WarehouseScene'));

const flowSteps = ['Inventory', 'Work Orders', 'Transfers', 'Customer Orders'];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO_MODE ? 'admin@erp.local' : '');
  const [password, setPassword] = useState(DEMO_MODE ? 'Admin@12345' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/inventory');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (preset: { email: string; password: string }) => {
    setEmail(preset.email);
    setPassword(preset.password);
  };

  return (
    <div className="login-page">
      {/* Living 3D warehouse backdrop */}
      <section className="login-scene-side">
        <React.Suspense fallback={null}><WarehouseScene variant="backdrop" /></React.Suspense>
        <div className="login-scene-copy">
          <h2 className="login-scene-title">
            Stock in.<br />
            Work orders <em>out.</em>
          </h2>
          <p className="login-scene-sub">
            One small floor for the whole operation — what is on the shelf,
            what is being made, what is moving, and what the customer reserved.
          </p>
          <div className="login-flow">
            {flowSteps.map((step, i) => (
              <React.Fragment key={step}>
                {i > 0 && <span className="flow-arrow">→</span>}
                <span className="flow-chip">{step}</span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      <section className="login-form-side">
        <div className="login-card paper-card-strong">
          <div className="login-logo">
            <div className="login-logo-icon">E</div>
            <h1 className="login-title">Mini Operations ERP</h1>
            <p className="login-subtitle">Sign in to your account</p>
          </div>

          {error && <div className="login-error">{error}</div>}

          {DEMO_MODE && (
            <p className="demo-note">
              Live demo — sample data, no backend. Credentials are prefilled,
              just click Sign In.
            </p>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="admin@erp.local"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary login-btn"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="login-quick">
            <p className="login-quick-label">Quick Login</p>
            <div className="login-quick-row">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => quickLogin({ email: 'admin@erp.local', password: 'Admin@12345' })}
              >
                Admin
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => quickLogin({ email: 'ops@erp.local', password: 'Ops@12345' })}
              >
                Operations
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => quickLogin({ email: 'sales@erp.local', password: 'Sales@12345' })}
              >
                Sales
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
