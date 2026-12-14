import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../api/client';
import AnimatedNumber from '../components/AnimatedNumber';
import Modal from '../components/Modal';
import { Plus, ClipboardList, RefreshCw, AlertTriangle } from 'lucide-react';

interface WOMaterial {
  id: string;
  item_id: string;
  item_name: string | null;
  item_sku: string | null;
  required_qty: number;
  available_qty: number;
  shortage_qty: number;
}

interface WorkOrder {
  id: string;
  location_id: string;
  location_name: string | null;
  location_code: string | null;
  item_id: string;
  item_name: string | null;
  item_sku: string | null;
  required_qty: number;
  assigned_user_id: string;
  assigned_user_name: string | null;
  status: string;
  materials: WOMaterial[];
  created_at: string;
  updated_at: string;
}

interface Item { id: string; name: string; category: string; sku: string; }
interface Location { id: string; name: string; code: string; }
interface User { id: string; full_name: string; role: string; email: string; }

export default function WorkOrdersPage() {
  const { isAdmin } = useAuth();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [expandedWO, setExpandedWO] = useState<string | null>(null);

  const [form, setForm] = useState({
    location_id: '', item_id: '', required_qty: 1, assigned_user_id: '',
    materials: [{ item_id: '', required_qty: 1 }],
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [woRes, itemsRes, locsRes, usersRes] = await Promise.all([
        api.get('/api/work-orders'),
        api.get('/api/inventory/items'),
        api.get('/api/inventory/locations'),
        api.get('/api/auth/users'),
      ]);
      setWorkOrders(woRes.data);
      setItems(itemsRes.data);
      setLocations(locsRes.data);
      setUsers(usersRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load work orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const materials = form.materials.filter(m => m.item_id);
      await api.post('/api/work-orders', { ...form, materials });
      setShowModal(false);
      setForm({ location_id: '', item_id: '', required_qty: 1, assigned_user_id: '', materials: [{ item_id: '', required_qty: 1 }] });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create work order');
    }
  };

  const updateStatus = async (woId: string, newStatus: string) => {
    try {
      await api.patch(`/api/work-orders/${woId}`, { status: newStatus });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update status');
    }
  };

  const addMaterialLine = () => {
    setForm(f => ({ ...f, materials: [...f.materials, { item_id: '', required_qty: 1 }] }));
  };

  const statusClass = (status: string) => status.toLowerCase().replace(/\s+/g, '-');

  const totalShortage = (wo: WorkOrder) => wo.materials.reduce((sum, m) => sum + m.shortage_qty, 0);

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Work Orders</h1>
        <p className="page-subtitle">Manage production work orders and material requirements</p>
        <div className="page-header-actions">
          {isAdmin && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={18} /> Create Work Order
            </button>
          )}
          <button className="btn btn-ghost" onClick={fetchData}>
            <RefreshCw size={18} /> Refresh
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="paper-card stat-card red">
          <div className="stat-label">Total Orders</div>
          <div className="stat-value"><AnimatedNumber value={workOrders.length} /></div>
        </div>
        <div className="paper-card stat-card blue">
          <div className="stat-label">Assigned</div>
          <div className="stat-value"><AnimatedNumber value={workOrders.filter(w => w.status === 'Assigned').length} /></div>
        </div>
        <div className="paper-card stat-card amber">
          <div className="stat-label">In Progress</div>
          <div className="stat-value"><AnimatedNumber value={workOrders.filter(w => w.status === 'In Progress').length} /></div>
        </div>
        <div className="paper-card stat-card teal">
          <div className="stat-label">Completed</div>
          <div className="stat-value"><AnimatedNumber value={workOrders.filter(w => w.status === 'Completed').length} /></div>
        </div>
      </div>

      {error && <div className="toast error" onClick={() => setError('')}>{error}</div>}

      <div className="paper-card">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : workOrders.length === 0 ? (
          <div className="empty-state">
            <ClipboardList size={48} />
            <div className="empty-state-title">No work orders</div>
            <p>Create a work order to get started</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>WO ID</th>
                  <th>Item</th>
                  <th>Location</th>
                  <th>Qty</th>
                  <th>Assigned To</th>
                  <th>Status</th>
                  <th>Shortage</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {workOrders.map(wo => (
                  <React.Fragment key={wo.id}>
                    <tr onClick={() => setExpandedWO(expandedWO === wo.id ? null : wo.id)} style={{ cursor: 'pointer' }}>
                      <td><code style={{ background: 'var(--paper-deep)', border: '1px solid var(--line)', padding: '2px 6px', borderRadius: 4, fontSize: 'var(--font-size-xs)' }}>{wo.id.slice(0, 8)}</code></td>
                      <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{wo.item_name}</td>
                      <td>{wo.location_name}</td>
                      <td style={{ fontWeight: 600 }}>{wo.required_qty}</td>
                      <td>{wo.assigned_user_name}</td>
                      <td><span className={`status-badge ${statusClass(wo.status)}`}>{wo.status}</span></td>
                      <td>
                        {totalShortage(wo) > 0 ? (
                          <span style={{ color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <AlertTriangle size={14} /> {totalShortage(wo)}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-success)' }}>None</span>
                        )}
                      </td>
                      <td>
                        <div className="action-buttons">
                          {isAdmin && wo.status === 'Assigned' && (
                            <button className="btn btn-warning btn-sm" onClick={e => { e.stopPropagation(); updateStatus(wo.id, 'In Progress'); }}>Start</button>
                          )}
                          {isAdmin && wo.status === 'In Progress' && (
                            <button className="btn btn-success btn-sm" onClick={e => { e.stopPropagation(); updateStatus(wo.id, 'Completed'); }}>Complete</button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedWO === wo.id && wo.materials.length > 0 && (
                      <tr>
                        <td colSpan={8} style={{ padding: 'var(--space-4) var(--space-8)', background: 'var(--paper)' }}>
                          <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: 'var(--space-3)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)' }}>
                            Material Requirements
                          </div>
                          <table className="data-table" style={{ fontSize: 'var(--font-size-sm)' }}>
                            <thead>
                              <tr><th>Material</th><th>SKU</th><th>Required</th><th>Available</th><th>Shortage</th></tr>
                            </thead>
                            <tbody>
                              {wo.materials.map(m => (
                                <tr key={m.id}>
                                  <td>{m.item_name}</td>
                                  <td><code>{m.item_sku}</code></td>
                                  <td>{m.required_qty}</td>
                                  <td>{m.available_qty}</td>
                                  <td style={{ color: m.shortage_qty > 0 ? 'var(--color-warning)' : 'var(--color-success)', fontWeight: 600 }}>
                                    {m.shortage_qty > 0 ? m.shortage_qty : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Create Work Order"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCreate}>Create</button>
          </>
        }
      >
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Product Item</label>
            <select className="form-select" value={form.item_id} onChange={e => setForm(f => ({ ...f, item_id: e.target.value }))} required>
              <option value="">Select item...</option>
              {items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Location</label>
            <select className="form-select" value={form.location_id} onChange={e => setForm(f => ({ ...f, location_id: e.target.value }))} required>
              <option value="">Select location...</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Required Quantity</label>
            <input className="form-input" type="number" min={1} value={form.required_qty} onChange={e => setForm(f => ({ ...f, required_qty: parseInt(e.target.value) || 1 }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Assign To</label>
            <select className="form-select" value={form.assigned_user_id} onChange={e => setForm(f => ({ ...f, assigned_user_id: e.target.value }))} required>
              <option value="">Select user...</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>)}
            </select>
          </div>

          <div style={{ borderTop: '1.5px dashed var(--line)', paddingTop: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <label className="form-label" style={{ margin: 0 }}>Materials (BOM)</label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addMaterialLine}>+ Add Material</button>
            </div>
            {form.materials.map((mat, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
                <select className="form-select" style={{ flex: 2 }} value={mat.item_id} onChange={e => {
                  const mats = [...form.materials]; mats[idx].item_id = e.target.value; setForm(f => ({ ...f, materials: mats }));
                }}>
                  <option value="">Select material...</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                <input className="form-input" style={{ flex: 1 }} type="number" min={1} value={mat.required_qty} onChange={e => {
                  const mats = [...form.materials]; mats[idx].required_qty = parseInt(e.target.value) || 1; setForm(f => ({ ...f, materials: mats }));
                }} />
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </>
  );
}
