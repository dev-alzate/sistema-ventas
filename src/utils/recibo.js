import { formatearFechaNumerica, formatearHora24 } from './fechas'
import { formatearNumeroVenta, formatearPesos } from './formato'

// Datos del recibo ya formateados. Los usan la vista previa (HTML) y el PDF,
// así los dos muestran exactamente lo mismo. Sin datos de empresa (CLAUDE.md).
export function datosRecibo(venta) {
  const fecha = new Date(venta.creada_en)
  const unidades = venta.items.reduce((suma, i) => suma + i.cantidad, 0)
  return {
    local: `Local ${venta.local}`,
    numero: formatearNumeroVenta(venta.local, venta.numero),
    fecha: formatearFechaNumerica(fecha),
    hora: formatearHora24(fecha),
    vendedora: venta.vendedora || '',
    items: venta.items.map((i) => ({
      id: i.id,
      nombre: i.nombre,
      detalle: `${i.cantidad} × ${formatearPesos(i.precio_unitario)}`,
      subtotal: formatearPesos(i.cantidad * i.precio_unitario),
    })),
    total: formatearPesos(venta.total),
    efectivo: formatearPesos(venta.efectivo_recibido),
    cambio: formatearPesos(venta.cambio),
    unidades: `${unidades} ${unidades === 1 ? 'artículo' : 'artículos'}`,
  }
}

// --- PDF en formato tirilla de 80 mm ---
const ANCHO = 80 // mm
const MARGEN = 4 // las impresoras térmicas de 80 mm imprimen ~72 mm
const DERECHA = ANCHO - MARGEN
const CENTRO = ANCHO / 2
const INTERLINEA = 4.2 // mm por línea de texto de 9 pt

// Dibuja el recibo y devuelve hasta dónde llegó (y), para calcular el alto del papel.
function dibujar(doc, d) {
  let y = MARGEN + 4

  const texto = (t, x, opciones = {}) => doc.text(t, x, y, opciones)
  const fila = (izquierda, derecha, negrita = false) => {
    doc.setFont('courier', negrita ? 'bold' : 'normal')
    texto(izquierda, MARGEN)
    texto(derecha, DERECHA, { align: 'right' })
    y += INTERLINEA
  }
  const centrado = (t, tamano = 9, negrita = false) => {
    doc.setFont('courier', negrita ? 'bold' : 'normal').setFontSize(tamano)
    texto(t, CENTRO, { align: 'center' })
    y += INTERLINEA
    doc.setFontSize(9)
  }
  const separador = () => {
    y -= 1
    doc.setLineDashPattern([1, 1], 0).setLineWidth(0.2)
    doc.line(MARGEN, y, DERECHA, y)
    y += 4.5
  }

  centrado('RECIBO DE VENTA', 11, true)
  centrado(d.local)
  separador()

  fila('Venta n.º', d.numero, true)
  fila('Fecha', d.fecha)
  fila('Hora', d.hora)
  if (d.vendedora) {
    // Un nombre largo se parte en varias líneas, alineado a la derecha
    doc.setFont('courier', 'normal')
    const lineas = doc.splitTextToSize(d.vendedora, DERECHA - MARGEN - 20)
    lineas.forEach((linea, i) => fila(i === 0 ? 'Atendió' : '', linea))
  }
  separador()

  for (const item of d.items) {
    doc.setFont('courier', 'normal')
    // Los nombres largos se parten en varias líneas
    for (const linea of doc.splitTextToSize(item.nombre, DERECHA - MARGEN)) {
      texto(linea, MARGEN)
      y += INTERLINEA
    }
    fila(`  ${item.detalle}`, item.subtotal)
    y += 1
  }
  separador()

  doc.setFontSize(12)
  y += 0.5
  fila('TOTAL', d.total, true)
  y += 0.5
  doc.setFontSize(9)
  fila('Efectivo recibido', d.efectivo)
  fila('Cambio', d.cambio, true)
  separador()

  centrado(d.unidades)
  centrado('¡Gracias por su compra!')
  return y
}

// Genera y descarga el PDF. jsPDF se carga solo cuando se necesita
// (así no hace más pesada la carga inicial de la app).
export async function descargarReciboPDF(venta) {
  const { jsPDF } = await import('jspdf')
  const d = datosRecibo(venta)

  // 1.ª pasada en una hoja muy larga solo para medir el alto que ocupa
  const medida = new jsPDF({ unit: 'mm', format: [ANCHO, 1000] })
  medida.setFontSize(9)
  const alto = Math.ceil(dibujar(medida, d) + MARGEN)

  const doc = new jsPDF({ unit: 'mm', format: [ANCHO, alto] })
  doc.setFontSize(9)
  dibujar(doc, d)
  doc.save(`recibo-${d.numero}.pdf`)
}
