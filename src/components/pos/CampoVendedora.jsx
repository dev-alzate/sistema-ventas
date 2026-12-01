import { normalizarNombre } from '../../utils/nombres'

// Quién atendió la venta (opcional). La cajera siempre lo escribe: sin sugerencias.
// Enter pasa al efectivo en vez de cobrar.
export default function CampoVendedora({ valor, alCambiar }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="vendedora" className="text-sm font-semibold">
        Vendedora que atendió <span className="font-normal text-texto-sec">(opcional)</span>
      </label>
      <input
        id="vendedora"
        type="text"
        autoComplete="off"
        maxLength={60}
        placeholder="Nombre de la vendedora"
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        onBlur={() => alCambiar(normalizarNombre(valor))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          document.getElementById('efectivo')?.focus()
        }}
        className="h-11 w-full rounded-md border border-borde bg-tarjeta px-3.5 text-base placeholder:text-texto-tenue"
      />
    </div>
  )
}
