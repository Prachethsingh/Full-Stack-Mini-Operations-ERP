import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../api/client';
import AnimatedNumber from '../components/AnimatedNumber';
import Modal from '../components/Modal';
import { Plus, Package, RefreshCw } from 'lucide-react';

interface InventoryRecord {
  id: string;
  item_id: string;
  location_id: string;
  batch: string;
  physical_qty: number;
  reserved_qty: number;
  available_qty: number;
  item_name: string | null;
  item_sku: string | null;
  item_category: string | null;
  location_name: string | null;
  location_code: string | null;
}

interface Item { id: string; name: string; category: string; sku: string; }
interface Location { id: string; name: string; code: string; }

export default function InventoryPage() {
  const { isAdmin, isOperations } = useAuth();
  const canManage = isAdmin || isOperations;

  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    item_id: '', location_id: '', batch: 'DEFAULT', physical_qty: 0, reserved_qty: 0,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [invRes, itemsRes, locsRes] = await Promise.all([
        api.get('/api/inventory'),
        api.get('/api/inventory/items'),
        api.get('/api/inventory/locations'),
      ]);
      setInventory(invRes.data);
      setItems(itemsRes.data);
      setLocations(locsRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/inventory', formData);
      setShowModal(false);
      setFormData({ item_id: '', location_id: '', batch: 'DEFAULT', physical_qty: 0, reserved_qty: 0 });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create inventory record');
    }
  };

  // Compute stats
  const totalPhysical = inventory.reduce((sum, i) => sum + i.physical_qty, 0);
  const totalReserved = inventory.reduce((sum, i) => sum + i.reserved_qty, 0);
  const totalAvailable = inventory.reduce((sum, i) => sum + i.available_qty, 0);
  const uniqueItems = new Set(inventory.map(i => i.item_id)).size;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Inventory Management</h1>
        <p className="page-subtitle">Track stock levels across all locations and batches</p>
        <div className="page-header-actions">
          {canManage && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={18} /> Add Inventory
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
          <div className="stat-label">Total Physical</div>
          <div className="stat-value"><AnimatedNumber value={totalPhysical} /></div>
        </div>
        <div className="paper-card stat-card teal">
          <div className="stat-label">Available</div>
          <div className="stat-value"><AnimatedNumber value={totalAvailable} /></div>
        </div>
        <div className="paper-card stat-card amber">
          <div className="stat-label">Reserved</div>
          <div className="stat-value"><AnimatedNumber value={totalReserved} /></div>
        </div>
        <div className="paper-card stat-card blue">
          <div className="stat-label">Unique Items</div>
          <div className="stat-value"><AnimatedNumber value={uniqueItems} /></div>
        </div>
      </div>

      {error && <div className="toast error" onClick={() => setError('')}>{error}</div>}

      {/* Data Table */}
      <div className="paper-card">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : inventory.length === 0 ? (
          <div className="empty-state">
            <Package size={48} />
            <div className="empty-state-title">No inventory records</div>
            <p>Add inventory to get started</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Batch</th>
                  <th>Physical</th>
                  <th>Reserved</th>
                  <th>Available</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map(inv => (
                  <tr key={inv.id}>
                    <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{inv.item_name}</td>
                    <td><code style={{ background: 'var(--paper-deep)', border: '1px solid var(--line)', padding: '2px 6px', borderRadius: 4, fontSize: 'var(--font-size-xs)' }}>{inv.item_sku}</code></td>
                    <td>{inv.item_category}</td>
                    <td>
                      <span style={{ fontWeight: 500 }}>{inv.location_name}</span>
                      <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)', marginLeft: 4 }}>({inv.location_code})</span>
                    </td>
                    <td>{inv.batch}</td>
                    <td style={{ fontWeight: 600 }}>{inv.physical_qty}</td>
                    <td style={{ color: inv.reserved_qty > 0 ? 'var(--color-warning)' : undefined }}>{inv.reserved_qty}</td>
                    <td style={{ fontWeight: 700, color: inv.available_qty > 0 ? 'var(--color-success)' : 'var(--color-error)' }}>
                      {inv.available_qty}
                    </td>
                  </tr>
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
        title="Add Inventory Record"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCreate}>Create</button>
          </>
        }
      >
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Item</label>
            <select className="form-select" value={formData.item_id} onChange={e => setFormData(f => ({ ...f, item_id: e.target.value }))} required>
              <option value="">Select item...</option>
              {items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Location</label>
            <select className="form-select" value={formData.location_id} onChange={e => setFormData(f => ({ ...f, location_id: e.target.value }))} required>
              <option value="">Select location...</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Batch</label>
            <input className="form-input" value={formData.batch} onChange={e => setFormData(f => ({ ...f, batch: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Physical Quantity</label>
            <input className="form-input" type="number" min={0} value={formData.physical_qty} onChange={e => setFormData(f => ({ ...f, physical_qty: parseInt(e.target.value) || 0 }))} required />
          </div>
        </form>
      </Modal>
    </>
  );
}
