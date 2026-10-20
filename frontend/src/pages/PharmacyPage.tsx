import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Pill, Plus, Search, AlertCircle, ShoppingCart, RefreshCw, Layers } from 'lucide-react';

export const PharmacyPage: React.FC = () => {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'catalogue' | 'batches'>('catalogue');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // New Medicine Modal
  const [isAddMedOpen, setIsAddMedOpen] = useState<boolean>(false);
  const [newMed, setNewMed] = useState({
    brand_name: '',
    generic_name: '',
    dosage_form: 'Tablet',
    strength: '500mg',
    manufacturer: 'Cipla Ltd',
    hsn_code: '3004',
    reorder_threshold: 50
  });

  // Receive Stock Modal
  const [isReceiveStockOpen, setIsReceiveStockOpen] = useState<boolean>(false);
  const [newBatch, setNewBatch] = useState({
    medicine_id: '',
    batch_number: '',
    expiry_date: '',
    cost_price: 15.0,
    mrp: 25.0,
    quantity_received: 100,
    supplier_id: ''
  });

  // Dispense Modal
  const [isDispenseOpen, setIsDispenseOpen] = useState<boolean>(false);
  const [dispenseBatch, setDispenseBatch] = useState<any | null>(null);
  const [dispenseQuantity, setDispenseQuantity] = useState<number>(10);
  const [dispenseResult, setDispenseResult] = useState<any | null>(null);

  const fetchPharmacy = async () => {
    setLoading(true);
    try {
      const [medsRes, batchesRes, supRes] = await Promise.all([
        api.get('/pharmacy/medicines', { params: { search: search || undefined } }),
        api.get('/pharmacy/batches'),
        api.get('/pharmacy/suppliers')
      ]);
      setMedicines(medsRes.data);
      setBatches(batchesRes.data);
      setSuppliers(supRes.data);
    } catch (err) {
      console.error('Failed to load pharmacy data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPharmacy();
  }, []);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/pharmacy/medicines', newMed);
      setIsAddMedOpen(false);
      setNewMed({
        brand_name: '',
        generic_name: '',
        dosage_form: 'Tablet',
        strength: '500mg',
        manufacturer: '',
        hsn_code: '',
        reorder_threshold: 50
      });
      fetchPharmacy();
    } catch (err) {
      alert('Failed to add medicine to catalogue.');
    }
  };

  const handleReceiveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatch.medicine_id || !newBatch.batch_number || !newBatch.expiry_date) return;

    try {
      await api.post('/pharmacy/batches', newBatch);
      setIsReceiveStockOpen(false);
      fetchPharmacy();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to receive stock batch.');
    }
  };

  const handleDispense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispenseBatch) return;

    try {
      const res = await api.post('/pharmacy/dispense', {
        batch_id: dispenseBatch.id,
        quantity: dispenseQuantity
      });
      setDispenseResult(res.data);
      fetchPharmacy();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Dispensing failed.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Pill size={24} color="#0d9488" /> Pharmacy & Inventory Management
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Medicine catalogue, batch expiry alerts, stock receipts, and dispensing
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button className="btn btn-secondary" onClick={() => setIsReceiveStockOpen(true)}>
            <ShoppingCart size={16} /> Inward Stock Receipt
          </button>
          <button className="btn btn-primary" onClick={() => setIsAddMedOpen(true)}>
            <Plus size={16} /> Add Medicine to Catalogue
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('catalogue')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'catalogue' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'catalogue' ? 600 : 500,
            color: activeTab === 'catalogue' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Medicine Catalogue ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab('batches')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'batches' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'batches' ? 600 : 500,
            color: activeTab === 'batches' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Batch Stock & Expiry Tracking ({batches.length})
        </button>
      </div>

      {/* Tab 1: Catalogue */}
      {activeTab === 'catalogue' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Brand Name</th>
                  <th>Generic Name</th>
                  <th>Dosage Form</th>
                  <th>Strength</th>
                  <th>Total Available Stock</th>
                  <th>Reorder Limit</th>
                  <th>Stock Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      Loading catalogue...
                    </td>
                  </tr>
                ) : medicines.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No medicines in catalogue. Click "Add Medicine" to create the formulary.
                    </td>
                  </tr>
                ) : (
                  medicines.map(m => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: 600, color: '#0f172a' }}>{m.brand_name}</td>
                      <td>{m.generic_name}</td>
                      <td><span className="badge badge-neutral">{m.dosage_form}</span></td>
                      <td>{m.strength}</td>
                      <td style={{ fontWeight: 700 }}>{m.total_available_stock} Units</td>
                      <td>{m.reorder_threshold}</td>
                      <td>
                        {m.is_low_stock ? (
                          <span className="badge badge-danger">Low Stock Warning</span>
                        ) : (
                          <span className="badge badge-success">Adequate Stock</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Batches & Expiry */}
      {activeTab === 'batches' && (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Batch Number</th>
                <th>Expiry Date</th>
                <th>Days to Expiry</th>
                <th>Available Units</th>
                <th>MRP / Unit</th>
                <th>Expiry Warning</th>
                <th>Dispense Action</th>
              </tr>
            </thead>
            <tbody>
              {batches.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No stock batches recorded yet. Use "Inward Stock Receipt" to enter received batches.
                  </td>
                </tr>
              ) : (
                batches.map(b => (
                  <tr key={b.id} style={{ backgroundColor: b.is_expired ? '#fff5f5' : b.is_near_expiry ? '#fffdf5' : '#fff' }}>
                    <td style={{ fontWeight: 600 }}>{b.medicine_name}</td>
                    <td><strong>{b.batch_number}</strong></td>
                    <td>{b.expiry_date}</td>
                    <td>
                      {b.is_expired ? (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>Expired</span>
                      ) : (
                        <span>{b.days_to_expiry} days</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 700 }}>{b.quantity_available}</td>
                    <td>₹{b.mrp}</td>
                    <td>
                      {b.is_expired ? (
                        <span className="badge badge-danger">EXPIRED</span>
                      ) : b.is_near_expiry ? (
                        <span className="badge badge-warning">Near Expiry (&lt;30d)</span>
                      ) : (
                        <span className="badge badge-success">Valid</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        disabled={b.is_expired || b.quantity_available <= 0}
                        onClick={() => {
                          setDispenseBatch(b);
                          setDispenseQuantity(1);
                          setDispenseResult(null);
                          setIsDispenseOpen(true);
                        }}
                      >
                        Dispense
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Medicine Modal */}
      {isAddMedOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Add Medicine to Formulary</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsAddMedOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleAddMedicine} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Brand Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Paracetamol 500, Augmentin"
                    value={newMed.brand_name}
                    onChange={e => setNewMed({ ...newMed, brand_name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Generic Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Paracetamol, Amoxicillin"
                    value={newMed.generic_name}
                    onChange={e => setNewMed({ ...newMed, generic_name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Dosage Form</label>
                  <select
                    value={newMed.dosage_form}
                    onChange={e => setNewMed({ ...newMed, dosage_form: e.target.value })}
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Drops">Drops</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Strength *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 500mg, 250mg/5ml"
                    value={newMed.strength}
                    onChange={e => setNewMed({ ...newMed, strength: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Manufacturer</label>
                  <input
                    type="text"
                    value={newMed.manufacturer}
                    onChange={e => setNewMed({ ...newMed, manufacturer: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Reorder Threshold</label>
                  <input
                    type="number"
                    value={newMed.reorder_threshold}
                    onChange={e => setNewMed({ ...newMed, reorder_threshold: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddMedOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Medicine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inward Stock Receipt Modal */}
      {isReceiveStockOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '540px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Receive Medicine Stock Batch</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsReceiveStockOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleReceiveStock} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Medicine *</label>
                <select
                  required
                  value={newBatch.medicine_id}
                  onChange={e => setNewBatch({ ...newBatch, medicine_id: e.target.value })}
                >
                  <option value="">-- Choose Medicine --</option>
                  {medicines.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.brand_name} ({m.strength}) - {m.dosage_form}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Batch Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BATCH-2026-X"
                    value={newBatch.batch_number}
                    onChange={e => setNewBatch({ ...newBatch, batch_number: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={newBatch.expiry_date}
                    onChange={e => setNewBatch({ ...newBatch, expiry_date: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Quantity Received *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newBatch.quantity_received}
                    onChange={e => setNewBatch({ ...newBatch, quantity_received: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>MRP per Unit (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newBatch.mrp}
                    onChange={e => setNewBatch({ ...newBatch, mrp: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsReceiveStockOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Inward Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispense Modal */}
      {isDispenseOpen && dispenseBatch && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Dispense Medicine</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsDispenseOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleDispense} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                <div><strong>{dispenseBatch.medicine_name}</strong></div>
                <div style={{ color: '#64748b', fontSize: '0.8rem' }}>Batch: {dispenseBatch.batch_number} • Exp: {dispenseBatch.expiry_date}</div>
                <div style={{ color: '#0d9488', fontWeight: 600, marginTop: '0.3rem' }}>Available Stock: {dispenseBatch.quantity_available} units</div>
              </div>

              {dispenseResult ? (
                <div style={{ backgroundColor: '#d1fae5', color: '#065f46', padding: '0.85rem', borderRadius: '6px', fontSize: '0.875rem' }}>
                  ✓ Successfully dispensed {dispenseResult.dispensed_quantity} units. Remaining batch stock: {dispenseResult.remaining_quantity}. Total: ₹{dispenseResult.total_amount}
                </div>
              ) : (
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Quantity to Dispense *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={dispenseBatch.quantity_available}
                    value={dispenseQuantity}
                    onChange={e => setDispenseQuantity(parseInt(e.target.value) || 1)}
                  />
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.35rem' }}>
                    Total Price: ₹{(dispenseQuantity * dispenseBatch.mrp).toFixed(2)}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsDispenseOpen(false)}>
                  Close
                </button>
                {!dispenseResult && (
                  <button type="submit" className="btn btn-primary">
                    Confirm Dispensing
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
