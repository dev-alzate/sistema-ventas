import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BarraSuperior from '../../components/BarraSuperior'
import Boton from '../../components/Boton'
import EstadoConexion from '../../components/EstadoConexion'
import { IconoAlerta, IconoCandado, IconoCheck, IconoReloj } from '../../components/Iconos'
import Reloj from '../../components/Reloj'
import Tarjeta from '../../components/Tarjeta'
import { useAuth } from '../../hooks/useAuth'
import { useCierre, useResumenDia } from '../../hooks/useCierre'
import { useDia } from '../../hooks/useDia'
import { useSincronizacion } from '../../hooks/useSincronizacion'
import { cerrarDia } from '../../lib/cierres'
import { sincronizar } from '../../lib/sincronizacion'
import { formatearDiaLargo, formatearHoraCorta } from '../../utils/fechas'
import { contar, formatearPesos } from '../../utils/formato'

function HoraVenta({ titulo, hora }) {
  return (
    <Tarjeta className="flex items-center gap-3.5 px-5 py-[18px]">
      <span className="flex size-10 items-center justify-center rounded-lg bg-primario-claro text-primario">
        <IconoReloj />
      </span>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm text-texto-sec">{titulo}</span>
        <span className="text-[22px] font-bold">{hora ? formatearHoraCorta(hora) : '—'}</span>
      </div>
    </Tarjeta>
  )
}

// Cierre de caja del local (docs/diseno/4-cierre-de-caja.html).
export default function CierreCaja() {
  const { perfil } = useAuth()
  const navegar = useNavigate()
  const dia = useDia()
  const porEnviar = useSincronizacion(perfil)
  const cierre = useCierre(perfil.local, dia)
  const enVivo = useResumenDia({
    local: perfil.local,
    dia,
    usuarioId: perfil.id,
    version: porEnviar.ventas,
  })
  // Día que se está confirmando. Se guarda para que, si pasa la medianoche con la ventana
  // abierta, no se cierre por error el día que apenas empieza.
  const [diaPorConfirmar, setDiaPorConfirmar] = useState(null)
  const [cerrando, setCerrando] = useState(false)
  const [error, setError] = useState('')
  const confirmando = diaPorConfirmar !== null && diaPorConfirmar === dia && !cierre

  useEffect(() => {
    if (!confirmando) return
    const alPresionar = (e) => e.key === 'Escape' && setDiaPorConfirmar(null)
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [confirmando])

  // Con la caja cerrada se muestra lo que quedó registrado en el cierre
  const numVentas = cierre ? cierre.num_ventas : enVivo.num_ventas
  const total = cierre ? cierre.total : enVivo.total

  async function confirmar() {
    setError('')
    setCerrando(true)
    try {
      await cerrarDia({ local: perfil.local, dia: diaPorConfirmar, usuarioId: perfil.id, automatico: false })
      setDiaPorConfirmar(null)
      sincronizar()
    } catch (e) {
      console.error('No se pudo cerrar la caja:', e)
      setError('No se pudo cerrar la caja en este equipo. Intenta de nuevo.')
      setDiaPorConfirmar(null)
    } finally {
      setCerrando(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraSuperior>
        <Reloj />
        <EstadoConexion porEnviar={porEnviar} />
        <Boton variante="contorno" onClick={() => navegar('/local')}>
          Volver a ventas
        </Boton>
      </BarraSuperior>

      <main className="flex flex-1 justify-center px-4 py-8">
        <div className="flex w-full max-w-[780px] flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold">Cierre de caja</h1>
            <p className="text-[15px] text-texto-sec">
              Resumen del día · {formatearDiaLargo(dia)} · {perfil.nombre}
            </p>
          </div>

          {cierre && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-lg bg-exito-fondo px-4 py-3.5 text-[15px] text-exito-texto"
            >
              <IconoCheck className="shrink-0" />
              <span>
                <strong>Caja cerrada a las {formatearHoraCorta(new Date(cierre.cerrado_en))}</strong>{' '}
                {cierre.estado === 'enviado'
                  ? 'El resumen quedó registrado para el administrador.'
                  : 'El cierre está guardado en este equipo y se enviará al administrador cuando sea posible.'}
              </span>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3.5 font-medium text-error-texto">
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Tarjeta className="flex flex-wrap items-center gap-6 px-6 py-[22px] sm:col-span-2">
              <div className="flex flex-[1_1_260px] flex-col gap-1.5">
                <span className="text-sm font-semibold text-texto-sec">Total vendido en efectivo</span>
                <span className="text-[44px] leading-tight font-extrabold tracking-tight tabular-nums">
                  {formatearPesos(total)}
                </span>
              </div>
              <div className="flex flex-col gap-1.5 border-l border-borde pl-6">
                <span className="text-sm font-semibold text-texto-sec">Número de ventas</span>
                <span className="text-4xl font-extrabold tabular-nums">{numVentas}</span>
              </div>
            </Tarjeta>
            <HoraVenta titulo="Primera venta" hora={enVivo.primera} />
            <HoraVenta titulo="Última venta" hora={enVivo.ultima} />
          </div>

          {porEnviar.ventas > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg bg-alerta-fondo px-4 py-3.5 text-[15px] text-alerta-texto"
            >
              <IconoAlerta tamano={22} className="mt-px shrink-0" />
              <div className="flex flex-col gap-0.5">
                <strong>Hay {contar(porEnviar.ventas, 'venta', 'ventas')} por enviar</strong>
                <span>
                  Están guardadas en este equipo y se enviarán automáticamente cuando haya conexión. No
                  borres los datos del navegador.
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <Boton variante="neutro" className="h-[52px] px-6 text-base" onClick={() => navegar('/local')}>
              {cierre ? 'Volver' : 'Cancelar'}
            </Boton>
            <Boton
              variante="cobrar"
              className="h-[52px] px-6 text-lg font-bold"
              onClick={() => setDiaPorConfirmar(dia)}
              disabled={Boolean(cierre) || numVentas === 0}
            >
              <IconoCandado /> {cierre ? 'Caja cerrada' : 'Confirmar cierre de caja'}
            </Boton>
          </div>
          {!cierre && numVentas === 0 && (
            <p className="text-right text-sm text-texto-sec">Todavía no hay ventas para cerrar hoy.</p>
          )}
        </div>
      </main>

      {confirmando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-texto/45 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cierre-titulo"
            aria-describedby="cierre-texto"
            className="flex w-full max-w-[440px] flex-col gap-4 rounded-lg bg-tarjeta p-6 shadow-modal"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-exito-fondo text-cobrar">
                <IconoCandado />
              </span>
              <h2 id="cierre-titulo" className="text-[19px] font-bold">
                ¿Confirmar cierre de caja?
              </h2>
            </div>
            <p id="cierre-texto" className="text-[15px] leading-normal">
              Se registrará el cierre de <strong>{perfil.nombre}</strong> del {formatearDiaLargo(dia)} con{' '}
              <strong>{contar(numVentas, 'venta', 'ventas')}</strong> por{' '}
              <strong>{formatearPesos(total)}</strong>. Después no se podrá vender más hoy.
            </p>
            <div className="flex justify-end gap-2.5">
              <Boton
                variante="neutro"
                className="h-[46px] text-[15px]"
                onClick={() => setDiaPorConfirmar(null)}
                autoFocus
              >
                Cancelar
              </Boton>
              <Boton
                variante="cobrar"
                className="h-[46px] px-5 text-base font-bold"
                onClick={confirmar}
                disabled={cerrando}
              >
                Sí, cerrar caja
              </Boton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
