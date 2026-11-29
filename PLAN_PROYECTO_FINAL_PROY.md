# Plan Maestro — Proyecto Final (PROY)
**Curso:** Innovación y Transformación Digital  
**Docente:** Econ. Richard Camán Sánchez  
**Empresa:** Importaciones San José S.R.L.

---

## URLs del Sistema (100% en la nube)

| Servicio | URL |
|----------|-----|
| Frontend | https://importaciones-san-jose.vercel.app/ |
| Backend | Java/Spring Boot en Render |
| Base de Datos | MySQL en Aiven Cloud |
| Repositorio | https://github.com/FrankCampomanes/Importaciones_San_Jose.git |

**Rama activa:** `main` → último commit `bedace1`  
**Vercel:** despliega automáticamente desde `main`  
**Render:** cold start ~30-45s si lleva más de 15 min inactivo

---

## Estado Actual del Proyecto

### ✅ COMPLETADO

#### MVP Transaccional Core
- Catálogo de productos con foto, precio, categoría
- Carrito de compras y flujo de venta
- Autenticación (login/register)
- Gestión de sedes y stock por sede
- Historial de ventas con QR
- Código QR de comprobante

#### Central de Despacho (modal superpuesto al MVP)
**Archivo:** `importaciones-san-jose-frontend/src/components/DispatchCenterModal.jsx`

- **Pestaña 1 — Atención de Inventario:**
  - Semáforo rojo/amarillo/verde (default en rojo)
  - Filtro por sede (chips) + buscador en tiempo real
  - Tarjetas con foto real del producto
  - Texto dinámico según estado: "Vitrina vacía", "Peligro de quiebre", "Sobrestock"
  - Stock sincronizado con MySQL vía `api.getInventoryBySede()`

- **Pestaña 2 — Detalle de Reposición:**
  - Calculadora transparente sin sliders manuales
  - Select de sede + producto (datos reales de BD)
  - Desglose matemático: Venta Estimada - Stock en Tienda + Colchón(+20%) = TOTAL A ENVIAR
  - Foto real del producto seleccionado
  - Ajuste manual del supervisor

- **Pestaña 3 — Gráficos de Demanda:**
  - **Donut SVG animado moderno** con gradientes, glow y animación de entrada CSS
  - **Barras VERTICALES SVG** animadas (commit `bedace1`) para "¿Cuántas Unidades Llevar?"
  - **"Lo Que Más Se Va a Vender Esta Semana"** — ranking predictivo por sede
  - **Puente Piedra** incluida como primera opción en el ranking de predicción
  - Chips por sede: Puente Piedra | Los Olivos | Los Olivos-Villasol | Ventanilla | Comas

#### Arquitectura de Sedes
- **Puente Piedra** = Almacén Central (importa del extranjero, NO aparece en semáforo de inventario porque siempre tiene stock, es el origen)
- **Los Olivos, Los Olivos-Villasol, Ventanilla-Pachacútec, Comas-Collique** = Sedes receptoras

#### Lógica de Despacho (determinística, pendiente reemplazar con ML)
```
safetyColchon = max(2, ceil(predictedDemand × 0.20))
suggestedDispatch = max(0, predictedDemand - currentStock + safetyColchon)
```

---

### 🔄 EN PROGRESO

- Recolección de más datos reales de ventas (mínimo 30 registros `origen = 'real'` para el dataset del ML)

---

### ⏳ PENDIENTE — Integración ML (próximo gran paso)

El modelo Gradient Boosting está en `modelo_demanda_san_jose.joblib` (en Google Colab).  
La lógica predictiva actual en el frontend es determinística (ponderaciones por categoría).  
El objetivo es reemplazarla con predicciones reales del modelo ML.

**Paso 1:** Exportar `modelo_demanda_san_jose.joblib` actualizado con ≥30 registros reales  
**Paso 2:** Crear microservicio FastAPI (Python) con endpoint `/predict?producto_id=X&sede_id=Y`  
**Paso 3:** Desplegar microservicio en Render (segundo servicio Python, tier gratuito)  
**Paso 4:** Backend Java llama al microservicio Python y almacena predicción en MySQL  
**Paso 5:** Frontend `DispatchCenterModal` consume el endpoint real del backend  
**Paso 6:** Degradación controlada — si ML service cae, usa última predicción guardada en BD  

> **Nota:** El modelo ML predice solo números. La capa de negocio (backend/frontend) genera los textos de alerta ("Vitrina vacía", "Peligro de quiebre") basándose en el número predicho. El supervisor NUNCA ve términos técnicos como "ML", "modelo", "contingencia".

---

### ⏳ PENDIENTE — Entregables Académicos

| Entregable | Detalle | Estado |
|-----------|---------|--------|
| 30+ registros reales | Hacer compras de prueba en la web para alimentar el dataset | ⏳ |
| Tabla comparativa ciclo de mejora | APF3 → PROY (métricas del modelo antes/después) | ⏳ |
| Manual de usuario | Máx 3 páginas PDF | ⏳ |
| Informe final | Máx 25 páginas | ⏳ |
| Presentación | Máx 15 slides, 15 minutos | ⏳ |

---

## Paleta de Colores Obligatoria (nunca cambiar)

| Color | Hex |
|-------|-----|
| Rojo vivo San José | `#dc2626` |
| Dorado ámbar | `#f59e0b` |
| Verde esmeralda | `#10b981` |
| Blanco radiante | `#ffffff` |

**PROHIBIDO:** grises oscuros, fondos amarillos pálidos (`#fffbeb`), íconos básicos tipo WhatsApp, emojis simples.

---

## Reglas Absolutas de Diseño

- Cero emojis de WhatsApp — solo Lucide SVGs profesionales
- Cero fondos oscuros/muertos
- Nada técnico visible al supervisor: sin "Modo Contingencia", "ML", "modelo", "predict"
- El supervisor/administrador entiende todo sin conocimientos de sistemas

## Reglas de Arquitectura

- Todo 100% en la nube (Vercel + Render + Aiven MySQL). NUNCA localhost como entrega final
- MVP original NO se modifica estructuralmente — la Central de Despacho es un modal superpuesto

---

## Historial de Commits Clave

| Commit | Descripción |
|--------|-------------|
| `bedace1` | Barras verticales SVG, Puente Piedra en ranking, donut moderno animado |
| `79f6bfc` | Semáforo con filtros, calculadora sin sliders, fotos reales, franja período |

---

## Para el Nuevo Agente que Retome

1. Lee este archivo primero
2. El MVP transaccional NO se toca — solo el modal `DispatchCenterModal.jsx`
3. El siguiente gran hito es la conexión con el modelo ML (ver sección PENDIENTE)
4. Nunca uses `&&` en PowerShell — usa `;` para encadenar comandos
5. Nunca uses `head` en PowerShell — usa `Select-Object -First N`
6. Siempre corre `npm run build` antes de hacer commit para verificar que no hay errores
