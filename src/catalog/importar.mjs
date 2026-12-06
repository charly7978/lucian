// Importa el catalogo real (data/products.json) a la base SQLite.
// Es idempotente: se puede correr las veces que haga falta.
// No inventa precios de exportacion: solo carga el precio de lista en ARS.
import fs from "node:fs";
import path from "node:path";
import { abrirBase, ejecutar, consultarUno, transaccion } from "../db/index.mjs";
import { ahora } from "../core/ids.mjs";

const RUTA_CATALOGO = path.join(process.cwd(), "data", "products.json");

function resumir(descripcion) {
  if (!descripcion) return "";
  const limpio = String(descripcion).replace(/\s+/g, " ").trim();
  const corte = limpio.split(/(?<=[.!?])\s/)[0] ?? limpio;
  return corte.slice(0, 180);
}

function normalizarEstado(estado) {
  const valor = String(estado ?? "").toLowerCase();
  return valor === "listo" || valor === "activo" ? 1 : 0;
}

function importar() {
  if (!fs.existsSync(RUTA_CATALOGO)) {
    throw new Error(`No existe ${RUTA_CATALOGO}`);
  }
  const productos = JSON.parse(fs.readFileSync(RUTA_CATALOGO, "utf8"));
  abrirBase();

  let creados = 0;
  let actualizados = 0;
  let omitidos = 0;

  transaccion(() => {
    const momento = ahora();
    const sentencia = `
      INSERT INTO productos (id, sku, nombre, resumen, descripcion, precio_ars, material, medidas, colores,
                             plazo_dias, capacidad_semanal, url, nicho, imagenes, activo, creado_en, actualizado_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        sku = excluded.sku,
        nombre = excluded.nombre,
        resumen = excluded.resumen,
        descripcion = excluded.descripcion,
        precio_ars = excluded.precio_ars,
        material = excluded.material,
        medidas = excluded.medidas,
        plazo_dias = excluded.plazo_dias,
        capacidad_semanal = excluded.capacidad_semanal,
        url = excluded.url,
        nicho = excluded.nicho,
        imagenes = excluded.imagenes,
        activo = excluded.activo,
        actualizado_en = excluded.actualizado_en`;

    for (const producto of productos) {
      const nombre = String(producto.name ?? "").trim();
      const precio = Number(producto.price ?? 0);
      if (!nombre || precio <= 0) {
        omitidos++;
        continue;
      }

      const existente = consultarUno("SELECT id FROM productos WHERE id = ?", producto.id);
      const imagenes = JSON.stringify(
        (producto.photos ?? []).map((foto) => ({ archivo: foto.file ?? "", alt: foto.alt ?? nombre }))
      );
      const url = producto.storefront?.url ?? producto.paymentLink ?? "";

      ejecutar(
        sentencia,
        producto.id,
        producto.code ?? null,
        nombre,
        resumir(producto.description),
        producto.description ?? "",
        Math.round(precio),
        producto.materials ?? "",
        producto.dimensions ?? "",
        "",
        Number(producto.leadTimeDays ?? 0),
        Number(producto.capacityPerWeek ?? 0),
        url,
        producto.category ?? "",
        imagenes,
        normalizarEstado(producto.status),
        producto.createdAt ?? momento,
        momento
      );

      if (existente) actualizados++;
      else creados++;
    }
  });

  const totalActivos = consultarUno("SELECT COUNT(*) AS n FROM productos WHERE activo = 1").n;
  console.log(`Productos leidos: ${productos.length}`);
  console.log(`  creados:      ${creados}`);
  console.log(`  actualizados: ${actualizados}`);
  console.log(`  omitidos:     ${omitidos} (sin nombre o sin precio)`);
  console.log(`Activos en la base: ${totalActivos}`);
}

importar();
