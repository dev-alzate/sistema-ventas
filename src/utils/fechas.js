// Todas las fechas se muestran en hora de Colombia, aunque el equipo tenga otra zona.
const ZONA = 'America/Bogota'

// Día de operación "AAAA-MM-DD" (columna "dia" de ventas y cierres)
export function diaOperacion(fecha = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(fecha)
}

// "mar, 24 nov 2026"
export function formatearFechaCorta(fecha) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(fecha)
}

// Recibo: "24/11/2026"
export function formatearFechaNumerica(fecha) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(fecha)
}

// Recibo: "21:32:08"
export function formatearHora24(fecha) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(fecha)
}

// "9:31:08 p. m."
export function formatearHora(fecha) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(fecha)
}

// "9:31 p. m."
export function formatearHoraCorta(fecha) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(fecha)
}

// Día "2026-11-24" → "martes, 24 de noviembre de 2026".
// Se usa el mediodía de Colombia (17:00 UTC) para que la zona no lo cambie de día.
export function formatearDiaLargo(dia) {
  return new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, dateStyle: 'full' }).format(
    new Date(`${dia}T17:00:00Z`),
  )
}
