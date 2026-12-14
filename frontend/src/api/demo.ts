import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';

/**
 * Demo mode — an in-memory stand-in for the FastAPI backend so the frontend
 * can be deployed standalone (e.g. Vercel) as a clickable live demo.
 *
 * Active ONLY when built with VITE_DEMO_MODE=true. In normal builds the
 * adapter below is never attached and requests go to the real backend
 * exactly as before.
 *
 * The store is seeded with realistic sample data and every mutation
 * (create / status change / cancel) updates it, so the full
 * Inventory → Work Order → Transfer → Customer Order flow works end to end.
 * Data resets on page reload — that is expected for a demo.
 */

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

/* ── Seed data ─────────────────────────────────────────────────────────── */

interface Item { id: string; name: string; category: string; sku: string }
interface Location { id: string; name: string; code: string }
interface User { id: string; full_name: string; role: string; email: string }
interface InventoryRecord {
  id: string; item_id: string; location_id: string; batch: string;
  physical_qty: number; reserved_qty: number;
}
interface WOMaterial { id: string; item_id: string; required_qty: number }
interface WorkOrder {
  id: string; location_id: string; item_id: string; required_qty: number;
  assigned_user_id: string; status: string; materials: WOMaterial[];
  created_at: string; updated_at: string;
}
interface Transfer {
  id: string; source_location_id: string; dest_location_id: string;
  item_id: string; quantity: number; status: string;
  created_at: string; dispatched_at: string | null; received_at: string | null;
}
interface OrderLine {
  id: string; item_id: string; location_id: string; quantity: number; reserved: boolean;
}
interface CustomerOrder {
  id: string; customer_name: string; created_by: string; status: string;
  lines: OrderLine[]; created_at: string; updated_at: string;
}

const items: Item[] = [
  { id: 'item-1', name: 'Steel Rod 12mm', category: 'Raw Material', sku: 'STL-12' },
  { id: 'item-2', name: 'Copper Wire Coil', category: 'Electrical', sku: 'CU-WC-50' },
  { id: 'item-3', name: 'Ball Bearing 6204', category: 'Components', sku: 'BRG-6204' },
  { id: 'item-4', name: 'PVC Pipe 2 inch', category: 'Plumbing', sku: 'PVC-2' },
  { id: 'item-5', name: 'Motor 1HP Single Phase', category: 'Electrical', sku: 'MTR-1HP' },
  { id: 'item-6', name: 'Packaging Box Large', category: 'Packaging', sku: 'BOX-L' },
  { id: 'item-7', name: 'Aluminium Sheet 3mm', category: 'Raw Material', sku: 'ALU-3' },
  { id: 'item-8', name: 'Hydraulic Hose 1/2 inch', category: 'Components', sku: 'HYD-12' },
];

const locations: Location[] = [
  { id: 'loc-1', name: 'Main Warehouse', code: 'WH-01' },
  { id: 'loc-2', name: 'Assembly Bay', code: 'AB-03' },
  { id: 'loc-3', name: 'North Depot', code: 'ND-02' },
  { id: 'loc-4', name: 'South Store', code: 'SS-04' },
];

const users: User[] = [
  { id: 'user-1', full_name: 'Pracheth Singh', role: 'admin', email: 'admin@erp.local' },
  { id: 'user-2', full_name: 'Ravi Kumar', role: 'operations', email: 'ops@erp.local' },
  { id: 'user-3', full_name: 'Anitha Rao', role: 'sales', email: 'sales@erp.local' },
  { id: 'user-4', full_name: 'Mohammed Faiz', role: 'operations', email: 'faiz@erp.local' },
];

const inventory: InventoryRecord[] = [
  { id: 'inv-1', item_id: 'item-1', location_id: 'loc-1', batch: 'B-2401', physical_qty: 1240, reserved_qty: 300 },
  { id: 'inv-2', item_id: 'item-2', location_id: 'loc-1', batch: 'B-2402', physical_qty: 486, reserved_qty: 120 },
  { id: 'inv-3', item_id: 'item-3', location_id: 'loc-2', batch: 'B-1187', physical_qty: 2150, reserved_qty: 640 },
  { id: 'inv-4', item_id: 'item-4', location_id: 'loc-3', batch: 'B-0930', physical_qty: 760, reserved_qty: 0 },
  { id: 'inv-5', item_id: 'item-5', location_id: 'loc-1', batch: 'B-2210', physical_qty: 94, reserved_qty: 38 },
  { id: 'inv-6', item_id: 'item-6', location_id: 'loc-3', batch: 'B-2405', physical_qty: 3200, reserved_qty: 850 },
  { id: 'inv-7', item_id: 'item-3', location_id: 'loc-1', batch: 'B-1204', physical_qty: 980, reserved_qty: 150 },
  { id: 'inv-8', item_id: 'item-7', location_id: 'loc-1', batch: 'B-2318', physical_qty: 640, reserved_qty: 200 },
  { id: 'inv-9', item_id: 'item-8', location_id: 'loc-4', batch: 'B-0771', physical_qty: 360, reserved_qty: 45 },
];

