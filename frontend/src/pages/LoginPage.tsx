import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      {/* Bauhaus background */}
      <div className="bauhaus-bg">
        <div className="bauhaus-shape-1" />
        <div className="bauhaus-shape-2" />
        <div className="bauhaus-shape-3" />
      </div>

      <div className="login-card glass-card-strong">
        <div className="login-logo">
          <div className="login-logo-icon">E</div>
          <h1 className="login-title">Mini Operations ERP</h1>
          <p className="login-subtitle">Sign in to your account</p>
        </div>

        {error && <div className="login-error">{error}</div>}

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

        <div style={{ marginTop: 'var(--space-6)', paddingTop: 'var(--space-4)', borderTop: 'var(--glass-border)' }}>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
            Quick Login
          </p>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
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
    </div>
  );
}
