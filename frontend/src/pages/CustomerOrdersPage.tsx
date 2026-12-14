import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../api/client';
import AnimatedNumber from '../components/AnimatedNumber';
import Modal from '../components/Modal';
import { Plus, ShoppingCart, RefreshCw, XCircle } from 'lucide-react';

interface OrderLine {
  id: string;
  item_id: string;
  item_name: string | null;
  item_sku: string | null;
  location_id: string;
  location_name: string | null;
  quantity: number;
  reserved: boolean;
}

interface CustomerOrder {
  id: string;
  customer_name: string;
  created_by: string;
  created_by_name: string | null;
  status: string;
  lines: OrderLine[];
  created_at: string;
  updated_at: string;
}

interface Item { id: string; name: string; sku: string; }
interface Location { id: string; name: string; code: string; }

export default function CustomerOrdersPage() {
  const { isSales, isAdmin } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const [form, setForm] = useState({
    customer_name: '',
    lines: [{ item_id: '', location_id: '', quantity: 1 }],
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [oRes, iRes, lRes] = await Promise.all([
        api.get('/api/orders'),
        api.get('/api/inventory/items'),
        api.get('/api/inventory/locations'),
      ]);
      setOrders(oRes.data);
      setItems(iRes.data);
      setLocations(lRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const lines = form.lines.filter(l => l.item_id && l.location_id);
      await api.post('/api/orders', { customer_name: form.customer_name, lines });
      setShowModal(false);
      setForm({ customer_name: '', lines: [{ item_id: '', location_id: '', quantity: 1 }] });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create order');
    }
  };

  const cancelOrder = async (id: string) => {
    try {
      await api.patch(`/api/orders/${id}/cancel`);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to cancel order');
    }
  };

  const addLine = () => {
    setForm(f => ({ ...f, lines: [...f.lines, { item_id: '', location_id: '', quantity: 1 }] }));
  };

  const statusClass = (s: string) => s.toLowerCase().replace(/\s+/g, '-');

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Customer Orders</h1>
        <p className="page-subtitle">Create orders and reserve inventory for customers</p>
        <div className="page-header-actions">
          {isSales && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={18} /> New Order
            </button>
          )}
          <button className="btn btn-ghost" onClick={fetchData}>
            <RefreshCw size={18} /> Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="paper-card stat-card red">
          <div className="stat-label">Total Orders</div>
          <div className="stat-value"><AnimatedNumber value={orders.length} /></div>
        </div>
        <div className="paper-card stat-card teal">
          <div className="stat-label">Confirmed</div>
          <div className="stat-value"><AnimatedNumber value={orders.filter(o => o.status === 'Confirmed').length} /></div>
        </div>
        <div className="paper-card stat-card blue">
          <div className="stat-label">Pending</div>
          <div className="stat-value"><AnimatedNumber value={orders.filter(o => o.status === 'Pending').length} /></div>
        </div>
        <div className="paper-card stat-card amber">
          <div className="stat-label">Cancelled</div>
          <div className="stat-value"><AnimatedNumber value={orders.filter(o => o.status === 'Cancelled').length} /></div>
        </div>
      </div>

      {error && <div className="toast error" onClick={() => setError('')}>{error}</div>}

      <div className="paper-card">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <ShoppingCart size={48} />
            <div className="empty-state-title">No orders yet</div>
            <p>Create a customer order to reserve stock</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Created By</th>
                  <th>Lines</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <React.Fragment key={order.id}>
                    <tr onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)} style={{ cursor: 'pointer' }}>
                      <td><code style={{ background: 'var(--paper-deep)', border: '1px solid var(--line)', padding: '2px 6px', borderRadius: 4, fontSize: 'var(--font-size-xs)' }}>{order.id.slice(0, 8)}</code></td>
                      <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{order.customer_name}</td>
                      <td>{order.created_by_name}</td>
                      <td>{order.lines.length} item{order.lines.length !== 1 ? 's' : ''}</td>
                      <td><span className={`status-badge ${statusClass(order.status)}`}>{order.status}</span></td>
                      <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        {new Date(order.created_at).toLocaleString()}
                      </td>
                      <td>
                        {(isSales || isAdmin) && order.status === 'Confirmed' && (
                          <button className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); cancelOrder(order.id); }}>
                            <XCircle size={14} /> Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                    {expandedOrder === order.id && (
                      <tr>
                        <td colSpan={7} style={{ padding: 'var(--space-4) var(--space-8)', background: 'var(--paper)' }}>
                          <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: 'var(--space-3)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)' }}>
                            Order Lines
                          </div>
                          <table className="data-table" style={{ fontSize: 'var(--font-size-sm)' }}>
                            <thead>
                              <tr><th>Item</th><th>SKU</th><th>Location</th><th>Quantity</th><th>Reserved</th></tr>
                            </thead>
                            <tbody>
                              {order.lines.map(line => (
                                <tr key={line.id}>
                                  <td>{line.item_name}</td>
                                  <td><code>{line.item_sku}</code></td>
                                  <td>{line.location_name}</td>
                                  <td>{line.quantity}</td>
                                  <td>
                                    {line.reserved ? (
                                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>✓ Yes</span>
                                    ) : (
                                      <span style={{ color: 'var(--color-text-muted)' }}>No</span>
                                    )}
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

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Create Customer Order"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCreate}>Create & Reserve</button>
          </>
        }
      >
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Customer Name</label>
            <input className="form-input" value={form.customer_name} onChange={e => setForm(f => ({ ...f, customer_name: e.target.value }))} placeholder="Enter customer name" required />
          </div>

          <div style={{ borderTop: '1.5px dashed var(--line)', paddingTop: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <label className="form-label" style={{ margin: 0 }}>Order Lines</label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addLine}>+ Add Line</button>
            </div>
            {form.lines.map((line, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
                <select className="form-select" style={{ flex: 2, minWidth: 140 }} value={line.item_id} onChange={e => {
                  const lines = [...form.lines]; lines[idx].item_id = e.target.value; setForm(f => ({ ...f, lines }));
                }}>
                  <option value="">Item...</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                <select className="form-select" style={{ flex: 2, minWidth: 140 }} value={line.location_id} onChange={e => {
                  const lines = [...form.lines]; lines[idx].location_id = e.target.value; setForm(f => ({ ...f, lines }));
                }}>
                  <option value="">Location...</option>
                  {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <input className="form-input" style={{ flex: 1, minWidth: 70 }} type="number" min={1} value={line.quantity} onChange={e => {
                  const lines = [...form.lines]; lines[idx].quantity = parseInt(e.target.value) || 1; setForm(f => ({ ...f, lines }));
                }} />
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </>
  );
}
