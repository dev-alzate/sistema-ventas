import { useEffect, useState } from 'react'
import { diaOperacion } from '../utils/fechas'

// Día de operación actual ("AAAA-MM-DD"). Cambia solo si la app queda abierta a medianoche.
export function useDia() {
  const [dia, setDia] = useState(() => diaOperacion())
  useEffect(() => {
    const intervalo = setInterval(() => setDia(diaOperacion()), 10_000)
    return () => clearInterval(intervalo)
  }, [])
  return dia
}
