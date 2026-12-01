import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { obtenerCierre, resumir, unirVentas, ventasDelServidor, ventasLocales } from '../lib/cierres'

// Cierre de un día en este equipo, o undefined si la caja está abierta.
export function useCierre(local, dia) {
  return useLiveQuery(() => obtenerCierre(local, dia), [local, dia])
}

// Resumen del día: ventas de este equipo más las que ya están en Supabase.
// "version" vuelve a consultar el servidor (p. ej. cuando cambia lo pendiente por enviar).
export function useResumenDia({ local, dia, usuarioId, version }) {
  const locales = useLiveQuery(() => ventasLocales(local, dia), [local, dia])
  const [remoto, setRemoto] = useState({ dia: null, ventas: null })

  useEffect(() => {
    let cancelado = false
    ventasDelServidor({ local, dia, usuarioId })
      .then((ventas) => {
        // Si no se pudo consultar (null) se conserva lo último que se supo
        if (!cancelado && ventas) setRemoto({ dia, ventas })
      })
      .catch((error) => console.error('No se pudo leer el resumen de Supabase:', error))
    return () => {
      cancelado = true
    }
  }, [local, dia, usuarioId, version])

  return useMemo(
    () => resumir(unirVentas(locales ?? [], remoto.dia === dia ? remoto.ventas : [])),
    [locales, remoto, dia],
  )
}