const daysAgo = (days: number, hours = 0) =>
  new Date(Date.now() - days * 86400000 - hours * 3600000).toISOString();

const workOrders: WorkOrder[] = [
  {
    id: 'wo-1', location_id: 'loc-2', item_id: 'item-5', required_qty: 40,
    assigned_user_id: 'user-2', status: 'In Progress',
    materials: [
      { id: 'wom-1', item_id: 'item-2', required_qty: 120 },
      { id: 'wom-2', item_id: 'item-3', required_qty: 80 },
    ],
    created_at: daysAgo(3), updated_at: daysAgo(1),
  },
  {
    id: 'wo-2', location_id: 'loc-2', item_id: 'item-3', required_qty: 500,
    assigned_user_id: 'user-4', status: 'Assigned',
    materials: [
      { id: 'wom-3', item_id: 'item-1', required_qty: 900 },
      { id: 'wom-4', item_id: 'item-6', required_qty: 500 },
    ],
    created_at: daysAgo(2), updated_at: daysAgo(2),
  },
  {
    id: 'wo-3', location_id: 'loc-1', item_id: 'item-7', required_qty: 200,
    assigned_user_id: 'user-2', status: 'Completed',
    materials: [{ id: 'wom-5', item_id: 'item-7', required_qty: 210 }],
    created_at: daysAgo(6), updated_at: daysAgo(4),
  },
  {
    id: 'wo-4', location_id: 'loc-2', item_id: 'item-8', required_qty: 150,
    assigned_user_id: 'user-4', status: 'In Progress',
    materials: [
      { id: 'wom-6', item_id: 'item-8', required_qty: 150 },
      { id: 'wom-7', item_id: 'item-6', required_qty: 150 },
    ],
    created_at: daysAgo(1), updated_at: daysAgo(0, 5),
  },
  {
    id: 'wo-5', location_id: 'loc-3', item_id: 'item-4', required_qty: 300,
    assigned_user_id: 'user-2', status: 'Assigned',
    materials: [{ id: 'wom-8', item_id: 'item-4', required_qty: 320 }],
    created_at: daysAgo(0, 8), updated_at: daysAgo(0, 8),
  },
  {
    id: 'wo-6', location_id: 'loc-1', item_id: 'item-1', required_qty: 800,
    assigned_user_id: 'user-4', status: 'Completed',
    materials: [{ id: 'wom-9', item_id: 'item-1', required_qty: 820 }],
    created_at: daysAgo(9), updated_at: daysAgo(7),
  },
];

const transfers: Transfer[] = [
  {
    id: 'tr-1', source_location_id: 'loc-1', dest_location_id: 'loc-2',
    item_id: 'item-3', quantity: 400, status: 'Dispatched',
    created_at: daysAgo(1), dispatched_at: daysAgo(0, 6), received_at: null,
  },
  {
    id: 'tr-2', source_location_id: 'loc-3', dest_location_id: 'loc-1',
    item_id: 'item-6', quantity: 1000, status: 'Requested',
    created_at: daysAgo(0, 4), dispatched_at: null, received_at: null,
  },
  {
    id: 'tr-3', source_location_id: 'loc-1', dest_location_id: 'loc-3',
    item_id: 'item-1', quantity: 300, status: 'Received',
    created_at: daysAgo(4), dispatched_at: daysAgo(3), received_at: daysAgo(2),
  },
  {
    id: 'tr-4', source_location_id: 'loc-4', dest_location_id: 'loc-2',
    item_id: 'item-8', quantity: 120, status: 'Requested',
    created_at: daysAgo(0, 2), dispatched_at: null, received_at: null,
  },
  {
    id: 'tr-5', source_location_id: 'loc-1', dest_location_id: 'loc-4',
    item_id: 'item-5', quantity: 25, status: 'Dispatched',
    created_at: daysAgo(2), dispatched_at: daysAgo(1), received_at: null,
  },
  {
    id: 'tr-6', source_location_id: 'loc-3', dest_location_id: 'loc-2',
    item_id: 'item-4', quantity: 200, status: 'Received',
    created_at: daysAgo(7), dispatched_at: daysAgo(6), received_at: daysAgo(5),
  },
];

