/**
 * consolidar_dataset_proy.js
 * Extrae todas las compras reales de Aiven MySQL y las combina con el histórico simulado coherente.
 * Genera 'dataset_demanda_san_jose.csv' con las 16 columnas exactas del Contrato de Datos.
 */
const fs = require('fs');

const orders = JSON.parse(fs.readFileSync('orders_aiven_dump.json', 'utf8'));
const products = JSON.parse(fs.readFileSync('products_cache.json', 'utf8'));

const prodMap = {};
products.forEach(p => {
  prodMap[p.id] = p;
});

const sedesMap = {
  1: 'Sede Puente Piedra (Principal)',
  2: 'Sede Los Olivos',
  3: 'Sede Los Olivos - Villasol',
  4: 'Sede Ventanilla - Pachacútec',
  5: 'Sede Comas - Collique'
};

const diasSemana = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getWeekNumber(d) {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return weekNo;
}

// 1. Convertir los 251 pedidos de Aiven a filas del dataset
const realRows = [];
let totalRealItems = 0;

orders.forEach(order => {
  const fechaObj = new Date(order.fechaHora);
  const diaSemanaStr = diasSemana[fechaObj.getDay()];
  const esFinDeSemana = (diaSemanaStr === 'Saturday' || diaSemanaStr === 'Sunday') ? 1 : 0;
  const semanaIso = getWeekNumber(fechaObj);
  const semanaDelMes = Math.min(4, Math.ceil(fechaObj.getDate() / 7));
  const idSede = order.sedeId || 1;
  const nombreSede = order.sedeNombre || sedesMap[idSede] || 'Sede Puente Piedra (Principal)';
  const metodoEntrega = order.metodoEntrega || 'Recojo en Tienda';

  const detalles = Array.isArray(order.detalles) ? order.detalles : [];
  detalles.forEach(det => {
    totalRealItems++;
    const prod = prodMap[det.productoId] || {
      id: det.productoId,
      nombre: det.productoNombre || 'Producto General',
      categoria: 'Hogar y Cocina',
      costoAdquisicion: parseFloat((det.precioUnitario * 0.65).toFixed(2))
    };

    const row = {
      id_venta: order.id,
      fecha_hora: order.fechaHora ? order.fechaHora.replace('T', ' ').slice(0, 19) : '2026-11-29 12:00:00',
      dia_semana: diaSemanaStr,
      es_fin_de_semana: esFinDeSemana,
      semana_iso: semanaIso,
      semana_del_mes: semanaDelMes,
      id_sede: idSede,
      nombre_sede: nombreSede,
      id_producto: det.productoId,
      nombre_producto: det.productoNombre || prod.nombre,
      categoria: prod.categoria || 'Hogar y Cocina',
      precio_unitario: Number(det.precioUnitario || 0).toFixed(2),
      costo_unitario: Number(prod.costoAdquisicion || (det.precioUnitario * 0.65)).toFixed(2),
      cantidad: det.cantidad || 1,
      metodo_entrega: metodoEntrega,
      origen: 'real'
    };
    realRows.push(row);
  });
});

console.log(`[Extracción Aiven] ${orders.length} pedidos reales procesados -> ${realRows.length} filas reales.`);

// 2. Leer las filas simuladas coherentes previas
const prevCsv = fs.readFileSync('dataset_demanda_san_jose.csv', 'utf8').split('\n').map(l => l.trim()).filter(Boolean);
const header = prevCsv[0];
const simRows = [];

for (let i = 1; i < prevCsv.length; i++) {
  const parts = prevCsv[i].split(',');
  if (parts[parts.length - 1] === 'simulado') {
    simRows.push(prevCsv[i]);
  }
}

console.log(`[Histórico Simulado] ${simRows.length} filas históricas simuladas preservadas.`);

// 3. Escribir el nuevo dataset_demanda_san_jose.csv consolidado
const outLines = [header];

// Agregar todas las filas reales
realRows.forEach(r => {
  const line = [
    r.id_venta,
    r.fecha_hora,
    r.dia_semana,
    r.es_fin_de_semana,
    r.semana_iso,
    r.semana_del_mes,
    r.id_sede,
    `"${r.nombre_sede}"`,
    r.id_producto,
    `"${r.nombre_producto}"`,
    `"${r.categoria}"`,
    r.precio_unitario,
    r.costo_unitario,
    r.cantidad,
    `"${r.metodo_entrega}"`,
    r.origen
  ].join(',');
  outLines.push(line);
});

// Agregar las filas simuladas
simRows.forEach(line => {
  outLines.push(line);
});

fs.writeFileSync('dataset_demanda_san_jose.csv', outLines.join('\n') + '\n', 'utf8');
fs.writeFileSync('archivos_md_quehiceenlauni/dataset_demanda_san_jose.csv', outLines.join('\n') + '\n', 'utf8');

console.log(`[CONSOLIDACIÓN COMPLETADA] Dataset final: ${outLines.length - 1} filas en total (${realRows.length} REALES + ${simRows.length} SIMULADAS).`);
