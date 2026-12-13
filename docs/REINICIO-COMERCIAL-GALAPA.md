# Reinicio comercial GALAPA / Lucian

Cerrar completamente Lucian (incluidas instancias en otros puertos o contenedores). En Windows ejecutar REINICIAR-COMERCIAL-GALAPA.cmd desde la misma carpeta donde se usa Lucian. Si LUCIAN_DATA_DIR es personalizado, usar la misma variable que el servidor. Vista previa: node tools/reset-commercial.mjs --preview. Aplicar: node tools/reset-commercial.mjs --apply. El respaldo contiene datos privados y credenciales: no subirlo a GitHub.

El catálogo real queda intacto (productos, IDs, precio, moneda, fotografías, ficha y disponibilidad); se retiran demos. Se archivan misiones, conversaciones, borradores, cola, contenido, aprendizaje, actividad y sesiones. Se conservan conexiones, credenciales, bajas, protección de destinatarios ya contactados, cursores y pedidos reales. Los archivos media se conservan para no romper el catálogo. Los pedidos de Tiendanube no se borran. El reset no envía correos. Si no se puede comprobar cada foto, aborta. Antes de volver a contactar un destinatario archivado, revisar el historial y su consentimiento.

## Flujo de ventas nuevo

1. Comprobar catálogo y disponibilidad real, sincronizar con GALAPA si corresponde. No inventar precios ni plazos.
2. Ajustes > Conexiones: comprobar IA, búsqueda, Gmail/Resend, recepción y Tiendanube. No confundir conexión con entrega. Resend requiere consentimiento documentado; mantener bajas y límites.
3. Prospección B2B real en Argentina, máximo 8 candidatos por misión, una misión activa, intervalo mínimo de 4 horas; no generar contenido de relleno. Verificar fuente, encaje comercial y contacto antes de proponer.
4. Aprobar propuestas individualizadas, ejecutar envío real por canal permitido, comprobar entrega/rebote. No activar piloto de envío antes de verificar canal, permisos y una prueba controlada propia.
5. Revisar bandeja y priorizar respuestas/cotizaciones; registrar siguiente paso y seguimientos, sin duplicar comunicaciones.
6. Confirmar pedido y pago real en tienda o comprobante manual; no contar mensaje, cotización o clic como venta. Medir compradores verificados, propuestas aprobadas, envíos reales, entregas conocidas, respuestas, cotizaciones y pedidos pagados. Si una etapa no convierte, investigar antes de escalar.

No se promete una venta. El servidor local debe estar en marcha y las conexiones deben funcionar. Prueba unitaria: node tools/test-reset-commercial.mjs. La prueba de integración real se realiza en el equipo con datos y conexiones configurados.
