import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Receipt, Plus, DollarSign, Printer, CheckCircle2, FileText } from 'lucide-react';

export const BillingPage: React.FC = () => {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Invoice Modal
  const [isInvoiceOpen, setIsInvoiceOpen] = useState<boolean>(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [items, setItems] = useState<any[]>([
    { item_type: 'SERVICE', item_description: 'General OPD Consultation', unit_price: 300, quantity: 1 }
  ]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [discountReason, setDiscountReason] = useState<string>('');

  // Collect Payment Modal
  const [isPaymentOpen, setIsPaymentOpen] = useState<boolean>(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [paymentRef, setPaymentRef] = useState<string>('');

  // Print Invoice View
  const [printInvoiceData, setPrintInvoiceData] = useState<any | null>(null);

  const fetchBilling = async () => {
    setLoading(true);
    try {
      const [invRes, ptsRes, srvRes] = await Promise.all([
        api.get('/billing/invoices'),
        api.get('/patients', { params: { limit: 100 } }),
        api.get('/billing/services')
      ]);
      setInvoices(invRes.data);
      setPatients(ptsRes.data);
      setServices(srvRes.data);
    } catch (err) {
      console.error('Failed to load billing data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBilling();
  }, []);

  const handleAddItem = () => {
    setItems([...items, { item_type: 'SERVICE', item_description: 'Hospital Service', unit_price: 250, quantity: 1 }]);
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || items.length === 0) return;

    try {
      await api.post('/billing/invoices', {
        patient_id: selectedPatientId,
        discount_amount: discountAmount,
        discount_reason: discountReason,
        items
      });
      setIsInvoiceOpen(false);
      setItems([{ item_type: 'SERVICE', item_description: 'General OPD Consultation', unit_price: 300, quantity: 1 }]);
      setDiscountAmount(0);
      fetchBilling();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create invoice.');
    }
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      await api.post('/billing/payments', {
        invoice_id: selectedInvoice.id,
        amount_paid: paymentAmount,
        payment_method: paymentMethod,
        payment_reference: paymentRef
      });
      setIsPaymentOpen(false);
      setSelectedInvoice(null);
      fetchBilling();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Payment processing failed.');
    }
  };

  const openPrintInvoice = async (invoiceId: string) => {
    try {
      const res = await api.get(`/billing/invoices/${invoiceId}`);
      setPrintInvoiceData(res.data);
    } catch (err) {
      alert('Failed to load invoice print details.');
    }
  };

  const subtotal = items.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0);
  const netTotal = Math.max(0, subtotal - discountAmount);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Receipt size={24} color="#0d9488" /> Billing & Cashier Operations
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Invoices, payment collection receipts, discounts, and daily ledgers
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsInvoiceOpen(true)}>
          <Plus size={16} /> Generate New Bill / Invoice
        </button>
      </div>

      {/* Invoices Table */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>UHID</th>
              <th>Patient Name</th>
              <th>Subtotal</th>
              <th>Discount</th>
              <th>Net Total</th>
              <th>Paid Amount</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  Loading invoices...
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                  No billing invoices generated yet. Click "Generate New Bill" to create an invoice.
                </td>
              </tr>
            ) : (
              invoices.map(inv => (
                <tr key={inv.id}>
                  <td><span className="badge badge-info">{inv.invoice_number}</span></td>
                  <td>{inv.uhid}</td>
                  <td style={{ fontWeight: 600 }}>{inv.patient_name}</td>
                  <td>₹{inv.subtotal_amount.toLocaleString('en-IN')}</td>
                  <td>{inv.discount_amount > 0 ? `₹${inv.discount_amount}` : '-'}</td>
                  <td style={{ fontWeight: 700 }}>₹{inv.net_total.toLocaleString('en-IN')}</td>
                  <td style={{ color: '#059669', fontWeight: 600 }}>₹{inv.paid_amount.toLocaleString('en-IN')}</td>
                  <td>
                    {inv.balance_amount > 0 ? (
                      <span style={{ color: '#dc2626', fontWeight: 700 }}>₹{inv.balance_amount.toLocaleString('en-IN')}</span>
                    ) : (
                      <span style={{ color: '#166534' }}>Nil</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${
                      inv.status === 'PAID' ? 'badge-success' :
                      inv.status === 'PARTIALLY_PAID' ? 'badge-warning' : 'badge-neutral'
                    }`}>
                      {inv.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      {inv.status !== 'PAID' && (
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setPaymentAmount(inv.balance_amount);
                            setIsPaymentOpen(true);
                          }}
                        >
                          Collect
                        </button>
                      )}
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                        onClick={() => openPrintInvoice(inv.id)}
                      >
                        <Printer size={13} /> Print
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Generate Invoice Modal */}
      {isInvoiceOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Generate Patient Invoice</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsInvoiceOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleCreateInvoice} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={e => setSelectedPatientId(e.target.value)}
                >
                  <option value="">-- Choose Patient by Name or UHID --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.uhid} - {p.first_name} {p.last_name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              {/* Line Items */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Billable Items</label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddItem}>
                    + Add Item
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {items.map((itm, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="Description"
                        value={itm.item_description}
                        onChange={e => {
                          const copy = [...items];
                          copy[idx].item_description = e.target.value;
                          setItems(copy);
                        }}
                      />
                      <input
                        type="number"
                        placeholder="Rate"
                        value={itm.unit_price}
                        onChange={e => {
                          const copy = [...items];
                          copy[idx].unit_price = parseFloat(e.target.value) || 0;
                          setItems(copy);
                        }}
                      />
                      <input
                        type="number"
                        placeholder="Qty"
                        value={itm.quantity}
                        onChange={e => {
                          const copy = [...items];
                          copy[idx].quantity = parseFloat(e.target.value) || 1;
                          setItems(copy);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Discount */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Approved Discount (₹)</label>
                  <input
                    type="number"
                    value={discountAmount}
                    onChange={e => setDiscountAmount(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Discount Justification</label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Citizen / Director Approval"
                    value={discountReason}
                    onChange={e => setDiscountReason(e.target.value)}
                  />
                </div>
              </div>

              {/* Summary Card */}
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Subtotal: ₹{subtotal.toFixed(2)}</div>
                  {discountAmount > 0 && <div style={{ fontSize: '0.8rem', color: '#dc2626' }}>Discount: -₹{discountAmount.toFixed(2)}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Net Payable Amount</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0d9488' }}>
                    ₹{netTotal.toFixed(2)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsInvoiceOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Finalize & Issue Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Payment Modal */}
      {isPaymentOpen && selectedInvoice && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Collect Payment: {selectedInvoice.invoice_number}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsPaymentOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleCollectPayment} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                <div>Patient: <strong>{selectedInvoice.patient_name}</strong></div>
                <div>Outstanding Balance: <strong style={{ color: '#dc2626' }}>₹{selectedInvoice.balance_amount.toLocaleString('en-IN')}</strong></div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Payment Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={selectedInvoice.balance_amount}
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(parseFloat(e.target.value) || 0)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Payment Method *</label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                >
                  <option value="UPI">UPI / QR Code</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="NET_BANKING">Net Banking / NEFT</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Transaction Reference / UTR Number</label>
                <input
                  type="text"
                  placeholder="e.g. UPI Ref / Card Last 4 digits"
                  value={paymentRef}
                  onChange={e => setPaymentRef(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsPaymentOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {printInvoiceData && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px', padding: '2rem' }}>
            {/* Print Header */}
            <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', color: '#0f172a' }}>JVR HOSPITAL</h2>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>Healthcare with Compassion and Excellence • Bengaluru, Karnataka</div>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>Official Tax Invoice & Payment Receipt</div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              <div>
                <div><strong>Patient:</strong> {printInvoiceData.patient.name}</div>
                <div><strong>UHID:</strong> {printInvoiceData.patient.uhid}</div>
                <div><strong>Contact:</strong> {printInvoiceData.patient.phone}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div><strong>Invoice #:</strong> {printInvoiceData.invoice_number}</div>
                <div><strong>Date:</strong> {new Date(printInvoiceData.created_at).toLocaleDateString('en-IN')}</div>
                <div><strong>Status:</strong> {printInvoiceData.status}</div>
              </div>
            </div>

            {/* Itemized Table */}
            <table style={{ marginBottom: '1.5rem' }}>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Rate</th>
                  <th>Qty</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {printInvoiceData.items.map((itm: any) => (
                  <tr key={itm.id}>
                    <td>{itm.item_description}</td>
                    <td>₹{itm.unit_price}</td>
                    <td>{itm.quantity}</td>
                    <td>₹{itm.total_price}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals Summary */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
              <div style={{ width: '220px', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>₹{printInvoiceData.subtotal_amount.toFixed(2)}</span>
                </div>
                {printInvoiceData.discount_amount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#dc2626' }}>
                    <span>Discount:</span>
                    <span>-₹{printInvoiceData.discount_amount.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, borderTop: '1px solid #cbd5e1', paddingTop: '0.35rem' }}>
                  <span>Net Total:</span>
                  <span>₹{printInvoiceData.net_total.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669', fontWeight: 600 }}>
                  <span>Total Paid:</span>
                  <span>₹{printInvoiceData.paid_amount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: printInvoiceData.balance_amount > 0 ? '#dc2626' : '#166534' }}>
                  <span>Balance Due:</span>
                  <span>₹{printInvoiceData.balance_amount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <button className="btn btn-secondary" onClick={() => setPrintInvoiceData(null)}>
                Close
              </button>
              <button className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={16} /> Print Official Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
