// "  ana   MARÍA " → "Ana María"
export function normalizarNombre(texto) {
  return texto
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-CO')
    .replace(/(^|[\s'-])(\p{L})/gu, (_, antes, letra) => antes + letra.toLocaleUpperCase('es-CO'))
}

// Para agrupar las ventas por vendedora sin importar mayúsculas, tildes ni espacios: "María" y "maria " son la misma.
// La ñ se conserva: "Peña" y "Pena" son distintas.
export function claveNombre(texto) {
  return normalizarNombre(texto)
    .toLocaleLowerCase('es-CO')
    .normalize('NFD')
    .replace(/ñ/g, 'ñ')
    .replace(/[̀-ͯ]/g, '')
}
