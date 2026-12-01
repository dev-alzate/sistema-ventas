import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BarraSuperior from '../../components/BarraSuperior'
import Boton from '../../components/Boton'
import EstadoConexion from '../../components/EstadoConexion'
import { IconoCandado } from '../../components/Iconos'
import Reloj from '../../components/Reloj'
import Tarjeta from '../../components/Tarjeta'
import Carrito from '../../components/pos/Carrito'
import VistaRecibo from '../../components/pos/VistaRecibo'
import Productos from '../../components/pos/Productos'
import { useAuth } from '../../hooks/useAuth'
import { useCarrito } from '../../hooks/useCarrito'
import { useCierre } from '../../hooks/useCierre'
import { useDia } from '../../hooks/useDia'
import { useProductos } from '../../hooks/useProductos'
import { useSincronizacion } from '../../hooks/useSincronizacion'
import { cerrarDiasAnteriores } from '../../lib/cierres'
import { sincronizar } from '../../lib/sincronizacion'
import { crearVenta, DiaCerradoError, guardarVenta } from '../../lib/ventas'
import { formatearHoraCorta } from '../../utils/fechas'
import { normalizarNombre } from '../../utils/nombres'

// Punto de venta (docs/diseno/2-punto-de-venta.html): productos 65% / carrito 35%.
export default function PuntoDeVenta() {
  const { perfil } = useAuth()
  const navegar = useNavigate()
  const cierre = useCierre(perfil.local, useDia())
  const { productos, cargando, error } = useProductos()
  const porEnviar = useSincronizacion(perfil)
  const carrito = useCarrito()
  const [efectivo, setEfectivo] = useState(0)
  const [vendedora, setVendedora] = useState('')
  const [ventaCobrada, setVentaCobrada] = useState(null)
  const [errorGuardar, setErrorGuardar] = useState('')
  const guardando = useRef(false) // evita registrar dos veces la misma venta con doble Enter o clic

  function vaciar() {
    carrito.vaciar()
    setEfectivo(0)
    setVendedora('') // cada venta empieza sin vendedora, para no asignarla a la equivocada
  }

  // useCallback: la vista del recibo escucha la tecla Escape con esta función
  const cerrarRecibo = useCallback(() => setVentaCobrada(null), [])

  async function cobrar() {
    if (guardando.current) return
    guardando.current = true
    setErrorGuardar('')
    try {
      // Si pasó la medianoche con la app abierta, primero se cierra el día anterior
      await cerrarDiasAnteriores(perfil)
      // 1. Se guarda en el equipo (funciona sin internet) y recibe su número
      const venta = await guardarVenta(
        crearVenta({
          local: perfil.local,
          vendedorId: perfil.id,
          vendedora: normalizarNombre(vendedora),
          items: carrito.items,
          efectivo,
        }),
      )
      setVentaCobrada(venta)
      vaciar()
      // 2. Se intenta enviar a Supabase de inmediato; si no hay internet, queda pendiente
      sincronizar()
    } catch (e) {
      console.error('No se pudo guardar la venta:', e)
      setErrorGuardar(
        e instanceof DiaCerradoError
          ? 'La caja de hoy ya está cerrada. La venta no se registró.'
          : 'No se pudo guardar la venta en este equipo. No se cobró; intenta de nuevo.',
      )
    } finally {
      guardando.current = false
    }
  }

  function irACierre() {
    if (
      carrito.items.length > 0 &&
      !window.confirm('Hay productos en el carrito sin cobrar y se perderán. ¿Ir al cierre de caja?')
    ) {
      return
    }
    navegar('/local/cierre')
  }

  const cantidades = Object.fromEntries(carrito.items.map((i) => [i.id, i.cantidad]))

  return (
    <div className="flex min-h-screen flex-col">
      <BarraSuperior>
        <Reloj />
        <EstadoConexion porEnviar={porEnviar} />
        <Boton variante="contorno" onClick={irACierre}>
          <IconoCandado tamano={16} /> Cierre de caja
        </Boton>
      </BarraSuperior>

      {errorGuardar && (
        <p role="alert" className="mx-4 mt-4 rounded-md bg-error-fondo px-4 py-3 font-medium text-error-texto">
          {errorGuardar}
        </p>
      )}

      {cierre ? (
        <main className="flex flex-1 items-center justify-center p-4">
          <Tarjeta className="flex max-w-md flex-col items-center gap-4 p-8 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-exito-fondo text-cobrar">
              <IconoCandado tamano={24} />
            </span>
            <h1 className="text-xl font-bold">Caja cerrada</h1>
            <p className="text-texto-sec">
              La caja de hoy se cerró a las {formatearHoraCorta(new Date(cierre.cerrado_en))} Podrás vender
              de nuevo mañana.
            </p>
            <Boton variante="contorno" onClick={() => navegar('/local/cierre')}>
              Ver el cierre
            </Boton>
          </Tarjeta>
        </main>
      ) : (
        <main className="flex flex-1 flex-wrap items-start gap-4 p-4">
          <Productos
            className="flex-[65_1_560px]"
            productos={productos}
            cargando={cargando}
            error={error}
            cantidades={cantidades}
            alAgregar={carrito.agregar}
          />
          <Carrito
            className="flex-[35_1_380px] lg:sticky lg:top-4"
            carrito={carrito}
            efectivo={efectivo}
            setEfectivo={setEfectivo}
            vendedora={vendedora}
            setVendedora={setVendedora}
            alVaciar={vaciar}
            alCobrar={cobrar}
          />
        </main>
      )}

      {ventaCobrada && <VistaRecibo venta={ventaCobrada} alCerrar={cerrarRecibo} />}
    </div>
  )
}
