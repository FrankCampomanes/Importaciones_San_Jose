# Plan Maestro Oficial — PROYECTO FINAL (PROY)
**Curso:** Innovación y Transformación Digital — Ingeniería de Sistemas e Informática / Software (UTP)  
**Docente:** Econ. Richard Camán Sánchez  
**Semana de Entrega y Sustentación:** Semana 17  
**Empresa:** Grupo Importaciones San José S.R.L. (RUC 20607725731)  
**Meta de Evaluación:** Nivel A — Integración Completa (Techo: Excelente · 20/20)

---

## 1. URLs y Estado de la Infraestructura en la Nube

| Componente | Tecnología | URL / Host | Estado Actual |
|---|---|---|:---:|
| **Frontend** | React 19 + Vite + Lucide SVGs | `https://importaciones-san-jose.vercel.app/` | ✅ Desplegado (Vercel) |
| **Backend** | Java Spring Boot + JWT | `https://importaciones-san-jose-backend.onrender.com` | ✅ Desplegado (Render) |
| **Base de Datos** | MySQL 8.4 en la nube | `mysql-34eda8b3-utp-02ac.e.aivencloud.com:10890` (Aiven) | ✅ Operativa |
| **Repositorio Git** | GitHub | `https://github.com/FrankCampomanes/Importaciones_San_Jose.git` | ✅ Rama `main` activa |
| **Microservicio ML** | Python (FastAPI + Uvicorn) | Despliegue en Render (segundo servicio gratuito) | ⏳ Próximo a desplegar |

---

## 2. Diferencias Clave: ¿Qué era APF3 vs. Qué es PROY?

| Aspecto | Avance 3 (APF3) — YA CERRADO | PROYECTO FINAL (PROY) — EVALUACIÓN FINAL |
|---|---|---|
| **Torneo de modelos** | Se comparaban 5 algoritmos distintos (KNN, Ridge, Árbol, Boosting, etc.). | **NO EXISTE TORNEO NUEVO.** Se toma el modelo ganador de APF3 (Gradient Boosting) y se trabaja solo sobre él. |
| **Paso 2a (Corrección)** | No existía. | **Obligatorio:** Corregir observaciones de APF3 (pipeline sin fuga de datos, coherencia de datos, línea base explícita). |
| **Paso 2b (Mejora)** | No existía. | **Obligatorio:** Un ciclo de mejora justificado (ajuste de hiperparámetros con CV en train, nuevas variables de negocio). |
| **Tabla comparativa** | Comparaba algoritmos entre sí en APF3. | **Tabla evolutiva obligatoria:** `Línea Base` → `APF3 entregado` → `APF3 corregido` → `PROY mejorado`. |
| **30 registros reales** | Podían ser solo 17 en el piloto. | **Mínimo 30 registros reales anonimizados (`origen = 'real'`)** para verificar si la predicción acierta en casos reales. |
| **Integración técnica** | Podía mostrarse solo el notebook exportado. | **Nivel A Obligatorio:** Inferencia en vivo desde el servidor en la nube, consumido por el frontend en tiempo real y persistido en MySQL. |
| **Degradación controlada** | Solo teórica en el informe. | **Demostrada en vivo en la demo:** Qué pasa cuando el ML se cae o tarda (modo contingencia automático). |

---

## 3. Arquitectura de Inferencia y Flujo de Datos (Nivel A)

```
[ Frontend Vercel ]
  │
  ├─► Central de Despacho (Modal)
  │     │
  │     ├─► Consulta Inventarios en MySQL Aiven (/api/inventory/sede/:id)
  │     │
  │     ├─► Consulta Predicción de Demanda (/api/predict/demand)
  │     │     │
  │     │     ├─► Microservicio ML en Render (FastAPI + joblib)
  │     │     │     Retorna: demanda_semanal_estimada, stock_seguridad, orden_despacho
  │     │     │
  │     │     └─► [Si ML cae / arranca en frío]:
  │     │           Degradación Controlada automática (motor de contingencia local)
  │     │
  │     ├─► Aplica Lógica de Negocio y Semáforo:
  │     │     Meta = Demanda + Colchón(+20%)
  │     │     Despacho Sugerido = max(0, Meta - Stock_en_Tienda)
  │     │     Alertas: Rojo (Quiebre), Amarillo (Sobrestock), Verde (Normal)
  │     │
  │     └─► Supervisora revisa y aprueba (Human-in-the-loop, Ley 31814)
  │           │
  │           └─► Persistencia en MySQL Aiven (tabla `despachos`)
```

