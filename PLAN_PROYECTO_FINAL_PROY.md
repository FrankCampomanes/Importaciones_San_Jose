# 🚀 PLAN MAESTRO: PROYECTO FINAL (PROY) — IMPORTACIONES SAN JOSÉ S.R.L.
> **Curso:** Innovación y Transformación Digital (2026-2)  
> **Docente:** Econ. Richard Camán Sánchez  
> **Scrum Master:** Frank Erick Campomanes Vergara  
> **Equipo:** Huayaney Lázaro, Ronal Hurtado, Kevin Rosales, Leonardo García  
> **Estado:** Fase PROY en ejecución — Frontend Central de Despacho implementado.

---

## 🎯 1. ARTICULACIÓN SUTIL DEL MVP CON MACHINE LEARNING (SIN CONTRADICCIONES)

El sistema de Importaciones San José no se divide en "etapas separadas", sino que se concibe como una **solución integral de punta a punta**:

* **Núcleo Transaccional del MVP:** Resuelve el cuello de botella físico de mostrador (reduciendo de 15-20 min a menos de 1 min la consulta de precios y disponibilidad con descuento automático de stock multisede y comprobantes).
* **Módulo Operativo de Decisión:** Aprovecha las transacciones capturadas en vivo por el sistema para proyectar la demanda semanal de reposición hacia las sedes secundarias (Los Olivos, Ventanilla, Comas) desde el Almacén Central de Puente Piedra, eliminando la estimación empírica y los quiebres de stock.

---

## 💻 2. FRONTEND: "CENTRAL DE DESPACHO" (IMPLEMENTADO)

### Componente: `src/components/DispatchCenterModal.jsx`
* **Acceso:** Disponible en el Navbar principal (`Header.jsx`) junto a Panel Admin y en la cabecera de `AdminDashboard.jsx` con botón corporativo dorado/granate y el ícono técnico `Compass`.
* **Diseño visual:** Modal Overlay de pantalla amplia (94vw x 90vh) con efecto vidrio esmerilado (**glassmorphism**), bordes ámbar/dorado de 1.5px y desenfoque de fondo para no perder de vista la tienda.
* **Control de Degradación Controlada:** Píldora interactiva que alterna entre `Modelo Predictivo Activo` y `Modo Contingencia (Regla de Respaldo)`.

### Las 3 Pestañas de Negocio:
1. **Prioridades de Reposición:**
   * Evalúa dinámicamente cada producto del catálogo contra el stock de las sedes secundarias.
   * Filtros dinámicos por sede y por nivel de urgencia (`Despacho Urgente`, `Sobrestock Detectado`, `Inventario Equilibrado`).
   * Mensajes redactados en cristiano explicando la situación comercial y el motivo del despacho.
   * Botón de aprobación rápida de despacho que emite una confirmación de orden de traslado.
2. **Simulador de Envíos:**
   * Selector interactivo de Sede Receptora y Producto.
   * Barra deslizante de ventas históricas de la semana previa.
   * Desglose claro: `Demanda Proyectada` + `Colchón de Seguridad (20%)` = `TOTAL SUGERIDO`.
   * Campo de ajuste manual de supervisión y botón de confirmación humana (Ley 31814).
3. **Radiografía de Demanda:**
   * Barra segmentada de salud general del inventario (% óptimo, % urgente, % sobrestock).
   * Gráfico de barras de presión de demanda proyectada por sede para los próximos 7 días.
   * Tabla de preparación prioritaria para bodega central (Top 5 productos que más rápido rotarán).

---

## 📋 3. EXIGENCIAS CRÍTICAS DE LA CONSIGNA PROY (A CUBRIR)

| Exigencia | Detalle de la Consigna | Estado / Plan de Acción |
|---|---|---|
| **Demo Funcional en Vivo (30% · 6 pts)** | URL pública en Vercel, modelo servido en backend/nube, persistencia en BD real, 2 escenarios (uno normal y uno de error/degradación). | ✅ Frontend listo. Pendiente: servicio de inferencia en Render conectado a MySQL. |
| **Corrección y Mejora ML (25% · 5 pts)** | Paso 2a (Ficha de 7 criterios) + Paso 2b (ciclo de mejora obligatorio con tabla APF3 entregado → APF3 corregido → PROY). | Pendiente: reentrenamiento con ciclo de mejora en el notebook y exportación final. |
| **Mínimo de Registros Reales** | Mínimo 30 filas reales (origen = 'real') para comprobación contra datos sintéticos. | En proceso: Frank registrará compras reales en el MVP web para pasar la valla. |
| **Informe Final Integrado (15 págs máx 25)** | Texto nuevo de síntesis (prohibido copiar >30% de informes previos). CHANGELOG y diagrama de arquitectura final. | Estructura definida para el equipo. |
| **Manual de Usuario (3 págs máx)** | PDF independiente para la supervisora/dueña de la MiPYME explicando cómo operar la Central de Despacho. | Pendiente de redacción. |
| **Validación con la MiPYME** | Evidencia de uso/revisión en la tienda (captura fechada, acta o video testimonial). | Por coordinar con Frank. |

---

## 🛠️ 4. PRÓXIMOS PASOS TÉCNICOS

1. Probar visualmente en local la **Central de Despacho** para validar la experiencia de usuario.
2. Realizar las compras manuales en el MVP para registrar transacciones reales recientes en MySQL.
3. Desplegar el microservicio de inferencia en Python (FastAPI) en Render conectado a la base de datos de Aiven.
