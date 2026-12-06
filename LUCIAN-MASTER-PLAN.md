# LUCIAN ? plan maestro y transferencia a Codex

## Objetivo
Una empresa comercial digital aut?noma 24/7 que vende el cat?logo de l?mparas GALAPA en Argentina y mercados internacionales viables. Los agentes eligen productos, segmentos y pa?ses, investigan demanda y competencia, costos y restricciones aduaneras, buscan canales permitidos, mantienen conversaciones, negocian dentro de pol?ticas y coordinan pedidos. El due?o interviene solo en decisiones relevantes. No garantizar ventas: medir conversiones y margen reales.

## Arquitectura elegida
Opci?n h?brida: n?cleo Node.js existente + Ollama local + n8n selectivo + Docker cuando aporte estabilidad. No reescribir desde cero. Una fuente de verdad, una cola duradera, tareas idempotentes y recuperaci?n ante reinicio. Conservar el cat?logo ?ntegro, seleccionar productos mediante criterios verificables. Evaluar almacenamiento transaccional (SQLite primero) con migraci?n reversible. Telegram conversacional con memoria, consultas y directivas accionables; dashboard compacto con resultados y excepciones, sin relleno.

## Estado inicial comprobado
- Repositorio charly7978/lucian; base main 6c54d89. Ra?z oficial contiene server.mjs, lib/, public/, tools/, data/ local. Hay copias hist?ricas y parches: no ejecutar ni borrar hasta inventario y comparaci?n.
- Datos locales existentes: cat?logo, conversaciones, misiones, bandeja de salida y contenido. Se observaron errores numerosos de misiones y bandeja; verificar causas y reconciliar con proveedor antes de reintentar para evitar duplicados. IMAP Gmail report? timeout.
- npm run check pas? antes de la intervenci?n. Cambios locales iniciales: lib/autopilot.mjs (single-flight), lib/agents.mjs (plantillas de respaldo requieren revisi?n), lib/ai-outreach.mjs y server.mjs (redacci?n contextual y procedencia), tools/test-ai-outreach.mjs y tools/test-autopilot-single-flight.mjs. Las dos pruebas espec?ficas pasaron; no se prob? el sistema comercial completo.
- Modelos disponibles: galapa-local:latest (Qwen2 ~0.5B), mimo-v2.6:9b, qwen3.5:9b-q4_K_M, qwen2.5-coder:7b y :14b. No eliminar galapa-local. GPU NVIDIA report? GPU is lost; dise?ar para CPU hasta verificar CUDA. Evaluar latencia/calidad antes de escoger enrutamiento; no cargar modelos concurrentes innecesariamente.
- Docker Desktop y Compose instalados, motor detenido en ?ltima inspecci?n. n8n nativo existente; su base inspeccionada contiene otros proyectos, no alterar ni activar sus flujos. No duplicar instalaciones. GitHub p?blico: revisar respaldos comerciales rastreados y proteger secretos, sin volcarlos.
- No se ha realizado env?o comercial, reinicio de servidor ni validaci?n de producci?n durante esta transferencia.

## Hoja de ruta y puertas de aceptaci?n
1. P0 seguridad y operaci?n: inventario de instancias, respaldo local privado, identificaci?n de datos can?nicos, revisi?n de exposici?n Git, restauraci?n verificable. Diagnosticar Gmail, outbox, misiones, archivos temporales y persistencia. No reintentar env?os ambiguos sin reconciliaci?n. Pruebas sin red real.
2. P0/P1 continuidad: exclusi?n mutua, cola persistente, estados expl?citos, deduplicaci?n, backoff, l?mites, recuperaci?n tras reinicio. Prueba de reinicio y concurrencia sin duplicar operaciones.
3. P1 motor multimodelo: adaptador ?nico de Ollama, evaluaci?n comparativa de espa?ol/portugu?s/ingl?s, JSON, razonamiento y latencia; enrutamiento por tarea, presupuesto de tokens y prioridad. No degradar comunicaci?n a plantillas silenciosas. Validar errores, historia, tono y hechos.
4. P1 comercial: cat?logo completo, selecci?n de producto/mercado basada en evidencia, validaci?n de compradores, contexto conversacional y negociaci?n dentro de m?rgenes autorizados. Validar mensajes variados y veraces y respetar bajas. Reconciliar Gmail y Telegram con responsables ?nicos.
5. P2 canales: investigaci?n de mercados y log?stica/aduanas con fuentes actuales; usar conectores n8n donde aporten valor, con flujos separados y sin activar servicios ajenos. Publicaciones autorizadas, seguimiento medible y oportunidades reales.
6. P2 Telegram: asistente ejecutivo que interpreta instrucciones, consulta estado real, ejecuta acciones permitidas, informa resultados y solicita autorizaci?n solo cuando corresponde. Evitar spam y notificaciones repetidas.
7. P2/P3 dashboard: indicadores de ventas verificadas, facturaci?n, margen, oportunidades, conversaciones, entrega y errores; control de agentes, prioridades y excepciones. Eliminar redundancias solo tras revisar funciones y datos. Interfaz en espa?ol.
8. P3 validaci?n: pruebas automatizadas, E2E aislado, piloto comercial autorizado con limites, verificaci?n externa de entrega/respuesta/pago, seguimiento de resultados y aprendizaje. Documentar qu? funciona y qu? no.

## Pr?xima tarea para Codex
Leer ambos documentos y revisar git status/diff. Validar los cambios existentes y corregir regresiones antes de ampliar funcionalidades. Ejecutar pruebas espec?ficas y una suite aislada; diagnosticar errores de cola y Gmail sin enviar mensajes. Implementar la siguiente mejora de mayor impacto que pueda verificarse, registrar pruebas y pendientes. Mantener el repositorio coherente y no crear otra copia del sistema.
