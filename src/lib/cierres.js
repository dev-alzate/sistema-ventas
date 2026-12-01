import { db } from './db'
import { supabase } from './supabase'
import { diaOperacion } from '../utils/fechas'

const FILAS_POR_CONSULTA = 1000 // máximo que devuelve Supabase por consulta

export function resumir(ventas) {
  const horas = ventas.map((v) => new Date(v.creada_en).getTime())
  return {
    num_ventas: ventas.length,
    total: ventas.reduce((suma, v) => suma + v.total, 0),
    primera: horas.length ? new Date(Math.min(...horas)) : null,
    ultima: horas.length ? new Date(Math.max(...horas)) : null,
  }
}

export function ventasLocales(local, dia) {
  return db.ventas.where('[local+dia]').equals([local, dia]).toArray()
}

export function obtenerCierre(local, dia) {
  return db.cierres.where('[local+dia]').equals([local, dia]).first()
}

// ¿La sesión de Supabase es de este usuario? Sin sesión válida, Supabase responde
// "0 filas" sin error (por el RLS), y eso no debe confundirse con "no hay datos".
async function sesionDe(usuarioId) {
  const { data } = await supabase.auth.getSession()
  return data.session?.user?.id === usuarioId
}

// Ventas del día que ya están en Supabase (incluye las de otro equipo del mismo local).
// Devuelve null si no se pudo consultar.
export async function ventasDelServidor({ local, dia, usuarioId }) {
  if (!navigator.onLine || !(await sesionDe(usuarioId))) return null
  const todas = []
  for (let desde = 0; ; desde += FILAS_POR_CONSULTA) {
    const { data, error } = await supabase
      .from('ventas')
      .select('id, total, creada_en')
      .eq('local', local)
      .eq('dia', dia)
      .order('id')
      .range(desde, desde + FILAS_POR_CONSULTA - 1)
    if (error) return null
    todas.push(...data)
    if (data.length < FILAS_POR_CONSULTA) return todas
  }
}

// Une las ventas del equipo y las del servidor sin contar dos veces la misma (por id)
export function unirVentas(locales, remotas) {
  return [...new Map([...(remotas ?? []), ...locales].map((v) => [v.id, v])).values()]
}

// Cierra un día en el equipo. Desde este momento guardarVenta() rechaza ventas de ese día.
// Todo va en una transacción para que no se cuele una venta entre el cálculo y el cierre.
export async function cerrarDia({ local, dia, usuarioId, automatico }) {
  return db.transaction('rw', db.cierres, db.ventas, async () => {
    const existente = await obtenerCierre(local, dia)
    if (existente) return existente
    const { num_ventas, total } = resumir(await ventasLocales(local, dia))
    const cierre = {
      id: crypto.randomUUID(),
      local,
      dia,
      num_ventas,
      total,
      automatico,
      cerrado_en: new Date().toISOString(),
      cerrado_por: usuarioId,
      estado: 'pendiente',
    }
    await db.cierres.add(cierre)
    return cierre
  })
}

// Cierra los días anteriores con ventas en este equipo que quedaron sin cerrar.
export async function cerrarDiasAnteriores({ id: usuarioId, local }) {
  const hoy = diaOperacion()
  const anteriores = await db.ventas
    .where('dia')
    .below(hoy)
    .and((v) => v.local === local)
    .toArray()
  for (const dia of [...new Set(anteriores.map((v) => v.dia))].sort()) {
    await cerrarDia({ local, dia, usuarioId, automatico: true })
  }
}

// Pone el equipo de acuerdo con Supabase sobre si HOY está cerrado:
//  - se cerró desde otro equipo del local → aquí también queda cerrado
//  - el admin borró el cierre → se puede volver a vender
export async function actualizarCierreDeHoy({ id: usuarioId, local }) {
  const dia = diaOperacion()
  const antes = await obtenerCierre(local, dia)
  if (!navigator.onLine || !(await sesionDe(usuarioId))) return
  const { data, error } = await supabase
    .from('cierres')
    .select('id, local, dia, num_ventas, total, automatico, cerrado_en, cerrado_por')
    .eq('local', local)
    .eq('dia', dia)
    .maybeSingle()
  if (error) return
  if (data) {
    await db.transaction('rw', db.cierres, async () => {
      const actual = await obtenerCierre(local, dia)
      if (actual && actual.id !== data.id) await db.cierres.delete(actual.id)
      await db.cierres.put({ ...data, estado: 'enviado' })
    })
  } else if (antes?.estado === 'enviado') {
    await db.cierres.delete(antes.id)
  }
}
