import * as XLSX from 'xlsx'

export interface InsumoImportado {
  nombre: string
  unidad: string
  cantidad_presentacion: number
  precio_actual: number
}

export interface RecetaImportada {
  nombre: string
  gastos_extra: number
  rentabilidad: number
  ingredientes: {
    nombre: string
    unidad: string
    cantidad_presentacion: number
    precio_actual: number
    cantidad_usada: number
  }[]
}

// Hojas que no son recetas
const HOJAS_EXCLUIDAS = ['COTIZADOR', 'COMPRAS FEBRERO 2026', 'Hoja1', 'Hoja2', 'Hoja3']

export function parsearExcel(buffer: ArrayBuffer): {
  recetas: RecetaImportada[]
  insumos: InsumoImportado[]
} {
  const wb = XLSX.read(buffer, { type: 'array' })
  const recetas: RecetaImportada[] = []
  const insumosMap = new Map<string, InsumoImportado>()

  for (const sheetName of wb.SheetNames) {
    if (HOJAS_EXCLUIDAS.includes(sheetName)) continue

    const ws = wb.Sheets[sheetName]
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null })

    // Detectar offset de columnas (layout A o B)
    const headerRow = rows.find(r => r && r.some(c => c === 'PRODUCTO' || c === 'CANT. UTILIZADA'))
    if (!headerRow) continue

    const colProducto = headerRow.indexOf('PRODUCTO')
    const colTipo = headerRow.indexOf('TIPO PESO/LT')
    const colPeso = headerRow.indexOf('PESO/LTR')
    const colCosto = headerRow.indexOf('COSTO')
    const colCantUsada = headerRow.indexOf('CANT. UTILIZADA')

    if (colProducto === -1 || colCantUsada === -1) continue

    const headerRowIdx = rows.indexOf(headerRow)

    // Extraer gastos_extra y rentabilidad
    let gastos_extra = 0
    let rentabilidad = 2

    for (const row of rows.slice(0, headerRowIdx)) {
      if (!row) continue
      const gastoIdx = row.findIndex(c => typeof c === 'string' && c.includes('GASTOS EXTRA'))
      if (gastoIdx !== -1 && typeof row[gastoIdx + 1] === 'number') gastos_extra = row[gastoIdx + 1]
      const rentIdx = row.findIndex(c => typeof c === 'string' && c.includes('RENTABILIDAD'))
      if (rentIdx !== -1 && typeof row[rentIdx + 1] === 'number') rentabilidad = row[rentIdx + 1]
    }

    const ingredientes: RecetaImportada['ingredientes'] = []

    for (const row of rows.slice(headerRowIdx + 1)) {
      if (!row) continue
      const nombre = row[colProducto]
      const unidad = row[colTipo]
      const peso = row[colPeso]
      const costo = row[colCosto]
      const cantUsada = row[colCantUsada]

      if (!nombre || typeof nombre !== 'string') continue
      if (!unidad || !['KG', 'LT', 'UNI'].includes(unidad)) continue
      if (!cantUsada || typeof cantUsada !== 'number') continue
      if (!costo || typeof costo !== 'number') continue

      const ing = {
        nombre: nombre.trim(),
        unidad,
        cantidad_presentacion: typeof peso === 'number' ? peso : 1,
        precio_actual: costo,
        cantidad_usada: cantUsada,
      }
      ingredientes.push(ing)

      // Acumular en maestro de insumos (último precio gana)
      insumosMap.set(ing.nombre.toLowerCase(), {
        nombre: ing.nombre,
        unidad: ing.unidad,
        cantidad_presentacion: ing.cantidad_presentacion,
        precio_actual: ing.precio_actual,
      })
    }

    if (ingredientes.length > 0) {
      recetas.push({ nombre: sheetName, gastos_extra, rentabilidad, ingredientes })
    }
  }

  return { recetas, insumos: Array.from(insumosMap.values()) }
}
