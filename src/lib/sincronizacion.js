import { resumir, unirVentas, ventasDelServidor, ventasLocales } from './cierres'
import { db } from './db'
import { supabase } from './supabase'
import { diaOperacion } from '../utils/fechas'

const DIAS_A_CONSERVAR = 14

// Columnas que existen en Supabase (lo demás —estado, intentos…— solo vive en el equipo)
function filaVenta(v) {
  return {
    id: v.id,
    local: v.local,
    numero: v.numero,
    dia: v.dia,
    creada_en: v.creada_en,
    total: v.total,
    efectivo_recibido: v.efectivo_recibido,
    cambio: v.cambio,
    vendedor_id: v.vendedor_id,
    // Solo si hay nombre: así las ventas sin vendedora se envían aunque falte ejecutar 06_vendedora.sql
    ...(v.vendedora && { vendedora: v.vendedora }),
  }
}

function filasItems(v) {
  // Sin "subtotal": es una columna generada y Postgres rechaza que se envíe
  return v.items.map((i) => ({
    id: i.id,
    venta_id: v.id,
    producto_id: i.producto_id,
    nombre: i.nombre,
    precio_unitario: i.precio_unitario,
    cantidad: i.cantidad,
  }))
}

function esErrorDeRed(error) {
  return !navigator.onLine || /fetch|network|load failed/i.test(error?.message ?? '')
}

// upsert + ignoreDuplicates = INSERT … ON CONFLICT DO NOTHING:
// si la venta ya llegó en un intento anterior, no se duplica ni da error.
async function enviarVenta(venta) {
  const opciones = { onConflict: 'id', ignoreDuplicates: true }
  const r1 = await supabase.from('ventas').upsert(filaVenta(venta), opciones)
  if (r1.error) return r1.error
  const r2 = await supabase.from('venta_items').upsert(filasItems(venta), opciones)
  return r2.error
}

// Columnas de la tabla "cierres", con el resumen recalculado
function filaCierre(c, { num_ventas, total }) {
  return {
    id: c.id,
    local: c.local,
    dia: c.dia,
    num_ventas,
    total,
    automatico: c.automatico,
    cerrado_en: c.cerrado_en,
    cerrado_por: c.cerrado_por,
  }
}

// Envía los cierres después de las ventas. El resumen se recalcula con las ventas del
// servidor, por si otro equipo del mismo local también vendió ese día.
async function enviarCierres(usuarioId) {
  const porEnviar = await db.cierres
    .where('estado')
    .anyOf('pendiente', 'fallido')
    .filter((c) => c.cerrado_por === usuarioId)
    .sortBy('dia')

  for (const cierre of porEnviar) {
    const locales = await ventasLocales(cierre.local, cierre.dia)
    // Faltan ventas por subir: el cierre espera. Las 'fallida' (rechazadas por Supabase) no lo
    // bloquean: cuentan en el total, así el admin ve la diferencia en el cuadre.
    if (locales.some((v) => v.estado === 'pendiente')) continue

    const remotas = await ventasDelServidor({ local: cierre.local, dia: cierre.dia, usuarioId })
    if (!remotas) continue
    const resumen = resumir(unirVentas(locales, remotas))

    // Un cierre por local y día: si otro equipo ya lo envió, este se ignora
    const { error } = await supabase
      .from('cierres')
      .upsert(filaCierre(cierre, resumen), { onConflict: 'local,dia', ignoreDuplicates: true })
    if (!error) {
      await db.cierres.update(cierre.id, {
        estado: 'enviado',
        num_ventas: resumen.num_ventas,
        total: resumen.total,
        error: null,
      })
    } else if (esErrorDeRed(error)) {
      break
    } else {
      console.error(`No se pudo enviar el cierre ${cierre.dia}:`, error)
      await db.cierres.update(cierre.id, { estado: 'fallido', error: error.message })
    }
  }
}

async function procesar() {
  if (!navigator.onLine) return
  const { data } = await supabase.auth.getSession()
  const usuarioId = data.session?.user?.id
  if (!usuarioId) return

  // Solo las ventas de este usuario: el RLS exige vendedor_id = usuario con sesión
  const porEnviar = await db.ventas
    .where('estado')
    .anyOf('pendiente', 'fallida')
    .filter((v) => v.vendedor_id === usuarioId)
    .sortBy('creada_en')

  for (const venta of porEnviar) {
    const error = await enviarVenta(venta)
    if (!error) {
      await db.ventas.update(venta.id, { estado: 'enviada', enviada_en: new Date().toISOString(), error: null })
    } else if (esErrorDeRed(error)) {
      break // se cayó internet: se reintenta cuando vuelva
    } else {
      console.error(`No se pudo enviar la venta ${venta.id}:`, error)
      await db.ventas.update(venta.id, {
        estado: 'fallida',
        intentos: (venta.intentos ?? 0) + 1,
        error: error.message,
      })
    }
  }

  await enviarCierres(usuarioId)

  // Las ventas ya enviadas se borran del equipo después de unos días, pero solo si su día
  // ya tiene cierre: si no, el cierre automático no tendría de dónde calcular el total.
  const limite = diaOperacion(new Date(Date.now() - DIAS_A_CONSERVAR * 86_400_000))
  const cerrados = new Set((await db.cierres.toArray()).map((c) => `${c.local}|${c.dia}`))
  await db.ventas
    .where('dia')
    .below(limite)
    .and((v) => v.estado === 'enviada' && cerrados.has(`${v.local}|${v.dia}`))
    .delete()
}

let enCurso = null
let otraVez = false

async function procesarTodo() {
  do {
    otraVez = false
    try {
      await procesar()
    } catch (error) {
      console.error('Error al sincronizar:', error)
    }
  } while (otraVez)
}

// Envía a Supabase lo pendiente. Nunca hay dos envíos a la vez: si se llama durante uno en
// curso, se repite al terminar, para incluir lo que se guardó mientras tanto.
export function sincronizar() {
  if (enCurso) {
    otraVez = true
    return enCurso
  }
  enCurso = procesarTodo().finally(() => {
    enCurso = null
  })
  return enCurso
}

// Cuántas ventas y cierres de este usuario faltan por enviar
export async function contarPorEnviar(usuarioId) {
  const ventas = await db.ventas
    .where('estado')
    .anyOf('pendiente', 'fallida')
    .filter((v) => v.vendedor_id === usuarioId)
    .count()
  const cierres = await db.cierres
    .where('estado')
    .anyOf('pendiente', 'fallido')
    .filter((c) => c.cerrado_por === usuarioId)
    .count()
  return { ventas, cierres }
}
