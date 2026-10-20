import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { BarChart3, Download, Printer, BedDouble, Receipt, Calendar } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const [bedReport, setBedReport] = useState<any[]>([]);
  const [collectionsReport, setCollectionsReport] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const [bedRes, colRes] = await Promise.all([
        api.get('/reports/bed-occupancy'),
        api.get('/reports/daily-collections')
      ]);
      setBedReport(bedRes.data);
      setCollectionsReport(colRes.data);
    } catch (err) {
      console.error('Failed to load reports', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleExportCSV = () => {
    if (!bedReport || bedReport.length === 0) return;
    const headers = ['Ward Name', 'Ward Type', 'Total Beds', 'Occupied Beds', 'Available Beds', 'Occupancy %'];
    const rows = bedReport.map(b => [
      b.ward_name,
      b.ward_type,
      b.total_beds,
      b.occupied_beds,
      b.available_beds,
      `${b.occupancy_rate_percent}%`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `jvr_bed_occupancy_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BarChart3 size={24} color="#0d9488" /> Hospital Operational & Financial Reports
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Inpatient bed occupancy census, daily revenue collections, and inventory analytics
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} /> Print Report
          </button>
          <button className="btn btn-primary" onClick={handleExportCSV}>
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      {/* Bed Occupancy Report Card */}
      <div className="card">
        <h3 style={{ fontSize: '1.15rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BedDouble size={20} color="#0d9488" /> Inpatient Bed Census by Ward
        </h3>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Ward Name</th>
                <th>Ward Category</th>
                <th>Total Capacity</th>
                <th>Currently Occupied</th>
                <th>Available Beds</th>
                <th>Occupancy %</th>
              </tr>
            </thead>
            <tbody>
              {bedReport.map((w, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 600 }}>{w.ward_name}</td>
                  <td><span className="badge badge-neutral">{w.ward_type}</span></td>
                  <td>{w.total_beds}</td>
                  <td style={{ color: '#dc2626', fontWeight: 600 }}>{w.occupied_beds}</td>
                  <td style={{ color: '#166534', fontWeight: 600 }}>{w.available_beds}</td>
                  <td>
                    <span className={`badge ${w.occupancy_rate_percent > 80 ? 'badge-danger' : w.occupancy_rate_percent > 50 ? 'badge-warning' : 'badge-success'}`}>
                      {w.occupancy_rate_percent}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Financial Collections Report */}
      {collectionsReport && (
        <div className="card">
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Receipt size={20} color="#0f766e" /> Revenue & Collections Breakdown (Last 7 Days)
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '1.5rem' }}>
            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '1.25rem', borderRadius: '8px' }}>
              <span style={{ fontSize: '0.85rem', color: '#15803d', fontWeight: 600 }}>Total Period Revenue</span>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#166534', marginTop: '0.25rem' }}>
                ₹{collectionsReport.total_collected.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#15803d', marginTop: '0.5rem' }}>
                Total Transactions: {collectionsReport.transaction_count}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>Collections by Payment Method:</span>
              {Object.keys(collectionsReport.by_payment_method).map((method: string) => (
                <div key={method} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.65rem 1rem', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.9rem' }}>
                  <span style={{ fontWeight: 600 }}>{method}</span>
                  <span style={{ fontWeight: 700, color: '#0d9488' }}>
                    ₹{collectionsReport.by_payment_method[method].toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
