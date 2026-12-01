import { useEffect, useState } from 'react'
import Boton from '../Boton'
import { IconoCerrar, IconoCheck, IconoDescargar, IconoMas } from '../Iconos'
import { datosRecibo, descargarReciboPDF } from '../../utils/recibo'

// Vista previa del recibo después de cobrar (docs/diseno/3-recibo.html).
// "Nueva venta" tiene el foco: con Enter se pasa al siguiente cliente. Escape también cierra.
export default function VistaRecibo({ venta, alCerrar }) {
  const d = datosRecibo(venta)
  const [descargando, setDescargando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const alPresionar = (e) => e.key === 'Escape' && alCerrar()
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [alCerrar])

  async function descargar() {
    setError('')
    setDescargando(true)
    try {
      await descargarReciboPDF(venta)
    } catch (e) {
      console.error('No se pudo generar el PDF:', e)
      setError('No se pudo generar el PDF. Intenta de nuevo.')
    } finally {
      setDescargando(false)
    }
  }

  const separador = <div className="border-t border-dashed border-texto-tenue" />

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-texto/45 px-4 py-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recibo-titulo"
        className="flex max-h-full w-full max-w-[440px] flex-col overflow-hidden rounded-lg bg-tarjeta shadow-modal"
      >
        <div className="flex items-center gap-3 border-b border-borde px-5 py-4">
          <span className="flex size-8 items-center justify-center rounded-full bg-exito-fondo text-cobrar">
            <IconoCheck tamano={18} />
          </span>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 id="recibo-titulo" className="text-[17px] font-bold">
              Venta registrada
            </h2>
            <span className="text-[13px] text-texto-sec">Vista previa del recibo · 80 mm</span>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar"
            className="flex size-9 cursor-pointer items-center justify-center rounded-md text-texto-sec hover:bg-primario-claro"
          >
            <IconoCerrar />
          </button>
        </div>

        {/* Papel del recibo */}
        <div className="flex justify-center overflow-y-auto bg-[#EEF3F8] p-5">
          <div className="flex w-[302px] flex-col gap-2.5 bg-tarjeta px-[18px] pt-5 pb-6 font-mono text-xs leading-[1.55] shadow-[0_1px_4px_rgba(31,45,61,0.12)]">
            <div className="flex flex-col gap-0.5 text-center">
              <span className="text-sm font-bold tracking-[0.08em]">RECIBO DE VENTA</span>
              <span>{d.local}</span>
            </div>
            {separador}
            <div className="flex flex-col">
              <div className="flex justify-between">
                <span>Venta n.º</span>
                <span className="font-bold">{d.numero}</span>
              </div>
              <div className="flex justify-between">
                <span>Fecha</span>
                <span>{d.fecha}</span>
              </div>
              <div className="flex justify-between">
                <span>Hora</span>
                <span>{d.hora}</span>
              </div>
              {d.vendedora && (
                <div className="flex justify-between gap-4">
                  <span>Atendió</span>
                  <span className="min-w-0 text-right break-words">{d.vendedora}</span>
                </div>
              )}
            </div>
            {separador}
            <div className="flex flex-col gap-2">
              {d.items.map((item) => (
                <div key={item.id} className="flex flex-col">
                  <span>{item.nombre}</span>
                  <div className="flex justify-between">
                    <span className="text-[#4A5868]">{item.detalle}</span>
                    <span>{item.subtotal}</span>
                  </div>
                </div>
              ))}
            </div>
            {separador}
            <div className="flex justify-between text-base font-bold">
              <span>TOTAL</span>
              <span>{d.total}</span>
            </div>
            <div className="flex flex-col">
              <div className="flex justify-between">
                <span>Efectivo recibido</span>
                <span>{d.efectivo}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Cambio</span>
                <span>{d.cambio}</span>
              </div>
            </div>
            {separador}
            <span className="text-center">{d.unidades}</span>
            <span className="text-center">¡Gracias por su compra!</span>
          </div>
        </div>

        {error && (
          <p role="alert" className="mx-5 mt-4 rounded-md bg-error-fondo px-3.5 py-2.5 text-sm font-medium text-error-texto">
            {error}
          </p>
        )}

        <div className="flex gap-2.5 border-t border-borde px-5 py-4">
          <Boton variante="contorno" className="h-12 flex-1 text-[15px]" onClick={descargar} disabled={descargando}>
            <IconoDescargar tamano={18} /> {descargando ? 'Generando…' : 'Descargar PDF'}
          </Boton>
          <Boton className="h-12 flex-1 text-[15px] font-bold" onClick={alCerrar} autoFocus>
            <IconoMas tamano={16} /> Nueva venta
          </Boton>
        </div>
      </div>
    </div>
  )
}
