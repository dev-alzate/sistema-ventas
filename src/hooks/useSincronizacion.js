import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { actualizarCierreDeHoy, cerrarDiasAnteriores } from '../lib/cierres'
import { contarPorEnviar, sincronizar } from '../lib/sincronizacion'
import { ajustarContador } from '../lib/ventas'

const CADA_MINUTO = 60_000
const NADA = { ventas: 0, cierres: 0 }

// Mantiene el equipo al día con Supabase: al abrir la pantalla, cuando vuelve internet y cada
// minuto (el evento "online" no siempre se dispara). En cada vuelta:
//   1. cierra los días anteriores que quedaron abiertos (también si pasa la medianoche)
//   2. envía las ventas y los cierres pendientes
//   3. revisa si el día de hoy ya está cerrado en Supabase
// Devuelve { ventas, cierres }: cuánto falta por enviar; se actualiza solo.
export function useSincronizacion(perfil) {
  const usuarioId = perfil?.id
  const local = perfil?.local

  useEffect(() => {
    if (!usuarioId || !local) return
    const yo = { id: usuarioId, local }

    async function ponerAlDia() {
      try {
        await cerrarDiasAnteriores(yo)
        await sincronizar()
        await actualizarCierreDeHoy(yo)
      } catch (error) {
        console.error('Error al poner el equipo al día:', error)
      }
    }

    ajustarContador(local).catch(() => {})
    ponerAlDia()
    window.addEventListener('online', ponerAlDia)
    const intervalo = setInterval(ponerAlDia, CADA_MINUTO)
    return () => {
      window.removeEventListener('online', ponerAlDia)
      clearInterval(intervalo)
    }
  }, [usuarioId, local])

  return useLiveQuery(() => (usuarioId ? contarPorEnviar(usuarioId) : NADA), [usuarioId], NADA)
}
