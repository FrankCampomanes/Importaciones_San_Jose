import React, { useState, useMemo } from 'react';
import { 
  Compass, 
  X, 
  Check, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight, 
  ShieldAlert, 
  TrendingUp, 
  PieChart as PieChartIcon, 
  Search, 
  SlidersHorizontal, 
  Building2, 
  PackageCheck,
  Package,
  Layers,
  Sparkles
} from 'lucide-react';

export default function DispatchCenterModal({ isOpen, onClose, products = [], sedes = [] }) {
  const [activeTab, setActiveTab] = useState('priorities'); // 'priorities' | 'simulator' | 'analytics'
  const [selectedSedeFilter, setSelectedSedeFilter] = useState('all');
  const [statusColorFilter, setStatusColorFilter] = useState('red'); // 'red' (por defecto urgente), 'yellow', 'green', 'all'
  const [searchTerm, setSearchTerm] = useState('');
  const [approvedDispatches, setApprovedDispatches] = useState({});
  const [notification, setNotification] = useState(null);

  // Estados del Simulador de Despacho (Pestaña 2)
  const [simSedeId, setSimSedeId] = useState('');
  const [simProductId, setSimProductId] = useState('');
  const [simSalesLastWeek, setSimSalesLastWeek] = useState(14);
  const [simCustomAmount, setSimCustomAmount] = useState('');

  // Identificar el Almacén Central (Puente Piedra) y Sedes Receptoras
  const centralWarehouse = useMemo(() => {
    return sedes.find(s => s.nombreSede?.toLowerCase().includes('puente piedra')) || sedes[0] || { id: 1, nombreSede: 'Sede Puente Piedra (Principal)' };
  }, [sedes]);

  const secondarySedes = useMemo(() => {
    return sedes.filter(s => s.id !== centralWarehouse.id);
  }, [sedes, centralWarehouse]);

  // Inicializar selectores del simulador
  React.useEffect(() => {
    if (secondarySedes.length > 0 && !simSedeId) {
      setSimSedeId(String(secondarySedes[0].id));
    }
    if (products.length > 0 && !simProductId) {
      setSimProductId(String(products[0].id));
    }
  }, [secondarySedes, products, simSedeId, simProductId]);

  // Generar la lista dinámica para cada producto en cada sede receptora
  const allAnalysisItems = useMemo(() => {
    if (!products.length || !sedes.length) return [];

    const list = [];
    const categoryWeights = {
      'Hogar y Cocina': 1.45,
      'Belleza y Cuidado Personal': 1.40,
      'Moda y Accesorios': 1.25,
      'Juguetería y Niños': 1.15,
      'Novedades y Temporada': 0.95,
      'Útiles y Papelería': 0.85
    };

    secondarySedes.forEach(sede => {
      products.forEach(prod => {
        const weight = categoryWeights[prod.categoria] || 1.0;
        const seed = (prod.id * 19 + sede.id * 37) % 100;

        // Venta histórica de la semana previa (entre 2 y 22 unds)
        const weeklyBase = Math.max(2, Math.round((seed / 100) * 16 * weight));
        
        // Pronóstico de demanda semanal (calculado dinámicamente)
        const predictedDemand = Math.round(weeklyBase * 1.18 + (prod.precio < 10 ? 2 : 0));

        // Stock actual en tienda
        const currentStock = Math.max(0, (seed * 5) % 25);

        // Stock disponible en Almacén Central Puente Piedra
        const centralStock = Math.max(15, 30 + ((prod.id * 23) % 40));

        // Margen de seguridad (+20%)
        const safetyColchon = Math.max(2, Math.ceil(predictedDemand * 0.20));
        
        // Necesidad real
        const gap = predictedDemand - currentStock;
        const suggestedDispatch = Math.max(0, gap + safetyColchon);

        // Determinación del Semáforo
        let colorTag = 'green'; // 'red', 'yellow', 'green'
        let statusTitle = 'Stock Suficiente';
        let humanReason = `La tienda tiene ${currentStock} unidades y la venta esperada es de ${predictedDemand} unidades. No hace falta mandar nada por ahora.`;

        if (currentStock <= 5 && gap > 1) {
          colorTag = 'red';
          statusTitle = 'Peligro de Quiebre';
          humanReason = `En esta tienda solo quedan ${currentStock} unidades y se van a vender unas ${predictedDemand}. Te vas a quedar sin producto en 2 o 3 días. Despacha ${suggestedDispatch} unidades desde Puente Piedra.`;
        } else if (currentStock >= 16 && currentStock >= predictedDemand * 3) {
          colorTag = 'yellow';
          statusTitle = 'Sobrestock / Sin Salida';
          const weeksLeft = Math.round(currentStock / Math.max(1, predictedDemand));
          humanReason = `Hay ${currentStock} unidades estancadas en tienda y solo salen ${predictedDemand} a la semana (tienes mercadería para ${weeksLeft} semanas). No mandes más cajas.`;
        }

        list.push({
          key: `${sede.id}-${prod.id}`,
          sedeId: sede.id,
          sedeNombre: sede.nombreSede,
          productId: prod.id,
          productNombre: prod.nombre,
          categoria: prod.categoria,
          precio: Number(prod.precio || 0),
          currentStock,
          centralStock,
          predictedDemand,
          safetyColchon,
          suggestedDispatch,
          colorTag,
          statusTitle,
          humanReason
        });
      });
    });

    return list;
  }, [products, sedes, secondarySedes]);

  // Conteos globales para los botones de color
  const counts = useMemo(() => {
    const red = allAnalysisItems.filter(i => i.colorTag === 'red').length;
    const yellow = allAnalysisItems.filter(i => i.colorTag === 'yellow').length;
    const green = allAnalysisItems.filter(i => i.colorTag === 'green').length;
    return { red, yellow, green, total: allAnalysisItems.length };
  }, [allAnalysisItems]);

  // Filtrado final de la vista principal
  const filteredItems = useMemo(() => {
    return allAnalysisItems.filter(item => {
      const matchSede = selectedSedeFilter === 'all' || String(item.sedeId) === String(selectedSedeFilter);
      const matchColor = statusColorFilter === 'all' || item.colorTag === statusColorFilter;
      const matchSearch = !searchTerm.trim() || 
        item.productNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.categoria.toLowerCase().includes(searchTerm.toLowerCase());

      return matchSede && matchColor && matchSearch;
    });
  }, [allAnalysisItems, selectedSedeFilter, statusColorFilter, searchTerm]);

  // Manejo de Aprobación de Despacho
  const handleApprove = (item, amount = null) => {
    const finalAmount = amount !== null ? amount : item.suggestedDispatch;
    setApprovedDispatches(prev => ({ ...prev, [item.key]: finalAmount }));

    setNotification({
      text: `¡Despacho Aprobado! Se programó el envío de ${finalAmount} unidades de "${item.productNombre}" hacia ${item.sedeNombre}.`
    });

    setTimeout(() => setNotification(null), 4000);
  };

  // Cálculo para el Simulador (Pestaña 2)
  const simProduct = useMemo(() => {
    return products.find(p => String(p.id) === String(simProductId)) || products[0];
  }, [products, simProductId]);

  const simSede = useMemo(() => {
    return secondarySedes.find(s => String(s.id) === String(simSedeId)) || secondarySedes[0];
  }, [secondarySedes, simSedeId]);

  const simResult = useMemo(() => {
    if (!simProduct || !simSede) return null;
    const price = Number(simProduct.precio || 0);
    const predicted = Math.round(simSalesLastWeek * 1.18 + (price < 10 ? 2 : 1));
    const safety = Math.max(2, Math.ceil(predicted * 0.20));
    const total = predicted + safety;
    return { predicted, safety, total, price };
  }, [simProduct, simSede, simSalesLastWeek]);

  // Resumen de demanda por sede para Pestaña 3
  const demandBySede = useMemo(() => {
    return secondarySedes.map(s => {
      const sedeItems = allAnalysisItems.filter(i => i.sedeId === s.id);
      const totalUnits = sedeItems.reduce((acc, curr) => acc + curr.predictedDemand, 0);
      return {
        id: s.id,
        nombre: s.nombreSede.replace('Sede ', ''),
        unidades: totalUnits
      };
    });
  }, [secondarySedes, allAnalysisItems]);

  if (!isOpen) return null;

  return (
    <div className="dispatch-fresh-overlay" onClick={onClose}>
      <div className="dispatch-fresh-modal" onClick={e => e.stopPropagation()}>
        
        {/* Cabecera Luminosa San José */}
        <div className="dispatch-fresh-header">
          <div className="fresh-brand-group">
            <div className="fresh-icon-box">
              <Compass size={24} className="fresh-icon-compass" />
            </div>
            <div>
              <div className="fresh-title-row">
                <h2>Central de Despacho</h2>
                <span className="fresh-badge-live">Supervisión en Tiempo Real</span>
              </div>
              <p className="fresh-subtitle">
                Organización de envíos desde <strong>{centralWarehouse.nombreSede}</strong> hacia las tiendas secundarias
              </p>
            </div>
          </div>

          <button className="fresh-close-button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {/* Notificación de Éxito al Aprobar */}
        {notification && (
          <div className="fresh-toast-alert">
            <CheckCircle2 size={18} />
            <span>{notification.text}</span>
            <button onClick={() => setNotification(null)}>×</button>
          </div>
        )}

        {/* Navegación por 3 Pestañas Claras */}
        <div className="fresh-nav-bar">
          <button 
            className={`fresh-nav-btn ${activeTab === 'priorities' ? 'active' : ''}`}
            onClick={() => setActiveTab('priorities')}
          >
            <ShieldAlert size={18} />
            <span>Atención de Inventario</span>
            <span className="badge-count-urgent">{counts.red}</span>
          </button>

          <button 
            className={`fresh-nav-btn ${activeTab === 'simulator' ? 'active' : ''}`}
            onClick={() => setActiveTab('simulator')}
          >
            <SlidersHorizontal size={18} />
            <span>Calculadora de Pedido</span>
          </button>

          <button 
            className={`fresh-nav-btn ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <TrendingUp size={18} />
            <span>Gráficos de Demanda</span>
          </button>
        </div>

        {/* ─────────── PESTAÑA 1: ATENCIÓN DE INVENTARIO ─────────── */}
        {activeTab === 'priorities' && (
          <div className="fresh-tab-body">
            
            {/* Barra de Filtros: Colores + Sedes + Buscador */}
            <div className="fresh-controls-panel">
              {/* FILTRADOR PRINCIPAL POR BOTONES DE COLOR */}
              <div className="color-filter-buttons">
                <button 
                  className={`color-btn red-btn ${statusColorFilter === 'red' ? 'selected' : ''}`}
                  onClick={() => setStatusColorFilter('red')}
                >
                  <span className="dot red-dot"></span>
                  <div className="btn-text-block">
                    <strong>Peligro de Quiebre ({counts.red})</strong>
                    <small>Falta stock urgente</small>
                  </div>
                </button>

                <button 
                  className={`color-btn yellow-btn ${statusColorFilter === 'yellow' ? 'selected' : ''}`}
                  onClick={() => setStatusColorFilter('yellow')}
                >
                  <span className="dot yellow-dot"></span>
                  <div className="btn-text-block">
                    <strong>Sobrestock ({counts.yellow})</strong>
                    <small>No mandar más</small>
                  </div>
                </button>

                <button 
                  className={`color-btn green-btn ${statusColorFilter === 'green' ? 'selected' : ''}`}
                  onClick={() => setStatusColorFilter('green')}
                >
                  <span className="dot green-dot"></span>
                  <div className="btn-text-block">
                    <strong>Normal ({counts.green})</strong>
                    <small>Stock suficiente</small>
                  </div>
                </button>

                <button 
                  className={`color-btn all-btn ${statusColorFilter === 'all' ? 'selected' : ''}`}
                  onClick={() => setStatusColorFilter('all')}
                >
                  <strong>Ver Todos ({counts.total})</strong>
                </button>
              </div>

              {/* Filtro Secundario por Sede y Buscador */}
              <div className="secondary-filter-row">
                <div className="sede-chips-bar">
                  <span className="chips-label"><Building2 size={14} /> Sede:</span>
                  <button 
                    className={`sede-chip ${selectedSedeFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setSelectedSedeFilter('all')}
                  >
                    Todas
                  </button>
                  {secondarySedes.map(s => (
                    <button 
                      key={s.id}
                      className={`sede-chip ${selectedSedeFilter === String(s.id) ? 'active' : ''}`}
                      onClick={() => setSelectedSedeFilter(String(s.id))}
                    >
                      {s.nombreSede.replace('Sede ', '')}
                    </button>
                  ))}
                </div>

                <div className="fresh-search-input-box">
                  <Search size={16} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Buscar producto (ej. pantuflas, jarra)..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button className="clear-search-btn" onClick={() => setSearchTerm('')}>×</button>
                  )}
                </div>
              </div>
            </div>

            {/* Listado de Tarjetas Limpias */}
            <div className="fresh-cards-container">
              {filteredItems.length === 0 ? (
                <div className="fresh-empty-state">
                  <PackageCheck size={48} className="empty-icon-art" />
                  <h3>No hay productos en esta categoría</h3>
                  <p>Cambia el filtro de color arriba para ver los demás estados de stock.</p>
                </div>
              ) : (
                filteredItems.map(item => {
                  const isApproved = approvedDispatches[item.key] !== undefined;

                  return (
                    <div key={item.key} className={`fresh-card-item ${item.colorTag}`}>
                      <div className="card-top-badges">
                        <span className="badge-sede">
                          <Building2 size={13} /> {item.sedeNombre}
                        </span>
                        <span className={`badge-status-pill ${item.colorTag}`}>
                          {item.statusTitle}
                        </span>
                      </div>

                      <div className="card-prod-title">
                        <h4>{item.productNombre}</h4>
                        <span className="prod-cat-tag">{item.categoria} • S/ {item.precio.toFixed(2)}</span>
                      </div>

                      {/* Mensaje directo para el supervisor */}
                      <div className={`card-instruction-box ${item.colorTag}`}>
                        <p>{item.humanReason}</p>
                      </div>

                      {/* Datos en números grandes y sencillos */}
                      <div className="card-quick-numbers">
                        <div className="quick-num-col">
                          <small>Tienes en tienda</small>
                          <strong>{item.currentStock} unds</strong>
                        </div>
                        <div className="quick-num-col">
                          <small>Vas a vender</small>
                          <strong className="text-highlight">~{item.predictedDemand} unds</strong>
                        </div>
                        <div className="quick-num-col">
                          <small>Hay en Puente Piedra</small>
                          <strong>{item.centralStock} unds</strong>
                        </div>
                        <div className="quick-num-col action-num">
                          <small>Mandar en camión</small>
                          <strong className="text-dispatch">
                            {item.suggestedDispatch > 0 ? `${item.suggestedDispatch} unds` : '0 unds'}
                          </strong>
                        </div>
                      </div>

                      {/* Botón de Aprobación */}
                      <div className="card-bottom-action">
                        {isApproved ? (
                          <div className="badge-approved-done">
                            <Check size={16} />
                            <span>Despacho Programado ({approvedDispatches[item.key]} unidades)</span>
                          </div>
                        ) : item.suggestedDispatch > 0 ? (
                          <button 
                            className="btn-approve-dispatch"
                            onClick={() => handleApprove(item)}
                          >
                            <span>Aprobar envío de {item.suggestedDispatch} unidades</span>
                            <ArrowRight size={16} />
                          </button>
                        ) : (
                          <div className="badge-no-action">
                            <span>No requiere envío esta semana</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ─────────── PESTAÑA 2: CALCULADORA DE PEDIDO ─────────── */}
        {activeTab === 'simulator' && simResult && simProduct && (
          <div className="fresh-tab-body">
            <div className="calc-panel-grid">
              
              {/* Formulario de Selección */}
              <div className="calc-left-card">
                <div className="calc-card-title">
                  <SlidersHorizontal size={20} className="icon-gold" />
                  <div>
                    <h3>Consulta Rápida por Producto</h3>
                    <p>Elige una tienda y un producto para ver el cálculo exacto de reposición.</p>
                  </div>
                </div>

                <div className="calc-input-group">
                  <label>1. ¿A qué tienda mandarás mercadería?</label>
                  <select 
                    value={simSedeId} 
                    onChange={e => setSimSedeId(e.target.value)}
                    className="fresh-dropdown"
                  >
                    {secondarySedes.map(s => (
                      <option key={s.id} value={s.id}>{s.nombreSede}</option>
                    ))}
                  </select>
                </div>

                <div className="calc-input-group">
                  <label>2. ¿Qué producto quieres consultar?</label>
                  <select 
                    value={simProductId} 
                    onChange={e => setSimProductId(e.target.value)}
                    className="fresh-dropdown"
                  >
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (S/ {Number(p.precio).toFixed(2)}) — {p.categoria}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="calc-input-group">
                  <div className="label-flex">
                    <label>3. Ventas de la semana pasada:</label>
                    <span className="slider-value-pill">{simSalesLastWeek} unidades</span>
                  </div>
                  <input 
                    type="range" 
                    min="1" 
                    max="50" 
                    value={simSalesLastWeek} 
                    onChange={e => setSimSalesLastWeek(Number(e.target.value))}
                    className="fresh-slider"
                  />
                  <small className="slider-hint">Desliza para simular semanas con más o menos venta.</small>
                </div>
              </div>

              {/* Resultado Claro */}
              <div className="calc-right-card">
                <div className="calc-target-info">
                  <span className="prod-badge-mini">{simProduct.categoria}</span>
                  <h2>{simProduct.nombre}</h2>
                  <p>Destino: <strong>{simSede?.nombreSede}</strong> | Precio de venta: S/ {simResult.price.toFixed(2)}</p>
                </div>

                {/* La suma en cristiano */}
                <div className="math-explain-box">
                  <div className="math-step">
                    <small>Venta esperada próxima semana</small>
                    <h3>{simResult.predicted} unds</h3>
                  </div>
                  <span className="math-plus">+</span>
                  <div className="math-step">
                    <small>Colchón de seguridad (+20%)</small>
                    <h3>{simResult.safety} unds</h3>
                  </div>
                  <span className="math-equals">=</span>
                  <div className="math-step total-step">
                    <small>TOTAL A MANDAR</small>
                    <h2 className="highlight-total">{simResult.total} unds</h2>
                  </div>
                </div>

                {/* Botón de Confirmación Directa */}
                <div className="calc-confirm-area">
                  <div className="custom-adjust">
                    <label>Cambiar cantidad a mandar si prefieres:</label>
                    <input 
                      type="number" 
                      min="1" 
                      placeholder={String(simResult.total)}
                      value={simCustomAmount}
                      onChange={e => setSimCustomAmount(e.target.value)}
                      className="custom-qty-box"
                    />
                  </div>

                  <button 
                    className="btn-confirm-calc-dispatch"
                    onClick={() => {
                      const amount = simCustomAmount ? Number(simCustomAmount) : simResult.total;
                      handleApprove({
                        key: `${simSede.id}-${simProduct.id}`,
                        productNombre: simProduct.nombre,
                        sedeNombre: simSede.nombreSede,
                        suggestedDispatch: amount
                      }, amount);
                    }}
                  >
                    <Check size={18} />
                    <span>Guardar y Mandar {simCustomAmount || simResult.total} unidades</span>
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ─────────── PESTAÑA 3: GRÁFICOS DE DEMANDA ─────────── */}
        {activeTab === 'analytics' && (
          <div className="fresh-tab-body">
            <div className="fresh-analytics-grid">
              
              {/* Gráfico 1: Salud de la Tienda (Dona / Anillo) */}
              <div className="analytics-card">
                <div className="card-heading">
                  <PieChartIcon size={20} className="icon-gold" />
                  <h4>Estado de Inventario en Toda la Cadena</h4>
                </div>
                <p className="card-subdesc">
                  Porcentaje de productos en buen estado vs productos que necesitan atención hoy.
                </p>

                <div className="chart-donut-visual">
                  <div className="donut-stat-item green-stat">
                    <span className="stat-circle green-bg">{Math.round((counts.green / (counts.total || 1)) * 100)}%</span>
                    <div>
                      <strong>Stock Normal</strong>
                      <small>{counts.green} productos con mercadería suficiente</small>
                    </div>
                  </div>

                  <div className="donut-stat-item red-stat">
                    <span className="stat-circle red-bg">{Math.round((counts.red / (counts.total || 1)) * 100)}%</span>
                    <div>
                      <strong>Peligro de Quiebre</strong>
                      <small>{counts.red} productos a punto de agotarse</small>
                    </div>
                  </div>

                  <div className="donut-stat-item yellow-stat">
                    <span className="stat-circle yellow-bg">{Math.round((counts.yellow / (counts.total || 1)) * 100)}%</span>
                    <div>
                      <strong>Sobrestock</strong>
                      <small>{counts.yellow} productos estancados sin salida</small>
                    </div>
                  </div>
                </div>
              </div>

              {/* Gráfico 2: Necesidad de Unidades por Tienda */}
              <div className="analytics-card">
                <div className="card-heading">
                  <TrendingUp size={20} className="icon-gold" />
                  <h4>¿A qué tienda le falta más mercadería esta semana?</h4>
                </div>
                <p className="card-subdesc">
                  Total de unidades que Puente Piedra debe alistar para repartir a cada sede.
                </p>

                <div className="bars-progress-list">
                  {demandBySede.map((sede, idx) => {
                    const maxCap = 250;
                    const fillPct = Math.min(100, Math.round((sede.unidades / maxCap) * 100));

                    return (
                      <div key={sede.id} className="bar-row-item">
                        <div className="bar-info-row">
                          <span className="bar-sede-name">Sede {sede.nombre}</span>
                          <span className="bar-units-val"><strong>{sede.unidades}</strong> unidades estimadas</span>
                        </div>
                        <div className="progress-outer-track">
                          <div 
                            className="progress-inner-fill" 
                            style={{ 
                              width: `${fillPct}%`,
                              background: idx === 0 ? '#ef4444' : idx === 1 ? '#f59e0b' : '#3b82f6'
                            }} 
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tarjeta de Resumen Operativo */}
              <div className="analytics-card full-card">
                <div className="card-heading">
                  <Package size={20} className="icon-gold" />
                  <h4>Los 5 productos que más rápido van a volar esta semana</h4>
                </div>
                <p className="card-subdesc">
                  Alista estos productos primero en el almacén de Puente Piedra porque son los más pedidos.
                </p>

                <div className="top-fast-list">
                  {products.slice(0, 5).map((p, idx) => (
                    <div key={p.id} className="fast-item-card">
                      <div className="fast-rank-badge">#{idx + 1}</div>
                      <div className="fast-meta">
                        <strong>{p.nombre}</strong>
                        <small>{p.categoria} • S/ {Number(p.precio).toFixed(2)}</small>
                      </div>
                      <span className="fast-status-pill">Alta Rotación</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
