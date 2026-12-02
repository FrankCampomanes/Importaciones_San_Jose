import React, { useState, useEffect } from 'react';
import { X, Package, Calendar, MapPin, Search, Receipt } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function MyPurchasesModal({ isOpen, onClose }) {
  const { user, token } = useAuth();
  const [compras, setCompras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && user && token) {
      cargarCompras();
    }
  }, [isOpen, user, token]);

  const cargarCompras = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getOrders(token);
      setCompras(data || []);
    } catch (err) {
      console.error("Error al cargar compras:", err);
      setError("No se pudieron cargar tus compras. Inténtalo más tarde.");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintReceipt = (compra) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Por favor permite ventanas emergentes para ver tu comprobante.');
      return;
    }
    const deliveryFee = compra.metodoEntrega === 'Delivery' ? Number(compra.costoEnvio || 0) : 0;
    const finalTotal = Number(compra.total || 0);
    const productsTotal = Math.max(0, finalTotal - deliveryFee);
    const subtotal = (productsTotal / 1.18).toFixed(2);
    const igv = (productsTotal - Number(subtotal)).toFixed(2);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Comprobante ${compra.comprobante || 'Boleta'} - ${compra.numeroComprobante || compra.id}</title>
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 30px; color: #1e293b; max-width: 650px; margin: 0 auto; }
          .header { text-align: center; border-bottom: 2px solid #800020; padding-bottom: 15px; margin-bottom: 20px; }
          .company-name { font-size: 22px; font-weight: bold; color: #800020; margin: 0; }
          .doc-box { border: 2px solid #800020; border-radius: 8px; padding: 12px; margin: 15px 0; text-align: center; background: #fffdfa; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
          th { background: #800020; color: white; text-align: left; padding: 8px; }
          td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
          .totals { margin-left: auto; width: 240px; font-size: 13px; }
          .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
          .totals-total { font-size: 16px; font-weight: bold; color: #800020; border-top: 2px solid #800020; padding-top: 6px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company-name">IMPORTACIONES SAN JOSÉ</div>
          <small>RUC: 20607725731 • Lima Norte y Callao</small>
        </div>
        <div class="doc-box">
          <strong>${compra.comprobante === 'Factura' ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA'}</strong><br/>
          <span>${compra.numeroComprobante || `SJ-${String(compra.id).padStart(6, '0')}`}</span>
        </div>
        <p><strong>Fecha:</strong> ${new Date(compra.fechaHora).toLocaleString('es-PE')} • <strong>Modalidad:</strong> ${compra.metodoEntrega}</p>
        <table>
          <thead><tr><th>Cant.</th><th>Descripción</th><th style="text-align:right;">Subtotal</th></tr></thead>
          <tbody>
            ${compra.detalles && compra.detalles.length > 0 ? compra.detalles.map(d => `
              <tr><td>${d.cantidad}</td><td>${d.productoNombre}</td><td style="text-align:right;">S/ ${Number(d.subtotal).toFixed(2)}</td></tr>
            `).join('') : `<tr><td>1</td><td>Compra en Importaciones San José</td><td style="text-align:right;">S/ ${productsTotal.toFixed(2)}</td></tr>`}
          </tbody>
        </table>
        <div class="totals">
          <div class="totals-row"><span>Op. Gravada:</span><span>S/ ${subtotal}</span></div>
          <div class="totals-row"><span>I.G.V. (18%):</span><span>S/ ${igv}</span></div>
          ${deliveryFee > 0 ? `<div class="totals-row"><span>Envío:</span><span>S/ ${deliveryFee.toFixed(2)}</span></div>` : ''}
          <div class="totals-row totals-total"><span>TOTAL:</span><span>S/ ${finalTotal.toFixed(2)}</span></div>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content glass-panel my-purchases-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '800px', width: '90%' }}>
        <div className="modal-header" style={{ background: '#FEF3C7', borderBottom: '1.5px solid #FDE68A' }}>
          <div className="modal-header-title">
            <Package size={20} className="brand-red" />
            <h2 style={{ color: '#7F1D1D' }}>Mis Compras y Pedidos</h2>
          </div>
          <button className="modal-close-btn" onClick={onClose} style={{ color: '#991B1B' }}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto', padding: '20px' }}>
          {loading ? (
            <div className="loading-spinner" style={{ textAlign: 'center', padding: '40px' }}>
              <Search size={32} className="brand-orange rotating" style={{ animation: 'spin 2s linear infinite' }} />
              <p style={{ marginTop: '10px', color: '#6B7280' }}>Buscando tu historial de compras...</p>
            </div>
          ) : error ? (
            <div className="alert-warning-box">
              <p>{error}</p>
            </div>
          ) : compras.length === 0 ? (
            <div className="empty-state" style={{ textAlign: 'center', padding: '40px' }}>
              <Package size={48} style={{ color: '#D1D5DB', margin: '0 auto' }} />
              <h3 style={{ color: '#4B5563', marginTop: '15px' }}>Aún no tienes compras realizadas</h3>
              <p style={{ color: '#6B7280', marginTop: '10px' }}>¡Explora nuestro catálogo y aprovecha nuestras ofertas!</p>
              <button className="primary-action-btn" onClick={onClose} style={{ marginTop: '20px' }}>
                Ir al Catálogo
              </button>
            </div>
          ) : (
            <div className="purchases-list">
              {compras.map((compra) => (
                <div key={compra.id} className="purchase-card" style={{ border: '1px solid #E5E7EB', borderRadius: '8px', marginBottom: '15px', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F9FAFB' }}>
                  <div className="purchase-info" style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <span style={{ fontWeight: '600', color: '#111827', fontSize: '16px' }}>Pedido #{compra.id}</span>
                      <span style={{ background: '#DEF7EC', color: '#03543F', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: '500' }}>
                        {compra.estado}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '20px', color: '#6B7280', fontSize: '13px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={14} /> {new Date(compra.fechaHora).toLocaleDateString()}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={14} /> {compra.metodoEntrega}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Receipt size={14} /> {compra.comprobante}: {compra.numeroComprobante}
                      </span>
                    </div>
                  </div>
                  <div className="purchase-action" style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#991B1B', marginBottom: '8px' }}>
                      S/ {Number(compra.total).toFixed(2)}
                    </div>
                    <button
                      type="button"
                      className="btn-secondary-link"
                      onClick={() => handlePrintReceipt(compra)}
                      style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', border: '1px solid #D1D5DB', borderRadius: '4px', background: '#FFF', cursor: 'pointer' }}
                    >
                      <Receipt size={14} /> Ver Comprobante
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