const orders: CustomerOrder[] = [
  {
    id: 'ord-1', customer_name: 'Sharma Constructions, Bengaluru', created_by: 'user-3',
    status: 'Confirmed',
    lines: [
      { id: 'ol-1', item_id: 'item-1', location_id: 'loc-1', quantity: 300, reserved: true },
      { id: 'ol-2', item_id: 'item-4', location_id: 'loc-3', quantity: 150, reserved: true },
    ],
    created_at: daysAgo(2), updated_at: daysAgo(2),
  },
  {
    id: 'ord-2', customer_name: 'Kaveri Electricals, Mysuru', created_by: 'user-3',
    status: 'Confirmed',
    lines: [
      { id: 'ol-3', item_id: 'item-2', location_id: 'loc-1', quantity: 120, reserved: true },
      { id: 'ol-4', item_id: 'item-5', location_id: 'loc-1', quantity: 38, reserved: true },
    ],
    created_at: daysAgo(1), updated_at: daysAgo(1),
  },
  {
    id: 'ord-3', customer_name: 'Deccan Auto Parts, Hubballi', created_by: 'user-3',
    status: 'Pending',
    lines: [
      { id: 'ol-5', item_id: 'item-3', location_id: 'loc-2', quantity: 640, reserved: true },
      { id: 'ol-6', item_id: 'item-8', location_id: 'loc-4', quantity: 45, reserved: true },
    ],
    created_at: daysAgo(0, 7), updated_at: daysAgo(0, 7),
  },
  {
    id: 'ord-4', customer_name: 'Sri Lakshmi Traders, Tumakuru', created_by: 'user-1',
    status: 'Confirmed',
    lines: [
      { id: 'ol-7', item_id: 'item-6', location_id: 'loc-3', quantity: 850, reserved: true },
    ],
    created_at: daysAgo(3), updated_at: daysAgo(3),
  },
  {
    id: 'ord-5', customer_name: 'Metro Buildwell, Bengaluru', created_by: 'user-3',
    status: 'Pending',
    lines: [
      { id: 'ol-8', item_id: 'item-7', location_id: 'loc-1', quantity: 200, reserved: true },
    ],
    created_at: daysAgo(0, 3), updated_at: daysAgo(0, 3),
  },
  {
    id: 'ord-6', customer_name: 'Apex Interiors, Mangaluru', created_by: 'user-3',
    status: 'Cancelled',
    lines: [
      { id: 'ol-9', item_id: 'item-4', location_id: 'loc-3', quantity: 90, reserved: false },
    ],
    created_at: daysAgo(5), updated_at: daysAgo(4),
  },
];

/* ── Enrichment helpers (join names the pages expect) ──────────────────── */

const itemById = (id: string) => items.find(i => i.id === id);
const locationById = (id: string) => locations.find(l => l.id === id);
const userById = (id: string) => users.find(u => u.id === id);

const availableForItem = (itemId: string) =>
  inventory
    .filter(r => r.item_id === itemId)
    .reduce((sum, r) => sum + (r.physical_qty - r.reserved_qty), 0);

const enrichInventory = (r: InventoryRecord) => ({
  ...r,
  available_qty: r.physical_qty - r.reserved_qty,
  item_name: itemById(r.item_id)?.name ?? null,
  item_sku: itemById(r.item_id)?.sku ?? null,
  item_category: itemById(r.item_id)?.category ?? null,
  location_name: locationById(r.location_id)?.name ?? null,
  location_code: locationById(r.location_id)?.code ?? null,
});

const enrichWorkOrder = (wo: WorkOrder) => ({
  ...wo,
  location_name: locationById(wo.location_id)?.name ?? null,
  location_code: locationById(wo.location_id)?.code ?? null,
  item_name: itemById(wo.item_id)?.name ?? null,
  item_sku: itemById(wo.item_id)?.sku ?? null,
  assigned_user_name: userById(wo.assigned_user_id)?.full_name ?? null,
  materials: wo.materials.map(m => {
    const available = availableForItem(m.item_id);
    return {
      ...m,
      item_name: itemById(m.item_id)?.name ?? null,
      item_sku: itemById(m.item_id)?.sku ?? null,
      available_qty: available,
      shortage_qty: Math.max(0, m.required_qty - available),
    };
  }),
});

