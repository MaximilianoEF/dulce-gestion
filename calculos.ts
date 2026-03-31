import { Receta, RecetaIngrediente, RecetaResumen } from '@/types'

export function calcularCostoIngrediente(
  cantidad_usada: number,
  unidad: string,
  cantidad_presentacion: number,
  precio_actual: number
): number {
  if (unidad === 'UNI') {
    return (precio_actual / cantidad_presentacion) * cantidad_usada
  }
  // Para KG y LT: precio por gramo/ml * cantidad usada en gramos/ml
  return (precio_actual / cantidad_presentacion / 1000) * cantidad_usada
}

export function calcularResumenReceta(
  receta: Receta,
  ingredientes: RecetaIngrediente[]
): RecetaResumen {
  const costo_ingredientes = ingredientes.reduce((acc, ing) => {
    if (!ing.insumo) return acc
    return acc + calcularCostoIngrediente(
      ing.cantidad_usada,
      ing.insumo.unidad,
      ing.insumo.cantidad_presentacion,
      ing.insumo.precio_actual
    )
  }, 0)

  const subtotal = costo_ingredientes + receta.gastos_extra
  const rentabilidad_monto = subtotal * receta.rentabilidad
  const precio_final = subtotal + rentabilidad_monto
  const precio_por_unidad = precio_final / receta.rinde_unidades

  return {
    costo_ingredientes,
    gastos_extra: receta.gastos_extra,
    subtotal,
    rentabilidad_monto,
    precio_final,
    precio_por_unidad,
  }
}

export function formatPeso(valor: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor)
}

export function formatUnidad(unidad: string): string {
  const map: Record<string, string> = { KG: 'kg', LT: 'lt', UNI: 'unid.' }
  return map[unidad] ?? unidad
}