---

## 4. Contrato de Datos Oficial (Esquema JSON)

### Request (Entrada hacia el Modelo):
```json
{
  "id_producto": 12,
  "id_sede": 2,
  "categoria": "Belleza y Cuidado Personal",
  "precio_unitario": 3.50,
  "costo_unitario": 1.80,
  "margen_unitario_porcentual": 0.485,
  "semana_iso": 48,
  "es_fin_de_semana": 1
}
```

### Response (Salida del Modelo):
```json
{
  "id_producto": 12,
  "id_sede": 2,
  "demanda_semanal_estimada": 18,
  "stock_seguridad_sugerido": 4,
  "orden_despacho_recomendada": 22,
  "confianza_modelo": 0.82,
  "alerta_reabastecimiento": "ALTO_RIESGO_QUIEBRE",
  "version_modelo": "PROY-v1.2",
  "fecha_generacion": "2026-11-29T11:00:00"
}
```

---

## 5. Hoja de Ruta Ejecutable hacia la Sustentación (Semana 17)

### Fase 1: Recolección de los 30+ Registros Reales (En curso)
- Realizar compras reales/de prueba desde la web (`https://importaciones-san-jose.vercel.app/`) para que la tabla `ventas` y `detalle_ventas` en MySQL supere los 30 registros con etiqueta `origen = 'real'`.

### Fase 2: Notebook de Corrección y Mejora en Google Colab
- Archivo: `PROY_TD_Grupo[N]_codigo.ipynb`
- Celda 1-3: Carga del dataset actualizado con los $\ge$30 registros reales.
- Celda 4-6: Verificación de los 7 criterios de coherencia de datos (Condición 6).
- Celda 7-9: Pipeline scikit-learn con `random_state` fijo (sin fuga de datos).
- Celda 10-12: Comparación evolutiva:
  - `Línea Base (Promedio Móvil / Heurística de Supervisora)`
  - `APF3 entregado (Gradient Boosting base)`
  - `APF3 corregido (Pipeline estricto sin fuga)`
  - `PROY mejorado (Tuning de hiperparámetros con GridSearchCV)`
- Celda 13-14: Evaluación sobre los 30 registros reales (comprobación de calibración).
- Celda 15: Exportación del modelo servible `modelo_demanda_san_jose.joblib`.

### Fase 3: Despliegue del Microservicio de Inferencia en Render (Nivel A)
- Repositorio / carpeta: servicio ligero en Python con `FastAPI`.
- Endpoint: `GET /predict/demand` que recibe parámetros y corre `model.predict()`.
- Endpoint de salud: `GET /health` para monitoreo de cold start.
- Despliegue gratuito en Render conectado a GitHub.

### Fase 4: Conexión Frontend ↔ Backend ↔ ML
- El frontend ya tiene `api.getMlDemandPrediction()` y `api.saveDispatchOrder()`.
- Se conecta el endpoint real del microservicio.
- Se prueba la demo en vivo:
  - **Escenario A (Normal):** Abre modal, llama al ML, calcula despacho y aprueba orden.
  - **Escenario B (Manejo de error):** Si se desconecta el servicio ML o recibe datos erróneos, el sistema activa automáticamente la degradación controlada y avisa al supervisor sin bloquearse.

### Fase 5: Documentación y Entregables Finales
- **Informe Final Integrado:** Máx. 25 páginas en PDF (`PROY_TD_Grupo[N]_ProyectoFinal.pdf`).
- **Manual de Usuario:** Máx. 3 páginas en PDF (`PROY_TD_Grupo[N]_ManualUsuario.pdf`).
- **Presentación:** Máx. 15 diapositivas (`PROY_TD_Grupo[N]_ProyectoFinal.pptx`).
- **Video de Demostración de Respaldo:** Máx. 3 minutos (+1 punto de bonificación).