const enrichTransfer = (t: Transfer) => ({
  ...t,
  source_location_name: locationById(t.source_location_id)?.name ?? null,
  source_location_code: locationById(t.source_location_id)?.code ?? null,
  dest_location_name: locationById(t.dest_location_id)?.name ?? null,
  dest_location_code: locationById(t.dest_location_id)?.code ?? null,
  item_name: itemById(t.item_id)?.name ?? null,
  item_sku: itemById(t.item_id)?.sku ?? null,
});

const enrichOrder = (o: CustomerOrder) => ({
  ...o,
  created_by_name: userById(o.created_by)?.full_name ?? null,
  lines: o.lines.map(l => ({
    ...l,
    item_name: itemById(l.item_id)?.name ?? null,
    item_sku: itemById(l.item_id)?.sku ?? null,
    location_name: locationById(l.location_id)?.name ?? null,
  })),
});

let seq = 1000;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/* ── Request routing ───────────────────────────────────────────────────── */

interface DemoResult { status: number; data: unknown }

function route(method: string, path: string, body: any): DemoResult {
  const ok = (data: unknown, status = 200): DemoResult => ({ status, data });
  const notFound = (what: string): DemoResult => ({ status: 404, data: { detail: `${what} not found` } });

  // Auth — accept the demo presets, and anything else, so visitors never
  // hit a wall. Role follows the email prefix like the seeded accounts.
  if (method === 'post' && path === '/api/auth/login') {
    const email = String(body?.email || 'admin@erp.local').toLowerCase();
    const user =
      users.find(u => u.email === email) ||
      (email.startsWith('ops')
        ? users[1]
        : email.startsWith('sales')
          ? users[2]
          : users[0]);
    return ok({ access_token: 'demo-token', token_type: 'bearer', user });
  }
  if (method === 'get' && path === '/api/auth/users') return ok(users);

  // Inventory
  if (method === 'get' && path === '/api/inventory') return ok(inventory.map(enrichInventory));
  if (method === 'get' && path === '/api/inventory/items') return ok(items);
  if (method === 'get' && path === '/api/inventory/locations') return ok(locations);
  if (method === 'post' && path === '/api/inventory') {
    const record: InventoryRecord = {
      id: nextId('inv'),
      item_id: body.item_id,
      location_id: body.location_id,
      batch: body.batch || 'DEFAULT',
      physical_qty: Number(body.physical_qty) || 0,
      reserved_qty: Number(body.reserved_qty) || 0,
    };
    inventory.unshift(record);
    return ok(enrichInventory(record), 201);
  }

  // Work orders
  if (method === 'get' && path === '/api/work-orders') return ok(workOrders.map(enrichWorkOrder));
  if (method === 'post' && path === '/api/work-orders') {
    const now = new Date().toISOString();
    const wo: WorkOrder = {
      id: nextId('wo'),
      location_id: body.location_id,
      item_id: body.item_id,
      required_qty: Number(body.required_qty) || 1,
      assigned_user_id: body.assigned_user_id || users[0].id,
      status: 'Assigned',
      materials: (body.materials || []).map((m: any) => ({
        id: nextId('wom'),
        item_id: m.item_id,
        required_qty: Number(m.required_qty) || 1,
      })),
      created_at: now,
      updated_at: now,
    };
    workOrders.unshift(wo);
    return ok(enrichWorkOrder(wo), 201);
  }
  const woMatch = path.match(/^\/api\/work-orders\/([^/]+)$/);
  if (method === 'patch' && woMatch) {
    const wo = workOrders.find(w => w.id === woMatch[1]);
    if (!wo) return notFound('Work order');
    if (body?.status) wo.status = body.status;
    wo.updated_at = new Date().toISOString();
    return ok(enrichWorkOrder(wo));
  }

  // Transfers
  if (method === 'get' && path === '/api/transfers') return ok(transfers.map(enrichTransfer));
  if (method === 'post' && path === '/api/transfers') {
    const t: Transfer = {
      id: nextId('tr'),
      source_location_id: body.source_location_id,
      dest_location_id: body.dest_location_id,
      item_id: body.item_id,
      quantity: Number(body.quantity) || 1,
      status: 'Requested',
      created_at: new Date().toISOString(),
      dispatched_at: null,
      received_at: null,
    };
    transfers.unshift(t);
    return ok(enrichTransfer(t), 201);
  }
  const trMatch = path.match(/^\/api\/transfers\/([^/]+)\/status$/);
  if (method === 'patch' && trMatch) {
    const t = transfers.find(x => x.id === trMatch[1]);
    if (!t) return notFound('Transfer');
    const now = new Date().toISOString();
    t.status = body?.status || t.status;
    if (t.status === 'Dispatched') t.dispatched_at = now;
    if (t.status === 'Received') {
      t.received_at = now;
      // Move the stock so Inventory reflects the receipt.
      const source = inventory.find(
        r => r.item_id === t.item_id && r.location_id === t.source_location_id
      );
      if (source) source.physical_qty = Math.max(0, source.physical_qty - t.quantity);
      const dest = inventory.find(
        r => r.item_id === t.item_id && r.location_id === t.dest_location_id
      );
      if (dest) {
        dest.physical_qty += t.quantity;
      } else {
        inventory.unshift({
          id: nextId('inv'), item_id: t.item_id, location_id: t.dest_location_id,
          batch: 'TR-IN', physical_qty: t.quantity, reserved_qty: 0,
        });
      }
    }
    return ok(enrichTransfer(t));
  }

  // Customer orders
  if (method === 'get' && path === '/api/orders') return ok(orders.map(enrichOrder));
  if (method === 'post' && path === '/api/orders') {
    const now = new Date().toISOString();
    let allReserved = true;
    const lines: OrderLine[] = (body.lines || []).map((l: any) => {
      const qty = Number(l.quantity) || 1;
      const record = inventory.find(
        r => r.item_id === l.item_id && r.location_id === l.location_id
      );
      const canReserve = !!record && record.physical_qty - record.reserved_qty >= qty;
      if (canReserve && record) record.reserved_qty += qty;
      if (!canReserve) allReserved = false;
      return {
        id: nextId('ol'), item_id: l.item_id, location_id: l.location_id,
        quantity: qty, reserved: canReserve,
      };
    });
    const order: CustomerOrder = {
      id: nextId('ord'),
      customer_name: body.customer_name || 'Walk-in customer',
      created_by: users[2].id,
      status: allReserved ? 'Confirmed' : 'Pending',
      lines,
      created_at: now,
      updated_at: now,
    };
    orders.unshift(order);
    return ok(enrichOrder(order), 201);
  }
  const cancelMatch = path.match(/^\/api\/orders\/([^/]+)\/cancel$/);
  if (method === 'patch' && cancelMatch) {
    const order = orders.find(o => o.id === cancelMatch[1]);
    if (!order) return notFound('Order');
    if (order.status !== 'Cancelled') {
      // Release reservations back to available stock.
      order.lines.forEach(l => {
        if (!l.reserved) return;
        const record = inventory.find(
          r => r.item_id === l.item_id && r.location_id === l.location_id
        );
        if (record) record.reserved_qty = Math.max(0, record.reserved_qty - l.quantity);
        l.reserved = false;
      });
      order.status = 'Cancelled';
      order.updated_at = new Date().toISOString();
    }
    return ok(enrichOrder(order));
  }

  return notFound('Route');
}

/* ── Axios adapter ─────────────────────────────────────────────────────── */

export const demoAdapter: AxiosAdapter = (config: InternalAxiosRequestConfig) =>
  new Promise<AxiosResponse>((resolve, reject) => {
    const method = (config.method || 'get').toLowerCase();
    const rawUrl = config.url || '';
    const path = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    let body: any = undefined;
    if (config.data) {
      try {
        body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      } catch {
        body = undefined;
      }
    }

    // Small delay so loading states behave like a real network call.
    setTimeout(() => {
      const { status, data } = route(method, path, body);
      const response: AxiosResponse = {
        data,
        status,
        statusText: status === 201 ? 'Created' : status === 404 ? 'Not Found' : 'OK',
        headers: {},
        config,
      };
      const validate = config.validateStatus || ((s: number) => s >= 200 && s < 300);
      if (validate(status)) {
        resolve(response);
      } else {
        reject(
          new AxiosError(
            `Request failed with status code ${status}`,
            String(status),
            config,
            undefined,
            response
          )
        );
      }
    }, 220);
  });
