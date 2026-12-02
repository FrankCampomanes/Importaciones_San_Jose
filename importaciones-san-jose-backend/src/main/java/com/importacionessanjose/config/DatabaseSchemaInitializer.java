package com.importacionessanjose.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

/**
 * Inicializa tablas auxiliares en MySQL (cloud/local) cuando ddl-auto=none,
 * garantizando persistencia real para promociones, predicciones ML y órdenes de despacho.
 */
@Component
public class DatabaseSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(DatabaseSchemaInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public DatabaseSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void ensureAuxiliaryTables() {
        try (Connection conn = dataSource.getConnection()) {
            String productName = conn.getMetaData().getDatabaseProductName();
            if (productName == null || !productName.toLowerCase().contains("mysql")) {
                return; // Omitir en H2 de pruebas unitarias
            }

            jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS promociones (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    producto_id INT NOT NULL,
                    tipo VARCHAR(50) NOT NULL,
                    precio_oferta DECIMAL(10,2) NULL,
                    descuento_porcentaje INT NULL,
                    unidades_minimas INT NULL,
                    unidades_lleva INT NULL,
                    unidades_gratis INT NULL,
                    motivo VARCHAR(255) NOT NULL,
                    fecha_fin DATE NULL,
                    activo TINYINT(1) NOT NULL DEFAULT 1,
                    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_promociones_producto (producto_id),
                    INDEX idx_promociones_activo (activo)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

            jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS ordenes_despacho (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    sede_origen_id INT NOT NULL,
                    sede_destino_id INT NOT NULL,
                    producto_id INT NOT NULL,
                    cantidad_enviada INT NOT NULL,
                    demanda_estimada INT NULL,
                    stock_anterior INT NULL,
                    stock_nuevo INT NULL,
                    version_modelo VARCHAR(80) NULL,
                    estado VARCHAR(40) NOT NULL DEFAULT 'APROBADO',
                    fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_despacho_destino (sede_destino_id),
                    INDEX idx_despacho_producto (producto_id),
                    INDEX idx_despacho_fecha (fecha_registro)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

            jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS predicciones_demanda (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    sede_id INT NOT NULL,
                    producto_id INT NOT NULL,
                    categoria VARCHAR(100) NULL,
                    precio DECIMAL(10,2) NULL,
                    stock_actual INT NULL,
                    demanda_estimada INT NOT NULL,
                    margen_seguridad INT NOT NULL,
                    unidades_a_despachar INT NOT NULL,
                    version_modelo VARCHAR(80) NULL,
                    fecha_inferencia DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_pred_sede_prod (sede_id, producto_id),
                    INDEX idx_pred_fecha (fecha_inferencia)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

            log.info("Esquema auxiliar MySQL verificado correctamente (promociones, ordenes_despacho, predicciones_demanda).");
        } catch (Exception e) {
            log.warn("No se pudo verificar tablas auxiliares en startup: {}", e.getMessage());
        }
    }
}
