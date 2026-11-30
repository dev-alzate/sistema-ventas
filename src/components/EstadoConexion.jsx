import { useEnLinea } from '../hooks/useEnLinea'
import { textoPorEnviar } from '../utils/formato'
import Insignia from './Insignia'

// Estado de la conexión y de lo que falta por enviar a Supabase.
export default function EstadoConexion({ porEnviar }) {
  const enLinea = useEnLinea()
  const pendiente = porEnviar ? textoPorEnviar(porEnviar) : ''

  if (!enLinea) {
    return (
      <Insignia tono="alerta">
        {pendiente ? `Sin conexión · ${pendiente} por enviar` : 'Sin conexión'}
      </Insignia>
    )
  }
  if (pendiente) return <Insignia tono="info">En línea · {pendiente} por enviar</Insignia>
  return <Insignia tono="exito">En línea</Insignia>
}
