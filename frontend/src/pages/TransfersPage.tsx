import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../api/client';
import AnimatedNumber from '../components/AnimatedNumber';
import Modal from '../components/Modal';
import { Plus, ArrowLeftRight, RefreshCw, ArrowRight } from 'lucide-react';

interface Transfer {
  id: string;
  source_location_id: string;
  source_location_name: string | null;
  source_location_code: string | null;
  dest_location_id: string;
  dest_location_name: string | null;
  dest_location_code: string | null;
  item_id: string;
  item_name: string | null;
  item_sku: string | null;
  quantity: number;
  status: string;
  created_at: string;
  dispatched_at: string | null;
  received_at: string | null;
}

interface Item { id: string; name: string; sku: string; }
interface Location { id: string; name: string; code: string; }

export default function TransfersPage() {
  const { isAdmin, isOperations } = useAuth();
  const canManage = isAdmin || isOperations;

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    source_location_id: '', dest_location_id: '', item_id: '', quantity: 1,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tRes, iRes, lRes] = await Promise.all([
        api.get('/api/transfers'),
        api.get('/api/inventory/items'),
        api.get('/api/inventory/locations'),
      ]);
      setTransfers(tRes.data);
      setItems(iRes.data);
      setLocations(lRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load transfers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/transfers', form);
      setShowModal(false);
      setForm({ source_location_id: '', dest_location_id: '', item_id: '', quantity: 1 });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create transfer');
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/api/transfers/${id}/status`, { status });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update transfer');
    }
  };

  const statusClass = (s: string) => s.toLowerCase().replace(/\s+/g, '-');

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Internal Transfers</h1>
        <p className="page-subtitle">Move inventory between locations with tracked dispatch and receipt</p>
        <div className="page-header-actions">
          {canManage && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={18} /> New Transfer
            </button>
          )}
          <button className="btn btn-ghost" onClick={fetchData}>
            <RefreshCw size={18} /> Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="paper-card stat-card blue">
          <div className="stat-label">Requested</div>
          <div className="stat-value"><AnimatedNumber value={transfers.filter(t => t.status === 'Requested').length} /></div>
        </div>
        <div className="paper-card stat-card amber">
          <div className="stat-label">Dispatched</div>
          <div className="stat-value"><AnimatedNumber value={transfers.filter(t => t.status === 'Dispatched').length} /></div>
        </div>
        <div className="paper-card stat-card teal">
          <div className="stat-label">Received</div>
          <div className="stat-value"><AnimatedNumber value={transfers.filter(t => t.status === 'Received').length} /></div>
        </div>
        <div className="paper-card stat-card red">
          <div className="stat-label">Total Transfers</div>
          <div className="stat-value"><AnimatedNumber value={transfers.length} /></div>
        </div>
      </div>

      {error && <div className="toast error" onClick={() => setError('')}>{error}</div>}

      <div className="paper-card">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : transfers.length === 0 ? (
          <div className="empty-state">
            <ArrowLeftRight size={48} />
            <div className="empty-state-title">No transfers</div>
            <p>Create an internal transfer to move stock</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transfer ID</th>
                  <th>Route</th>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Status</th>
                  <th>Dispatched</th>
                  <th>Received</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map(t => (
                  <tr key={t.id}>
                    <td><code style={{ background: 'var(--paper-deep)', border: '1px solid var(--line)', padding: '2px 6px', borderRadius: 4, fontSize: 'var(--font-size-xs)' }}>{t.id.slice(0, 8)}</code></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 500 }}>{t.source_location_name}</span>
                        <ArrowRight size={14} style={{ color: 'var(--color-text-muted)' }} />
                        <span style={{ fontWeight: 500 }}>{t.dest_location_name}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{t.item_name}</td>
                    <td style={{ fontWeight: 600 }}>{t.quantity}</td>
                    <td><span className={`status-badge ${statusClass(t.status)}`}>{t.status}</span></td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      {t.dispatched_at ? new Date(t.dispatched_at).toLocaleString() : '—'}
                    </td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      {t.received_at ? new Date(t.received_at).toLocaleString() : '—'}
                    </td>
                    <td>
                      <div className="action-buttons">
                        {canManage && t.status === 'Requested' && (
                          <button className="btn btn-warning btn-sm" onClick={() => updateStatus(t.id, 'Dispatched')}>
                            Dispatch
                          </button>
                        )}
                        {canManage && t.status === 'Dispatched' && (
                          <button className="btn btn-success btn-sm" onClick={() => updateStatus(t.id, 'Received')}>
                            Receive
                          </button>
                        )}
                        {t.status === 'Received' && (
                          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)' }}>✓ Complete</span>
                        )}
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
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Create Internal Transfer"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCreate}>Create</button>
          </>
        }
      >
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Source Location</label>
            <select className="form-select" value={form.source_location_id} onChange={e => setForm(f => ({ ...f, source_location_id: e.target.value }))} required>
              <option value="">Select source...</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Destination Location</label>
            <select className="form-select" value={form.dest_location_id} onChange={e => setForm(f => ({ ...f, dest_location_id: e.target.value }))} required>
              <option value="">Select destination...</option>
              {locations.filter(l => l.id !== form.source_location_id).map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Item</label>
            <select className="form-select" value={form.item_id} onChange={e => setForm(f => ({ ...f, item_id: e.target.value }))} required>
              <option value="">Select item...</option>
              {items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Quantity</label>
            <input className="form-input" type="number" min={1} value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: parseInt(e.target.value) || 1 }))} required />
          </div>
        </form>
      </Modal>
    </>
  );
}
