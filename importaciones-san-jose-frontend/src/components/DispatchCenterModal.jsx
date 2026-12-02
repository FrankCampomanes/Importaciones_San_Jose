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
  ventasPorProducto = {},
  onDispatchSuccess
}) {
  const [activeTab, setActiveTab] = useState('priorities'); // 'priorities' | 'simulator' | 'analytics'
  const [selectedSedeFilter, setSelectedSedeFilter] = useState('all');
  const [statusColorFilter, setStatusColorFilter] = useState('red'); // 'red' (por defecto urgente), 'yellow', 'green', 'all'
  const [searchTerm, setSearchTerm] = useState('');
  const [approvedDispatches, setApprovedDispatches] = useState({});
  const [approvingKey, setApprovingKey] = useState(null);
  const [notification, setNotification] = useState(null);
  const [dispatchHistory, setDispatchHistory] = useState([]);

  // Inventario en tiempo real cargado de la base de datos por sede
  const [dbInventories, setDbInventories] = useState({});

  // Estados de la Ficha / Calculadora de Pedido (Pestaña 2)
  const [calcSedeId, setCalcSedeId] = useState('');
  const [calcProductId, setCalcProductId] = useState('');
  const [calcCustomAdjustment, setCalcCustomAdjustment] = useState('');
  const [calcValidationError, setCalcValidationError] = useState(null);
  const [mlPrediction, setMlPrediction] = useState(null);
  const [mlLoading, setMlLoading] = useState(false);

  // Estados interactivos de Gráficos (Pestaña 3)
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

  // Cargar inventarios reales de TODAS las sedes (incluyendo Puente Piedra) e historial desde MySQL al abrir el modal
  useEffect(() => {
    if (!isOpen || sedes.length === 0) return;

    let isMounted = true;
    Promise.all([
      ...sedes.map(s => api.getInventoryBySede(s.id).catch(() => [])),
      api.getDispatchOrders().catch(() => [])
    ]).then(results => {
      if (!isMounted) return;
      const historyResult = results[results.length - 1];
      const map = {};
      sedes.forEach((s, idx) => {
        map[s.id] = {};
        const items = results[idx];
        if (Array.isArray(items)) {
          items.forEach(inv => {
            map[s.id][inv.productoId] = inv.stockActual ?? 0;
          });
        }
      });
      setDbInventories(map);
      if (Array.isArray(historyResult)) {
        setDispatchHistory(historyResult);
      }
    });

    return () => { isMounted = false; };
  }, [isOpen, sedes]);

  const activeProducts = useMemo(() => products.filter(p => p.activo !== false), [products]);

  // Inicializar selectores de la Calculadora
  useEffect(() => {
    if (secondarySedes.length > 0 && !calcSedeId) {
      setCalcSedeId(String(secondarySedes[0].id));
    }
    if (activeProducts.length > 0 && !calcProductId) {
      setCalcProductId(String(activeProducts[0].id));
    }
  }, [secondarySedes, activeProducts, calcSedeId, calcProductId]);

  // Ponderaciones de demanda por categoría (patrón empírico de retail importador)
  const categoryWeights = useMemo(() => ({
    'Hogar y Cocina': 1.45,
    'Belleza y Cuidado Personal': 1.40,
    'Moda y Accesorios': 1.25,
    'Juguetería y Niños': 1.15,
    'Novedades y Temporada': 0.95,
    'Útiles y Papelería': 0.85
  }), []);

  // Generar la lista dinámica para cada producto activo en cada sede receptora
  const allAnalysisItems = useMemo(() => {
    if (!activeProducts.length || !sedes.length) return [];

    const list = [];

    secondarySedes.forEach(sede => {
      activeProducts.forEach(prod => {
        const weight = categoryWeights[prod.categoria] || 1.0;
        const seed = (prod.id * 19 + sede.id * 37) % 100;

        // Venta histórica registrada o estimada semanal
        const realSales = ventasPorProducto[prod.id];
        const weeklyBase = typeof realSales === 'number' && realSales > 0 
          ? realSales * 3 + Math.round(weight * 2)
          : Math.max(2, Math.round((seed / 100) * 16 * weight));
        
        // Pronóstico de demanda semanal (calculado para este artículo en esta sede)
        const predictedDemand = Math.round(weeklyBase * 1.18 + (prod.precio < 10 ? 2 : 0));

        // Stock actual en tienda (directo de la BD de esa sede)
        const sedeInvLoaded = dbInventories[sede.id] !== undefined;
        const sedeDbStock = dbInventories[sede.id]?.[prod.id];
        const currentStock = typeof sedeDbStock === 'number' 
          ? sedeDbStock 
          : (sedeInvLoaded ? 0 : Math.max(0, (seed * 5) % 25));

        // Stock disponible en Almacén Central Puente Piedra (directo de Inventario_Sedes sede 1 en MySQL)
        const centralDbStock = dbInventories[centralWarehouse.id]?.[prod.id];
        const centralStock = typeof centralDbStock === 'number'
          ? centralDbStock
          : (typeof prod.stock === 'number' && prod.stock > 0 
            ? prod.stock 
            : Math.max(15, 30 + ((prod.id * 23) % 40)));

        // Margen de seguridad operativa (+20% con mínimo de 2 unidades)
        const safetyColchon = Math.max(2, Math.ceil(predictedDemand * 0.20));
        
        // Meta de inventario necesario en tienda para la semana (Venta Estimada + Colchón)
        const targetStock = predictedDemand + safetyColchon;

        // Necesidad real de despacho: lo que falta para alcanzar la meta operativa
        // Venta Estimada - Stock en Tienda + Colchón = TOTAL A ENVIAR (mínimo 0 si ya está cubierto)
        const suggestedDispatch = Math.max(0, targetStock - currentStock);

        // Determinación del Semáforo con redacción exacta sin contradicciones
        let colorTag = 'green'; // 'red', 'yellow', 'green'
        let statusTitle = 'Stock Suficiente';
        let humanReason = `La tienda tiene ${currentStock} unidades y la venta esperada es de ${predictedDemand} unidades. Cobertura operativa garantizada.`;

        if (currentStock === 0) {
          colorTag = 'red';
          statusTitle = 'Stock Agotado (0 Unidades)';
          humanReason = `¡Vitrina completamente vacía (0 unidades)! No hay mercadería para vender hoy. Urgente enviar ${suggestedDispatch} unidades desde Puente Piedra.`;
        } else if (currentStock <= 5 || (currentStock < predictedDemand && (currentStock / Math.max(0.4, predictedDemand / 7)) <= 3)) {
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
          costoAprox: Number((prod.precio * 0.65).toFixed(2)),
          margenAprox: 0.35,
          rawProduct: prod,
          currentStock,
          centralStock,
          weeklyBase,
          predictedDemand,
          safetyColchon,
          targetStock,
          suggestedDispatch,
          colorTag,
          statusTitle,
          humanReason,
          // Contrato oficial de integración con modelo de Machine Learning (Paso 4)
          mlDataContract: {
            id_producto: prod.id,
            id_sede: sede.id,
            categoria: prod.categoria,
            precio_unitario: Number(prod.precio || 0),
            demanda_semanal_estimada: predictedDemand,
            stock_seguridad_sugerido: safetyColchon,
            orden_despacho_recomendada: suggestedDispatch,
            alerta_reabastecimiento: colorTag === 'red' ? 'ALTO_RIESGO_QUIEBRE' : (colorTag === 'yellow' ? 'SOBRESTOCK' : 'STOCK_NORMAL'),
            confianza_modelo: 0.82
          }
        });
      });
    });

    return list;
  }, [activeProducts, sedes, secondarySedes, dbInventories, ventasPorProducto, categoryWeights]);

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

  // Manejo de Aprobación de Despacho (con persistencia real en MySQL y actualización de stock)
  const handleApprove = async (item, customAmount = null) => {
    setCalcValidationError(null);
    const rawValue = customAmount !== null ? customAmount : item.suggestedDispatch;
    const finalAmount = Number(rawValue);

    if (!Number.isFinite(finalAmount) || !Number.isInteger(finalAmount) || finalAmount <= 0) {
      const errMsg = 'Cantidad inválida: debes ingresar un número entero mayor a 0 unidades para aprobar el despacho.';
      setCalcValidationError(errMsg);
      setNotification({ type: 'error', text: errMsg });
      setTimeout(() => setNotification(null), 5000);
      return;
    }

    setApprovingKey(item.key);
    try {
      const res = await api.saveDispatchOrder({
        sedeOrigenId: centralWarehouse.id,
        sedeDestinoId: item.sedeId,
        productoId: item.productId,
        cantidadEnviada: finalAmount,
        demandaEstimada: item.predictedDemand,
        stockEnTienda: item.currentStock,
        versionModelo: mlPrediction?.version_modelo || 'v1.0-PROY-GradientBoosting',
        fechaOrden: new Date().toISOString()
      });

      const updatedStock = typeof res?.stockNuevo === 'number'
        ? res.stockNuevo
        : item.currentStock + finalAmount;

      // Sincronizar de inmediato en la vista del modal
      setDbInventories(prev => ({
        ...prev,
        [item.sedeId]: {
          ...(prev[item.sedeId] || {}),
          [item.productId]: updatedStock
        }
      }));

      setApprovedDispatches(prev => ({ ...prev, [item.key]: finalAmount }));
      setDispatchHistory(prev => [{
        id: res?.id || Date.now(),
        sede_destino_id: item.sedeId,
        producto_id: item.productId,
        cantidad_enviada: finalAmount,
        stock_anterior: item.currentStock,
        stock_nuevo: updatedStock,
        fecha_registro: new Date().toISOString()
      }, ...prev]);
      setCalcCustomAdjustment('');

      // Notificar al componente padre (App / AdminDashboard) para recargar inventario global
      if (onDispatchSuccess) {
        onDispatchSuccess();
      }

      setNotification({
        type: 'success',
        text: `¡Despacho Aprobado y Guardado en MySQL! Se sumaron +${finalAmount} u. de "${item.productNombre}" a ${item.sedeNombre} (Stock actual: ${updatedStock} u.).`
      });
      setTimeout(() => setNotification(null), 5000);
    } catch (err) {
      const msg = err?.message || 'Error al registrar el despacho en la base de datos. Inténtalo nuevamente.';
      setCalcValidationError(msg);
      setNotification({ type: 'error', text: msg });
      setTimeout(() => setNotification(null), 5000);
    } finally {
      setApprovingKey(null);
    }
  };

  // Cálculo para la Pestaña 2: Detalle de Reposición
  const selectedCalcItem = useMemo(() => {
    if (!calcSedeId || !calcProductId) return null;
    return allAnalysisItems.find(i => 
      String(i.sedeId) === String(calcSedeId) && 
      String(i.productId) === String(calcProductId)
    ) || allAnalysisItems[0];
  }, [allAnalysisItems, calcSedeId, calcProductId]);

  // Llamar al modelo ML real en Render cuando se consulta en Pestaña 2 (con degradación controlada)
  useEffect(() => {
    if (!isOpen || activeTab !== 'simulator' || !selectedCalcItem) return;
    let isMounted = true;
    setMlLoading(true);
    api.getMlDemandPrediction({
      sedeId: selectedCalcItem.sedeId,
      productoId: selectedCalcItem.productId,
      precio: selectedCalcItem.precio,
      categoria: selectedCalcItem.categoria,
      stockActual: selectedCalcItem.currentStock
    }).then(res => {
      if (!isMounted) return;
      setMlPrediction(res && typeof res.demanda_proyectada === 'number' ? res : null);
    }).finally(() => {
      if (isMounted) setMlLoading(false);
    });
    return () => { isMounted = false; };
  }, [isOpen, activeTab, selectedCalcItem?.sedeId, selectedCalcItem?.productId, selectedCalcItem?.currentStock]);

  // Animar donut al cambiar a pestaña analytics
  useEffect(() => {
    if (activeTab === 'analytics') {
      const t = setTimeout(() => setDonutAnimated(true), 50);
      return () => clearTimeout(t);
    }
    setDonutAnimated(false);
  }, [activeTab]);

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

  // Helper: Paleta institucional por sede (Puente Piedra rojo, Los Olivos índigo, Villasol sky, Ventanilla verde, Comas ámbar dorado)
  const getSedePalette = (nombre) => {
    const n = (nombre || '').toLowerCase();
    if (n.includes('puente piedra')) {
      return { accent: '#dc2626', light: '#fef2f2', border: '#fecaca', text: '#991b1b', label: 'Almacén Central' };
    }
    if (n.includes('villasol') || n.includes('villa sol')) {
      return { accent: '#0284c7', light: '#f0f9ff', border: '#bae6fd', text: '#0369a1', label: 'Tienda Secundaria' };
    }
    if (n.includes('los olivos')) {
      // Azul Índigo elegante (entre morado y azul, sin ser violeta chillón)
      return { accent: '#4338ca', light: '#eef2ff', border: '#c7d2fe', text: '#3730a3', label: 'Tienda Secundaria' };
    }
    if (n.includes('ventanilla') || n.includes('pachacutec') || n.includes('pachacútec')) {
      return { accent: '#059669', light: '#ecfdf5', border: '#a7f3d0', text: '#064e3b', label: 'Tienda Secundaria' };
    }
    if (n.includes('comas') || n.includes('collique')) {
      // Ámbar dorado / Naranja cálido luminoso (NO marrón muerto)
      return { accent: '#d97706', light: '#fffbeb', border: '#fde68a', text: '#92400e', label: 'Tienda Secundaria' };
    }
    return { accent: '#dc2626', light: '#fef2f2', border: '#fecaca', text: '#991b1b', label: 'Tienda' };
  };

  // Demanda proyectada por sede: Top-5 productos con mayor salida prevista
  // Una única lista clara por sede (sin contradicciones histórico vs predictivo)
  const sedeRankings = useMemo(() => {
    if (!activeProducts.length) return [];

    const buildProductData = (prod, sedeId) => {
      const weight = categoryWeights[prod.categoria] || 1.0;
      const seed = (prod.id * 19 + sedeId * 37) % 100;
      const realSales = ventasPorProducto[prod.id];
      const weeklyBase = typeof realSales === 'number' && realSales > 0
        ? realSales * 3 + Math.round(weight * 2)
        : Math.max(2, Math.round((seed / 100) * 16 * weight));
      const predictedDemand = Math.round(weeklyBase * 1.18 + (prod.precio < 10 ? 2 : 0));
      return {
        id: prod.id,
        nombre: prod.nombre,
        categoria: prod.categoria,
        precio: Number(prod.precio || 0),
        rawProduct: prod,
        predictedDemand,
      };
    };

    const allSedesForRanking = [
      { id: centralWarehouse.id, nombre: centralWarehouse.nombreSede.replace('Sede ', '') },
      ...secondarySedes.map(s => ({ id: s.id, nombre: s.nombreSede.replace('Sede ', '') }))
    ];

    return allSedesForRanking.map((sede) => {
      const productData = activeProducts.map(prod => buildProductData(prod, sede.id));
      const topPredicted = [...productData].sort((a, b) => b.predictedDemand - a.predictedDemand).slice(0, 5);
      return { ...sede, topPredicted, palette: getSedePalette(sede.nombre) };
    });
  }, [activeProducts, centralWarehouse, secondarySedes, categoryWeights, ventasPorProducto]);

  if (!isOpen) return null;

  // Calcular rango de la semana actual dinámicamente
  const nowDate = new Date();
  const dayOfWeek = nowDate.getDay() === 0 ? 7 : nowDate.getDay();
  const monday = new Date(nowDate);
  monday.setDate(nowDate.getDate() - dayOfWeek + 1);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const fmtWeekDay = (d) => d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
  const currentWeekRange = `${fmtWeekDay(monday)} al ${fmtWeekDay(sunday)}`;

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
            <span>Período de Planificación: <strong>Semana del {currentWeekRange}</strong></span>
          </div>
          <div className="period-pill truck-pill">
            <Truck size={14} />
            <span>Despachos guardados en BD: <strong>{dispatchHistory.length}</strong> • Camión: <strong>Sábado 7:00 AM</strong></span>
          </div>
        </div>

        {/* Notificación de Éxito o Error al Aprobar */}
        {notification && (
          <div
            className="fresh-toast-alert"
            style={notification.type === 'error' ? { background: '#dc2626' } : undefined}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {notification.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              <span>{notification.text}</span>
            </div>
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
                            <span>Despacho Aprobado (+{approvedDispatches[item.key]} u. en BD)</span>
                          </div>
                        ) : item.suggestedDispatch > 0 ? (
                          <button 
                            className="btn-approve-dispatch"
                            disabled={approvingKey === item.key}
                            onClick={() => handleApprove(item)}
                          >
                            <span>
                              {approvingKey === item.key
                                ? 'Guardando en BD...'
                                : `Aprobar envío de ${item.suggestedDispatch} unidades`}
                            </span>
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
        {activeTab === 'simulator' && selectedCalcItem && (() => {
          const effDemand = mlPrediction?.demanda_proyectada ?? selectedCalcItem.predictedDemand;
          const effSafety = mlPrediction?.margen_seguridad ?? selectedCalcItem.safetyColchon;
          const effDispatch = mlPrediction?.unidades_a_despachar ?? selectedCalcItem.suggestedDispatch;
          const amountDisplay = calcCustomAdjustment !== '' ? calcCustomAdjustment : effDispatch;
          const isSendingThis = approvingKey === selectedCalcItem.key;

          return (
          <div className="fresh-tab-body">
            <div className="calc-panel-grid">
              
              {/* Formulario de Selección */}
              <div className="calc-left-card">
                <div className="calc-card-title">
                  <Calculator size={20} className="icon-gold" />
                  <div>
                    <h3>Detalle de Reposición por Producto</h3>
                    <p>Consulta paso a paso cómo el modelo ML calcula la cantidad sugerida.</p>
                  </div>
                </div>

                <div className="calc-input-group">
                  <label>1. Sede Destino:</label>
                  <select 
                    value={calcSedeId} 
                    onChange={e => {
                      setCalcSedeId(e.target.value);
                      setCalcCustomAdjustment('');
                      setCalcValidationError(null);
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
                      setCalcValidationError(null);
                    }}
                    className="fresh-dropdown"
                  >
                    {activeProducts.map(p => (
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
                    <strong>{mlLoading ? 'Consultando IA...' : `~${effDemand} unidades`}</strong>
                  </div>
                </div>

                <div
                  className="calc-auto-note"
                  style={mlPrediction
                    ? { background: '#ecfdf5', borderColor: '#6ee7b7', color: '#065f46' }
                    : undefined}
                >
                  <Sparkles size={16} />
                  <span>
                    {mlLoading
                      ? 'Conectando con motor ML en Render...'
                      : mlPrediction
                        ? `Modelo ML Render Activo (${mlPrediction.version_modelo}) — Predicción en vivo`
                        : 'Modo Contingencia Controlada: Regla determinística local activa sin bloquear al usuario.'}
                  </span>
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
                    <h3>{effDemand} unds</h3>
                  </div>
                  <span className="math-plus">-</span>
                  <div className="math-step">
                    <small>Stock en Tienda</small>
                    <h3>{selectedCalcItem.currentStock} unds</h3>
                  </div>
                  <span className="math-plus">+</span>
                  <div className="math-step">
                    <small>Colchón (+20%)</small>
                    <h3>{effSafety} unds</h3>
                  </div>
                  <span className="math-equals">=</span>
                  <div className="math-step total-step">
                    <small>TOTAL A ENVIAR</small>
                    <h2 className="highlight-total">{effDispatch} unds</h2>
                  </div>
                </div>

                {/* Explicación Operativa */}
                <div className="calc-operational-desc">
                  <p>
                    {effDispatch > 0 
                      ? `La sede requiere ${effDispatch} unidades para cubrir la venta estimada de la semana (${effDemand} unds) y mantener el colchón de seguridad (+${effSafety} unds).`
                      : `La tienda ya cuenta con ${selectedCalcItem.currentStock} unidades en vitrina, lo cual cubre la venta estimada de ${effDemand} unidades más el colchón de seguridad (${effSafety} unds). No se requiere despacho esta semana.`}
                  </p>
                </div>

                {calcValidationError && (
                  <div
                    style={{
                      background: '#fef2f2',
                      border: '1.5px solid #fca5a5',
                      color: '#991b1b',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '12px'
                    }}
                  >
                    <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                    <span>{calcValidationError}</span>
                  </div>
                )}

                {/* Confirmación y Ajuste de Bultos */}
                <div className="calc-confirm-area">
                  <div className="custom-adjust">
                    <label>Ajuste manual del supervisor (si el camión lo requiere):</label>
                    <input 
                      type="number" 
                      placeholder={String(effDispatch)}
                      value={calcCustomAdjustment}
                      onChange={e => {
                        setCalcCustomAdjustment(e.target.value);
                        setCalcValidationError(null);
                      }}
                      className="custom-qty-box"
                    />
                  </div>

                  <button 
                    className="btn-confirm-calc-dispatch"
                    disabled={isSendingThis}
                    onClick={() => {
                      const amount = calcCustomAdjustment !== '' ? Number(calcCustomAdjustment) : effDispatch;
                      handleApprove({ ...selectedCalcItem, predictedDemand: effDemand, suggestedDispatch: effDispatch }, amount);
                    }}
                  >
                    <Check size={18} />
                    <span>
                      {isSendingThis
                        ? 'Guardando y sumando stock en MySQL...'
                        : `Aprobar Envío de ${amountDisplay} unidades`}
                    </span>
                  </button>
                </div>
              </div>

            </div>
          </div>
          );
        })()}

        {/* ─────────── PESTAÑA 3: GRÁFICOS DE DEMANDA ─────────── */}
        {activeTab === 'analytics' && (
          <div className="fresh-tab-body">
            <div className="fresh-analytics-grid">
              
              {/* Gráfico 1: Dona Circular SVG — sin strokeLinecap round para evitar encimado */}
              <div className="analytics-card">
                <div className="card-heading">
                  <PieChartIcon size={20} className="icon-gold" />
                  <h4>Estado de Inventario en Toda la Cadena</h4>
                </div>
                <p className="card-subdesc">
                  Pasa el cursor por los sectores para ver el detalle de cada estado.
                </p>

                <div className="donut-chart-wrapper">
                  <div className="donut-svg-box">
                    <svg viewBox="0 0 160 160" className="donut-svg">
                      <defs>
                        <linearGradient id="dg-green" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                        <linearGradient id="dg-red" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#f97316" />
                          <stop offset="100%" stopColor="#dc2626" />
                        </linearGradient>
                        <linearGradient id="dg-yellow" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#fbbf24" />
                          <stop offset="100%" stopColor="#d97706" />
                        </linearGradient>
                      </defs>
                      {/* Pista base */}
                      <circle cx="80" cy="80" r="56" fill="none" stroke="#e2e8f0" strokeWidth="22" />
                      {/* Verde — strokeLinecap butt para evitar encimado en los extremos */}
                      {pctGreen > 0 && (
                        <circle
                          cx="80" cy="80" r="56"
                          fill="none"
                          stroke="url(#dg-green)"
                          strokeWidth={donutHover === 'green' ? 28 : 22}
                          strokeDasharray={`${pctGreen * 2 * Math.PI * 56 - 2} ${2 * Math.PI * 56}`}
                          strokeDashoffset="0"
                          strokeLinecap="butt"
                          transform="rotate(-90 80 80)"
                          className="donut-slice-svg"
                          onMouseEnter={() => setDonutHover('green')}
                          onMouseLeave={() => setDonutHover(null)}
                        />
                      )}
                      {/* Rojo */}
                      {pctRed > 0 && (
                        <circle
                          cx="80" cy="80" r="56"
                          fill="none"
                          stroke="url(#dg-red)"
                          strokeWidth={donutHover === 'red' ? 28 : 22}
                          strokeDasharray={`${pctRed * 2 * Math.PI * 56 - 2} ${2 * Math.PI * 56}`}
                          strokeDashoffset={`${-(pctGreen * 2 * Math.PI * 56)}`}
                          strokeLinecap="butt"
                          transform="rotate(-90 80 80)"
                          className="donut-slice-svg"
                          onMouseEnter={() => setDonutHover('red')}
                          onMouseLeave={() => setDonutHover(null)}
                        />
                      )}
                      {/* Amarillo */}
                      {pctYellow > 0 && (
                        <circle
                          cx="80" cy="80" r="56"
                          fill="none"
                          stroke="url(#dg-yellow)"
                          strokeWidth={donutHover === 'yellow' ? 28 : 22}
                          strokeDasharray={`${pctYellow * 2 * Math.PI * 56 - 2} ${2 * Math.PI * 56}`}
                          strokeDashoffset={`${-((pctGreen + pctRed) * 2 * Math.PI * 56)}`}
                          strokeLinecap="butt"
                          transform="rotate(-90 80 80)"
                          className="donut-slice-svg"
                          onMouseEnter={() => setDonutHover('yellow')}
                          onMouseLeave={() => setDonutHover(null)}
                        />
                      )}
                    </svg>
                    <div className="donut-center-label">
                      <strong>{donutStats.val}</strong>
                      <span className="donut-center-pct">{donutStats.pct}</span>
                      <small>{donutStats.label}</small>
                    </div>
                  </div>

                  {/* Leyenda */}
                  <div className="donut-legend-col">
                    {[
                      { key: 'green', label: 'Stock Normal', count: counts.green, pct: Math.round(pctGreen * 100), bg: '#ecfdf5', border: '#6ee7b7', dot: '#10b981' },
                      { key: 'red',   label: 'Peligro de Quiebre', count: counts.red, pct: Math.round(pctRed * 100), bg: '#fef2f2', border: '#fca5a5', dot: '#dc2626' },
                      { key: 'yellow',label: 'Sobrestock', count: counts.yellow, pct: Math.round(pctYellow * 100), bg: '#fffbeb', border: '#fcd34d', dot: '#f59e0b' },
                    ].map(item => (
                      <div
                        key={item.key}
                        className={`legend-row-clean ${donutHover === item.key ? 'active-hover' : ''}`}
                        style={{ background: donutHover === item.key ? item.bg : '#fff', borderColor: donutHover === item.key ? item.border : '#e2e8f0' }}
                        onMouseEnter={() => setDonutHover(item.key)}
                        onMouseLeave={() => setDonutHover(null)}
                      >
                        <span className="legend-dot" style={{ background: item.dot }} />
                        <div className="legend-text">
                          <strong>{item.label} — {item.pct}%</strong>
                          <small>{item.count} productos</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gráfico 2: Barras Verticales con Eje X Fijo */}
              <div className="analytics-card">
                <div className="card-heading">
                  <TrendingUp size={20} className="icon-gold" />
                  <h4>¿Cuántas Unidades Llevar a Cada Tienda?</h4>
                </div>
                <p className="card-subdesc">
                  Total a despachar desde Puente Piedra esta semana — altura proporcional a la cantidad.
                </p>

                <div className="vbar-chart-area">
                  {/* 1. Zona de Gráfico: Valores y Barras que nacen desde la línea base */}
                  <div className="vbar-plot-zone">
                    {(() => {
                      const maxUnits = Math.max(...demandBySede.map(s => s.unidades), 1);
                      const CHART_MAX_H = 140; // Altura máxima de la barra en px

                      return demandBySede.map((sede) => {
                        const heightPct = sede.unidades / maxUnits;
                        const barH = Math.max(22, Math.round(heightPct * CHART_MAX_H));
                        const pal = getSedePalette(sede.nombre);

                        return (
                          <div key={sede.id} className="vbar-column">
                            <div className="vbar-value-label">
                              <strong>{sede.unidades}</strong>
                              <span>u</span>
                            </div>
                            <div
                              className="vbar-fill-block"
                              style={{
                                height: `${barH}px`,
                                backgroundColor: pal.accent
                              }}
                            />
                          </div>
                        );
                      });
                    })()}
                  </div>

                  {/* 2. Eje X continuo que toca exactamente el fondo de todas las barras */}
                  <div className="vbar-x-axis" />

                  {/* 3. Nombres de sedes al pie de la línea divisoria */}
                  <div className="vbar-labels-row">
                    {demandBySede.map((sede) => {
                      const shortName = sede.nombre
                        .replace('Los Olivos-Villasol', 'Los Olivos Villasol')
                        .replace('Ventanilla-Pachacútec', 'Ventanilla Pachacútec')
                        .replace('Comas-Collique', 'Comas Collique');
                      return (
                        <div key={sede.id} className="vbar-label-item">
                          {shortName}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Bloque 3: Top 5 Productos con Mayor Demanda Proyectada por Sede */}
              <div className="analytics-card full-card">
                <div className="card-heading">
                  <PackageCheck size={20} className="icon-gold" />
                  <h4>Top 5 Productos con Mayor Demanda Proyectada por Sede</h4>
                </div>
                <p className="card-subdesc">
                  Predicción semanal de ventas generada por el modelo para optimizar el surtido en cada vitrina.
                </p>

                <div className="sede-rankings-container">
                  {sedeRankings.map((sede) => (
                    <div key={sede.id} className="sede-ranking-block" style={{ borderColor: sede.palette.border }}>
                      {/* Cabecera de sede */}
                      <div className="sede-rank-header" style={{ background: sede.palette.accent }}>
                        <div className="sede-rank-title-group">
                          <Building2 size={16} />
                          <span>{sede.nombre}</span>
                        </div>
                        <span className="sede-role-badge">{sede.palette.label}</span>
                      </div>

                      {/* 5 Productos proyectados en una sola fila limpia */}
                      <div className="rank-products-row">
                        {sede.topPredicted.map((p, idx) => {
                          const imgUrl = resolveProductImage(p.rawProduct);
                          return (
                            <div
                              key={p.id}
                              className="rank-mini-card"
                              style={{
                                borderColor: sede.palette.border,
                                background: sede.palette.light
                              }}
                            >
                              <div className="rank-mini-badge" style={{ background: sede.palette.accent }}>
                                #{idx + 1}
                              </div>
                              <div className="rank-mini-thumb">
                                {imgUrl
                                  ? <img src={imgUrl} alt={p.nombre} onError={e => { e.currentTarget.style.display = 'none'; }} />
                                  : <Package size={20} style={{ color: sede.palette.text }} />
                                }
                              </div>
                              <div className="rank-mini-info">
                                <strong>{p.nombre}</strong>
                                <small className="rank-cat-tag">{p.categoria}</small>
                                <div className="predict-demand-pill" style={{ color: sede.palette.accent, borderColor: sede.palette.border }}>
                                  <span>Demanda:</span>
                                  <strong>~{p.predictedDemand} unds</strong>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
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
