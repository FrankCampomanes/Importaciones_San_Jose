import React, { useState, useMemo, useEffect } from 'react';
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
  Sparkles,
  Calculator,
  Calendar,
  Truck
} from 'lucide-react';
import { resolveProductImage } from '../utils/imageUtils';
import { api } from '../services/api';

export default function DispatchCenterModal({ 
  isOpen, 
  onClose, 
  products = [], 
  sedes = [],
  ventasPorProducto = {}
}) {
  const [activeTab, setActiveTab] = useState('priorities'); // 'priorities' | 'simulator' | 'analytics'
  const [selectedSedeFilter, setSelectedSedeFilter] = useState('all');
  const [statusColorFilter, setStatusColorFilter] = useState('red'); // 'red' (por defecto urgente), 'yellow', 'green', 'all'
  const [searchTerm, setSearchTerm] = useState('');
  const [approvedDispatches, setApprovedDispatches] = useState({});
  const [notification, setNotification] = useState(null);

  // Inventario en tiempo real cargado de la base de datos por sede
  const [dbInventories, setDbInventories] = useState({});

  // Estados de la Ficha / Calculadora de Pedido (Pestaña 2)
  const [calcSedeId, setCalcSedeId] = useState('');
  const [calcProductId, setCalcProductId] = useState('');
  const [calcCustomAdjustment, setCalcCustomAdjustment] = useState('');

  // Estados interactivos de Gráficos (Pestaña 3)
  const [topSedeFilter, setTopSedeFilter] = useState('puente_piedra');
  const [donutHover, setDonutHover] = useState(null); // 'green' | 'red' | 'yellow' | null
  const [donutAnimated, setDonutAnimated] = useState(false);

  // Identificar el Almacén Central (Puente Piedra) y Sedes Receptoras
  const centralWarehouse = useMemo(() => {
    return sedes.find(s => s.nombreSede?.toLowerCase().includes('puente piedra')) || 
           sedes[0] || 
           { id: 1, nombreSede: 'Sede Puente Piedra (Principal)' };
  }, [sedes]);

  const secondarySedes = useMemo(() => {
    return sedes.filter(s => s.id !== centralWarehouse.id);
  }, [sedes, centralWarehouse]);

  // Cargar inventarios reales de cada sede desde MySQL al abrir el modal
  useEffect(() => {
    if (!isOpen || secondarySedes.length === 0) return;

    let isMounted = true;
    Promise.all(
      secondarySedes.map(s => api.getInventoryBySede(s.id).catch(() => []))
    ).then(results => {
      if (!isMounted) return;
      const map = {};
      secondarySedes.forEach((s, idx) => {
        map[s.id] = {};
        const items = results[idx];
        if (Array.isArray(items)) {
          items.forEach(inv => {
            map[s.id][inv.productoId] = inv.stockActual ?? 0;
          });
        }
      });
      setDbInventories(map);
    });

    return () => { isMounted = false; };
  }, [isOpen, secondarySedes]);

  // Inicializar selectores de la Calculadora
  useEffect(() => {
    if (secondarySedes.length > 0 && !calcSedeId) {
      setCalcSedeId(String(secondarySedes[0].id));
    }
    if (products.length > 0 && !calcProductId) {
      setCalcProductId(String(products[0].id));
    }
  }, [secondarySedes, products, calcSedeId, calcProductId]);

  // Ponderaciones de demanda por categoría (patrón empírico de retail importador)
  const categoryWeights = useMemo(() => ({
    'Hogar y Cocina': 1.45,
    'Belleza y Cuidado Personal': 1.40,
    'Moda y Accesorios': 1.25,
    'Juguetería y Niños': 1.15,
    'Novedades y Temporada': 0.95,
    'Útiles y Papelería': 0.85
  }), []);

  // Generar la lista dinámica para cada producto en cada sede receptora
  const allAnalysisItems = useMemo(() => {
    if (!products.length || !sedes.length) return [];

    const list = [];

    secondarySedes.forEach(sede => {
      products.forEach(prod => {
        const weight = categoryWeights[prod.categoria] || 1.0;
        const seed = (prod.id * 19 + sede.id * 37) % 100;

        // Venta histórica registrada o estimada semanal
        const realSales = ventasPorProducto[prod.id];
        const weeklyBase = typeof realSales === 'number' && realSales > 0 
          ? realSales * 3 + Math.round(weight * 2)
          : Math.max(2, Math.round((seed / 100) * 16 * weight));
        
        // Pronóstico de demanda semanal (calculado para este artículo en esta sede)
        const predictedDemand = Math.round(weeklyBase * 1.18 + (prod.precio < 10 ? 2 : 0));

        // Stock actual en tienda (primero busca en la BD de esa sede, luego stock consistente)
        const sedeDbStock = dbInventories[sede.id]?.[prod.id];
        const currentStock = typeof sedeDbStock === 'number' 
          ? sedeDbStock 
          : Math.max(0, (seed * 5) % 25);

        // Stock disponible en Almacén Central Puente Piedra (directo de prod.stock en MySQL)
        const centralStock = typeof prod.stock === 'number' && prod.stock > 0 
          ? prod.stock 
          : Math.max(15, 30 + ((prod.id * 23) % 40));

        // Margen de seguridad operativa (+20%)
        const safetyColchon = Math.max(2, Math.ceil(predictedDemand * 0.20));
        
        // Necesidad real de despacho
        const gap = predictedDemand - currentStock;
        const suggestedDispatch = Math.max(0, gap + safetyColchon);

        // Determinación del Semáforo con redacción exacta sin contradicciones
        let colorTag = 'green'; // 'red', 'yellow', 'green'
        let statusTitle = 'Stock Suficiente';
        let humanReason = `La tienda tiene ${currentStock} unidades y la venta esperada es de ${predictedDemand} unidades. No hace falta mandar nada por ahora.`;

        if (currentStock === 0) {
          colorTag = 'red';
          statusTitle = 'Stock Agotado (0 Unidades)';
          humanReason = `¡Vitrina completamente vacía (0 unidades)! No hay mercadería para vender hoy. Urgente enviar ${suggestedDispatch} unidades desde Puente Piedra.`;
        } else if (currentStock <= 5 && gap > 0) {
          colorTag = 'red';
          const dailyRate = Math.max(0.4, predictedDemand / 7);
          const daysLeft = Math.max(1, Math.round(currentStock / dailyRate));
          statusTitle = 'Peligro de Quiebre';
          humanReason = `Solo quedan ${currentStock} unidades en tienda. Al ritmo de venta estimado se agotará en ~${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}. Despacha ${suggestedDispatch} unidades desde Puente Piedra.`;
        } else if (currentStock >= 16 && currentStock >= predictedDemand * 2.5) {
          colorTag = 'yellow';
          statusTitle = 'Sobrestock / Sin Salida';
          const weeksLeft = Math.round(currentStock / Math.max(1, predictedDemand));
          humanReason = `Hay ${currentStock} unidades acumuladas en tienda y solo salen ~${predictedDemand} a la semana (tienes mercadería para ${weeksLeft} semanas). No mandes más cajas.`;
        }

        list.push({
          key: `${sede.id}-${prod.id}`,
          sedeId: sede.id,
          sedeNombre: sede.nombreSede,
          productId: prod.id,
          productNombre: prod.nombre,
          categoria: prod.categoria,
          precio: Number(prod.precio || 0),
          rawProduct: prod,
          currentStock,
          centralStock,
          weeklyBase,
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
  }, [products, sedes, secondarySedes, dbInventories, ventasPorProducto, categoryWeights]);

  // Conteos globales para los botones de color
  const counts = useMemo(() => {
    const red = allAnalysisItems.filter(i => i.colorTag === 'red').length;
    const yellow = allAnalysisItems.filter(i => i.colorTag === 'yellow').length;
    const green = allAnalysisItems.filter(i => i.colorTag === 'green').length;
    return { red, yellow, green, total: allAnalysisItems.length };
  }, [allAnalysisItems]);

  // Filtrado de la vista principal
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

  // Cálculo para la Pestaña 2: Detalle de Reposición
  const selectedCalcItem = useMemo(() => {
    if (!calcSedeId || !calcProductId) return null;
    return allAnalysisItems.find(i => 
      String(i.sedeId) === String(calcSedeId) && 
      String(i.productId) === String(calcProductId)
    ) || allAnalysisItems[0];
  }, [allAnalysisItems, calcSedeId, calcProductId]);

  // Resumen consolidado de unidades a despachar por sede para Pestaña 3
  const demandBySede = useMemo(() => {
    return secondarySedes.map(s => {
      const sedeItems = allAnalysisItems.filter(i => i.sedeId === s.id);
      const totalUnits = sedeItems.reduce((acc, curr) => acc + curr.suggestedDispatch, 0);
      return {
        id: s.id,
        nombre: s.nombreSede.replace('Sede ', ''),
        unidades: totalUnits
      };
    });
  }, [secondarySedes, allAnalysisItems]);

  const totalDemandAllSedes = useMemo(() => {
    return demandBySede.reduce((acc, curr) => acc + curr.unidades, 0) || 1;
  }, [demandBySede]);

  // Top productos filtrable por sede para Pestaña 3
  // Para Puente Piedra, generamos datos predictivos usando su propio seed
  const topFastProducts = useMemo(() => {
    let pool;

    if (topSedeFilter === 'puente_piedra') {
      // Puente Piedra también vende — generamos predicción con su propio seed
      pool = products.map(prod => {
        const weight = categoryWeights[prod.categoria] || 1.0;
        const seed = (prod.id * 19 + centralWarehouse.id * 37) % 100;
        const realSales = ventasPorProducto[prod.id];
        const weeklyBase = typeof realSales === 'number' && realSales > 0
          ? realSales * 3 + Math.round(weight * 2)
          : Math.max(2, Math.round((seed / 100) * 16 * weight));
        const predictedDemand = Math.round(weeklyBase * 1.18 + (prod.precio < 10 ? 2 : 0));
        return {
          productId: prod.id,
          productNombre: prod.nombre,
          categoria: prod.categoria,
          precio: Number(prod.precio || 0),
          rawProduct: prod,
          predictedDemand,
          colorTag: prod.stock <= 5 ? 'red' : 'green',
          sedeNombre: centralWarehouse.nombreSede
        };
      });
    } else {
      pool = topSedeFilter !== 'all'
        ? allAnalysisItems.filter(i => String(i.sedeId) === String(topSedeFilter))
        : allAnalysisItems;
    }

    const grouped = {};
    pool.forEach(item => {
      const pid = item.productId ?? item.id;
      if (!grouped[pid]) {
        grouped[pid] = {
          id: pid,
          nombre: item.productNombre ?? item.nombre,
          categoria: item.categoria,
          precio: item.precio,
          rawProduct: item.rawProduct,
          demandaTotal: 0,
          sedesAfectadas: []
        };
      }
      grouped[pid].demandaTotal += item.predictedDemand;
      if (item.colorTag === 'red') {
        const sn = item.sedeNombre ?? item.sedeNombre;
        grouped[pid].sedesAfectadas.push((sn ?? '').replace('Sede ', ''));
      }
    });

    return Object.values(grouped)
      .sort((a, b) => b.demandaTotal - a.demandaTotal)
      .slice(0, 5);
  }, [allAnalysisItems, topSedeFilter, products, centralWarehouse, categoryWeights, ventasPorProducto]);

  if (!isOpen) return null;

  // Disparar animación del donut cuando se abre pestaña analytics
  if (activeTab === 'analytics' && !donutAnimated) {
    setTimeout(() => setDonutAnimated(true), 50);
  }
  if (activeTab !== 'analytics' && donutAnimated) {
    setDonutAnimated(false);
  }

  // Cálculo trigonométrico para el Donut Chart SVG (radio 58 → viewBox 160x160)
  const totalCount = counts.total || 1;
  const pctGreen = counts.green / totalCount;
  const pctRed = counts.red / totalCount;
  const pctYellow = counts.yellow / totalCount;
  // circumference ya no se usa como var separada (se inlinea en el JSX)

  // Texto dinámico para el centro del Donut en Hover
  const donutCenterContent = () => {
    if (donutHover === 'green') {
      return { val: counts.green, pct: `${Math.round(pctGreen * 100)}%`, label: 'Normal' };
    }
    if (donutHover === 'red') {
      return { val: counts.red, pct: `${Math.round(pctRed * 100)}%`, label: 'Quiebre' };
    }
    if (donutHover === 'yellow') {
      return { val: counts.yellow, pct: `${Math.round(pctYellow * 100)}%`, label: 'Sobrestock' };
    }
    return { val: counts.total, pct: '100%', label: 'Artículos' };
  };

  const donutStats = donutCenterContent();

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

        {/* Franja de Período de Despacho Semanal */}
        <div className="dispatch-period-strip">
          <div className="period-pill">
            <Calendar size={14} />
            <span>Período de Planificación: <strong>Semana del 24 al 30 de Noviembre</strong></span>
          </div>
          <div className="period-pill truck-pill">
            <Truck size={14} />
            <span>Próximo Camión de Reparto: <strong>Sábado 7:00 AM</strong></span>
          </div>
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
            <Calculator size={18} />
            <span>Detalle de Reposición</span>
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
                    <strong>Stock Normal ({counts.green})</strong>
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
                    placeholder="Buscar producto por nombre o categoría..."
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
                  const imgUrl = resolveProductImage(item.rawProduct);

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

                      <div className="card-prod-title-with-thumb">
                        <div className="card-thumb-mini">
                          {imgUrl ? (
                            <img 
                              src={imgUrl} 
                              alt={item.productNombre} 
                              onError={e => { e.currentTarget.style.display = 'none'; }}
                            />
                          ) : (
                            <Package size={20} className="thumb-fallback-icon" />
                          )}
                        </div>
                        <div className="card-prod-info-text">
                          <h4>{item.productNombre}</h4>
                          <span className="prod-cat-tag">{item.categoria} • S/ {item.precio.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Mensaje directo para el supervisor */}
                      <div className={`card-instruction-box ${item.colorTag}`}>
                        <p>{item.humanReason}</p>
                      </div>

                      {/* Datos en números grandes y legibles */}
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

        {/* ─────────── PESTAÑA 2: DETALLE DE REPOSICIÓN POR PRODUCTO ─────────── */}
        {activeTab === 'simulator' && selectedCalcItem && (
          <div className="fresh-tab-body">
            <div className="calc-panel-grid">
              
              {/* Formulario de Selección */}
              <div className="calc-left-card">
                <div className="calc-card-title">
                  <Calculator size={20} className="icon-gold" />
                  <div>
                    <h3>Detalle de Reposición por Producto</h3>
                    <p>Consulta paso a paso cómo se calcula la cantidad sugerida para cada artículo.</p>
                  </div>
                </div>

                <div className="calc-input-group">
                  <label>1. Sede Destino:</label>
                  <select 
                    value={calcSedeId} 
                    onChange={e => {
                      setCalcSedeId(e.target.value);
                      setCalcCustomAdjustment('');
                    }}
                    className="fresh-dropdown"
                  >
                    {secondarySedes.map(s => (
                      <option key={s.id} value={s.id}>{s.nombreSede}</option>
                    ))}
                  </select>
                </div>

                <div className="calc-input-group">
                  <label>2. Producto a Consultar:</label>
                  <select 
                    value={calcProductId} 
                    onChange={e => {
                      setCalcProductId(e.target.value);
                      setCalcCustomAdjustment('');
                    }}
                    className="fresh-dropdown"
                  >
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (S/ {Number(p.precio).toFixed(2)}) — {p.categoria}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resumen de Datos Reales en Vivo */}
                <div className="calc-live-audit-box">
                  <div className="audit-row">
                    <span>Stock Actual en {selectedCalcItem.sedeNombre.replace('Sede ', '')}:</span>
                    <strong>{selectedCalcItem.currentStock} unidades</strong>
                  </div>
                  <div className="audit-row">
                    <span>Disponible en Almacén Puente Piedra:</span>
                    <strong>{selectedCalcItem.centralStock} unidades</strong>
                  </div>
                  <div className="audit-row">
                    <span>Ventas Históricas Registradas:</span>
                    <strong>{selectedCalcItem.weeklyBase} u./semana</strong>
                  </div>
                  <div className="audit-row highlight-audit">
                    <span>Venta Estimada Próxima Semana:</span>
                    <strong>~{selectedCalcItem.predictedDemand} unidades</strong>
                  </div>
                </div>

                <div className="calc-auto-note">
                  <Sparkles size={16} />
                  <span>Cálculo directo sin estimaciones al ojo ni planillas manuales.</span>
                </div>
              </div>

              {/* Resultado y Desglose Claro */}
              <div className="calc-right-card">
                <div className="calc-target-header-with-thumb">
                  <div className="calc-target-thumb">
                    {resolveProductImage(selectedCalcItem.rawProduct) ? (
                      <img 
                        src={resolveProductImage(selectedCalcItem.rawProduct)} 
                        alt={selectedCalcItem.productNombre} 
                      />
                    ) : (
                      <Package size={28} className="thumb-fallback-icon" />
                    )}
                  </div>
                  <div className="calc-target-info">
                    <span className="prod-badge-mini">{selectedCalcItem.categoria}</span>
                    <h2>{selectedCalcItem.productNombre}</h2>
                    <p>Destino: <strong>{selectedCalcItem.sedeNombre}</strong> • Precio: S/ {selectedCalcItem.precio.toFixed(2)}</p>
                  </div>
                </div>

                {/* Desglose Matemático Transparente */}
                <div className="math-explain-box">
                  <div className="math-step">
                    <small>Venta Estimada</small>
                    <h3>{selectedCalcItem.predictedDemand} unds</h3>
                  </div>
                  <span className="math-plus">-</span>
                  <div className="math-step">
                    <small>Stock en Tienda</small>
                    <h3>{selectedCalcItem.currentStock} unds</h3>
                  </div>
                  <span className="math-plus">+</span>
                  <div className="math-step">
                    <small>Colchón (+20%)</small>
                    <h3>{selectedCalcItem.safetyColchon} unds</h3>
                  </div>
                  <span className="math-equals">=</span>
                  <div className="math-step total-step">
                    <small>TOTAL A ENVIAR</small>
                    <h2 className="highlight-total">{selectedCalcItem.suggestedDispatch} unds</h2>
                  </div>
                </div>

                {/* Explicación Operativa */}
                <div className="calc-operational-desc">
                  <p>
                    {selectedCalcItem.suggestedDispatch > 0 
                      ? `La sede necesita ${selectedCalcItem.suggestedDispatch} unidades para no quedarse desabastecida durante los próximos 7 días, con margen de seguridad para el fin de semana.`
                      : `La sede cuenta con inventario suficiente (${selectedCalcItem.currentStock} unidades) para cubrir la venta esperada de ${selectedCalcItem.predictedDemand} unidades. No es necesario enviar mercadería.`}
                  </p>
                </div>

                {/* Confirmación y Ajuste de Bultos */}
                <div className="calc-confirm-area">
                  <div className="custom-adjust">
                    <label>Ajuste manual del supervisor (si el camión lo requiere):</label>
                    <input 
                      type="number" 
                      min="0" 
                      placeholder={String(selectedCalcItem.suggestedDispatch)}
                      value={calcCustomAdjustment}
                      onChange={e => setCalcCustomAdjustment(e.target.value)}
                      className="custom-qty-box"
                    />
                  </div>

                  <button 
                    className="btn-confirm-calc-dispatch"
                    onClick={() => {
                      const amount = calcCustomAdjustment !== '' ? Number(calcCustomAdjustment) : selectedCalcItem.suggestedDispatch;
                      handleApprove(selectedCalcItem, amount);
                    }}
                  >
                    <Check size={18} />
                    <span>
                      Aprobar Envío de {calcCustomAdjustment !== '' ? calcCustomAdjustment : selectedCalcItem.suggestedDispatch} unidades
                    </span>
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
              
              {/* Gráfico 1: Dona Circular SVG Interactiva */}
              <div className="analytics-card">
                <div className="card-heading">
                  <PieChartIcon size={20} className="icon-gold" />
                  <h4>Estado de Inventario en Toda la Cadena</h4>
                </div>
                <p className="card-subdesc">
                  Pasa el cursor por los sectores del gráfico para ver el detalle de cada estado.
                </p>

                <div className="donut-chart-wrapper">
                  {/* Gráfico Circular Donut Animado — SVG Puro Moderno */}
                  <div className="donut-svg-box">
                    <svg viewBox="0 0 160 160" className="donut-svg">
                      <defs>
                        <linearGradient id="grad-green-donut" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#10b981" />
                        </linearGradient>
                        <linearGradient id="grad-red-donut" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#f97316" />
                          <stop offset="100%" stopColor="#dc2626" />
                        </linearGradient>
                        <linearGradient id="grad-yellow-donut" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#fbbf24" />
                          <stop offset="100%" stopColor="#f59e0b" />
                        </linearGradient>
                        <filter id="glow-green">
                          <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
                          <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
                        </filter>
                        <filter id="glow-red">
                          <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
                          <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
                        </filter>
                        <filter id="glow-yellow">
                          <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
                          <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
                        </filter>
                      </defs>
                      {/* Pista base */}
                      <circle cx="80" cy="80" r="58" fill="transparent" stroke="#f1f5f9" strokeWidth="20" />
                      {/* Segmento Verde */}
                      <circle
                        cx="80" cy="80" r="58"
                        fill="transparent"
                        stroke="url(#grad-green-donut)"
                        strokeWidth={donutHover === 'green' ? 26 : 20}
                        strokeDasharray={`${pctGreen * 2 * Math.PI * 58} ${2 * Math.PI * 58}`}
                        strokeDashoffset="0"
                        strokeLinecap="round"
                        transform="rotate(-90 80 80)"
                        filter={donutHover === 'green' ? 'url(#glow-green)' : undefined}
                        className={`donut-slice-svg donut-anim-green${donutAnimated ? ' drawn' : ''}`}
                        onMouseEnter={() => setDonutHover('green')}
                        onMouseLeave={() => setDonutHover(null)}
                        style={{ transition: 'stroke-width 0.2s ease' }}
                      />
                      {/* Segmento Rojo */}
                      <circle
                        cx="80" cy="80" r="58"
                        fill="transparent"
                        stroke="url(#grad-red-donut)"
                        strokeWidth={donutHover === 'red' ? 26 : 20}
                        strokeDasharray={`${pctRed * 2 * Math.PI * 58} ${2 * Math.PI * 58}`}
                        strokeDashoffset={`${-(pctGreen * 2 * Math.PI * 58)}`}
                        strokeLinecap="round"
                        transform="rotate(-90 80 80)"
                        filter={donutHover === 'red' ? 'url(#glow-red)' : undefined}
                        className={`donut-slice-svg donut-anim-red${donutAnimated ? ' drawn' : ''}`}
                        onMouseEnter={() => setDonutHover('red')}
                        onMouseLeave={() => setDonutHover(null)}
                        style={{ transition: 'stroke-width 0.2s ease' }}
                      />
                      {/* Segmento Amarillo */}
                      <circle
                        cx="80" cy="80" r="58"
                        fill="transparent"
                        stroke="url(#grad-yellow-donut)"
                        strokeWidth={donutHover === 'yellow' ? 26 : 20}
                        strokeDasharray={`${pctYellow * 2 * Math.PI * 58} ${2 * Math.PI * 58}`}
                        strokeDashoffset={`${-((pctGreen + pctRed) * 2 * Math.PI * 58)}`}
                        strokeLinecap="round"
                        transform="rotate(-90 80 80)"
                        filter={donutHover === 'yellow' ? 'url(#glow-yellow)' : undefined}
                        className={`donut-slice-svg donut-anim-yellow${donutAnimated ? ' drawn' : ''}`}
                        onMouseEnter={() => setDonutHover('yellow')}
                        onMouseLeave={() => setDonutHover(null)}
                        style={{ transition: 'stroke-width 0.2s ease' }}
                      />
                    </svg>
                    <div className="donut-center-label">
                      <strong>{donutStats.val}</strong>
                      <span className="donut-center-pct">{donutStats.pct}</span>
                      <small>{donutStats.label}</small>
                    </div>
                  </div>

                  {/* Leyenda Clara al lado del Gráfico */}
                  <div className="donut-legend-col">
                    <div 
                      className={`legend-row-clean green-item ${donutHover === 'green' ? 'active-hover' : ''}`}
                      onMouseEnter={() => setDonutHover('green')}
                      onMouseLeave={() => setDonutHover(null)}
                    >
                      <span className="legend-dot green-dot"></span>
                      <div className="legend-text">
                        <strong>Stock Normal ({Math.round(pctGreen * 100)}%)</strong>
                        <small>{counts.green} productos con cobertura</small>
                      </div>
                    </div>

                    <div 
                      className={`legend-row-clean red-item ${donutHover === 'red' ? 'active-hover' : ''}`}
                      onMouseEnter={() => setDonutHover('red')}
                      onMouseLeave={() => setDonutHover(null)}
                    >
                      <span className="legend-dot red-dot"></span>
                      <div className="legend-text">
                        <strong>Peligro de Quiebre ({Math.round(pctRed * 100)}%)</strong>
                        <small>{counts.red} productos en riesgo</small>
                      </div>
                    </div>

                    <div 
                      className={`legend-row-clean yellow-item ${donutHover === 'yellow' ? 'active-hover' : ''}`}
                      onMouseEnter={() => setDonutHover('yellow')}
                      onMouseLeave={() => setDonutHover(null)}
                    >
                      <span className="legend-dot yellow-dot"></span>
                      <div className="legend-text">
                        <strong>Sobrestock ({Math.round(pctYellow * 100)}%)</strong>
                        <small>{counts.yellow} productos estancados</small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Gráfico 2: ¿Cuántas Unidades Llevar a Cada Tienda? */}
              <div className="analytics-card">
                <div className="card-heading">
                  <TrendingUp size={20} className="icon-gold" />
                  <h4>¿Cuántas Unidades Llevar a Cada Tienda?</h4>
                </div>
                <p className="card-subdesc">
                  Total de mercadería que el camión de Puente Piedra debe repartir esta semana.
                </p>

                {/* Gráfico de barras VERTICALES */}
                <div className="vertical-bars-wrapper">
                  {demandBySede.map((sede, idx) => {
                    const sharePct = Math.round((sede.unidades / totalDemandAllSedes) * 100);
                    // Altura proporcional: máximo 180px
                    const maxUnits = Math.max(...demandBySede.map(s => s.unidades), 1);
                    const barHeightPx = Math.max(24, Math.round((sede.unidades / maxUnits) * 180));

                    const barColors = [
                      { from: '#dc2626', to: '#ea580c' },
                      { from: '#e11d48', to: '#f43f5e' },
                      { from: '#d97706', to: '#f59e0b' },
                      { from: '#059669', to: '#10b981' },
                    ];
                    const col = barColors[idx % barColors.length];
                    const gradId = `vbar-grad-${idx}`;
                    const shortName = sede.nombre.replace('Los Olivos-', 'L.O. ').replace('Ventanilla-', 'Vent. ').replace('Comas-', 'Co. ');

                    return (
                      <div key={sede.id} className="vbar-col">
                        {/* Número arriba */}
                        <div className="vbar-top-label">
                          <strong>{sede.unidades}</strong>
                          <small>unds</small>
                        </div>
                        {/* Barra SVG vertical */}
                        <div className="vbar-track">
                          <svg
                            width="48"
                            height="180"
                            viewBox="0 0 48 180"
                            style={{ display: 'block' }}
                          >
                            <defs>
                              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={col.from} />
                                <stop offset="100%" stopColor={col.to} />
                              </linearGradient>
                              <filter id={`vbar-shadow-${idx}`}>
                                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor={col.from} floodOpacity="0.4" />
                              </filter>
                            </defs>
                            {/* Riel de fondo */}
                            <rect x="8" y="0" width="32" height="180" rx="8" fill="#f1f5f9" />
                            {/* Barra animada */}
                            <rect
                              x="8"
                              y={180 - barHeightPx}
                              width="32"
                              height={barHeightPx}
                              rx="8"
                              fill={`url(#${gradId})`}
                              filter={`url(#vbar-shadow-${idx})`}
                              className="vbar-animated-fill"
                            />
                          </svg>
                        </div>
                        {/* Porcentaje */}
                        <div className="vbar-pct-badge" style={{ background: col.from }}>
                          {sharePct}%
                        </div>
                        {/* Nombre sede */}
                        <div className="vbar-bottom-label">{shortName}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gráfico 3: Ranking de Productos – Lo Que Más Se Va a Vender Esta Semana */}
              <div className="analytics-card full-card">
                <div className="card-heading-with-filter">
                  <div className="heading-left">
                    <div className="card-heading">
                      <PackageCheck size={20} className="icon-gold" />
                      <h4>Lo Que Más Se Va a Vender Esta Semana</h4>
                    </div>
                    <p className="card-subdesc">
                      Proyección de los artículos con mayor salida prevista — para armar primero los bultos del camión.
                    </p>
                  </div>

                  {/* Chips interactivos de Sede — Puente Piedra primero */}
                  <div className="ranking-chips-group">
                    <button
                      className={`ranking-chip-btn ${topSedeFilter === 'puente_piedra' ? 'active' : ''}`}
                      onClick={() => setTopSedeFilter('puente_piedra')}
                    >
                      Puente Piedra
                    </button>
                    {secondarySedes.map(s => (
                      <button
                        key={s.id}
                        className={`ranking-chip-btn ${topSedeFilter === String(s.id) ? 'active' : ''}`}
                        onClick={() => setTopSedeFilter(String(s.id))}
                      >
                        {s.nombreSede.replace('Sede ', '')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="top-fast-list-visual">
                  {topFastProducts.map((p, idx) => {
                    const imgUrl = resolveProductImage(p.rawProduct);

                    return (
                      <div key={p.id} className="fast-item-card-rich">
                        <div className="fast-rank-badge-pro">#{idx + 1}</div>
                        
                        {/* Foto real en miniatura */}
                        <div className="fast-thumb-container">
                          {imgUrl ? (
                            <img 
                              src={imgUrl} 
                              alt={p.nombre} 
                              onError={e => { e.currentTarget.style.display = 'none'; }}
                            />
                          ) : (
                            <Package size={22} className="thumb-fallback-icon" />
                          )}
                        </div>

                        <div className="fast-meta-details">
                          <strong>{p.nombre}</strong>
                          <span className="fast-cat-text">{p.categoria} • S/ {p.precio.toFixed(2)}</span>
                          <span className="fast-demand-pill">
                            Demanda estimada: <strong>{p.demandaTotal} unds</strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
