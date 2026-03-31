'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Receta } from '@/types'
import { calcularResumenReceta, formatPeso } from '@/lib/calculos'
import { parsearExcel } from '@/lib/importar-excel'
import { Plus, Search, ArrowRight, FileSpreadsheet, Loader2, BookOpen } from 'lucide-react'
import Link from 'next/link'

const CATEGORIAS = ['Tortas', 'Tartas', 'Masas', 'Cremas', 'Postres', 'Otros']

export default function RecetasPage() {
  const [recetas, setRecetas] = useState<(Receta & { precio_final?: number })[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function load() {
    const { data: recetasData } = await supabase
      .from('recetas')
      .select('*, ingredientes:receta_ingredientes(*, insumo:insumos(*))')
      .order('nombre')

    const enriched = (recetasData ?? []).map((r: any) => {
      const resumen = calcularResumenReceta(r, r.ingredientes ?? [])
      return { ...r, precio_final: resumen.precio_final }
    })
    setRecetas(enriched)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportMsg('Leyendo archivo...')

    try {
      const buffer = await file.arrayBuffer()
      const { recetas: recetasImport, insumos: insumosImport } = parsearExcel(buffer)
      setImportMsg(`Encontré ${recetasImport.length} recetas y ${insumosImport.length} insumos. Importando...`)

      // Upsert insumos
      const insumosUpsert = insumosImport.map(i => ({
        nombre: i.nombre, unidad: i.unidad,
        cantidad_presentacion: i.cantidad_presentacion, precio_actual: i.precio_actual
      }))
      const { data: insumosDB } = await supabase
        .from('insumos').upsert(insumosUpsert, { onConflict: 'nombre', ignoreDuplicates: false })
        .select('id, nombre')

      const insumoMap = new Map((insumosDB ?? []).map((i: any) => [i.nombre.toLowerCase(), i.id]))

      // Si faltan IDs, buscar
      if (insumoMap.size < insumosImport.length) {
        const { data: todos } = await supabase.from('insumos').select('id, nombre')
        ;(todos ?? []).forEach((i: any) => insumoMap.set(i.nombre.toLowerCase(), i.id))
      }

      // Insertar recetas
      for (const r of recetasImport) {
        const { data: recetaDB } = await supabase.from('recetas').insert({
          nombre: r.nombre, categoria: 'Sin categoría',
          gastos_extra: r.gastos_extra, rentabilidad: r.rentabilidad, rinde_unidades: 1
        }).select().single()

        if (!recetaDB) continue

        const ingredientes = r.ingredientes
          .filter(ing => insumoMap.has(ing.nombre.toLowerCase()))
          .map(ing => ({ receta_id: recetaDB.id, insumo_id: insumoMap.get(ing.nombre.toLowerCase()), cantidad_usada: ing.cantidad_usada }))

        if (ingredientes.length > 0) {
          await supabase.from('receta_ingredientes').insert(ingredientes)
        }
      }

      setImportMsg(`✅ Importación completa: ${recetasImport.length} recetas cargadas.`)
      setTimeout(() => setImportMsg(''), 4000)
      load()
    } catch (err: any) {
      setImportMsg(`❌ Error: ${err.message}`)
    }
    setImporting(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const filtered = recetas.filter(r =>
    r.nombre.toLowerCase().includes(search.toLowerCase()) ||
    r.categoria.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Recetas</h1>
          <p className="text-gray-500 mt-1">{recetas.length} receta{recetas.length !== 1 ? 's' : ''} cargada{recetas.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <input ref={fileRef} type="file" accept=".xlsx,.xlsm,.xls" className="hidden" onChange={handleImport} />
          <button onClick={() => fileRef.current?.click()} disabled={importing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
            {importing ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} className="text-green-600" />}
            Importar Excel
          </button>
          <Link href="/recetas/nueva"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md hover:opacity-90 transition-opacity"
            style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
            <Plus size={18} /> Nueva receta
          </Link>
        </div>
      </div>

      {importMsg && (
        <div className="bg-blue-50 border border-blue-200 text-blue-700 text-sm px-4 py-3 rounded-xl">{importMsg}</div>
      )}

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar receta o categoría..."
          className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-pink-400" size={32} /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen size={48} className="mx-auto text-gray-200 mb-4" />
          <p className="text-gray-500">No hay recetas todavía</p>
          <p className="text-sm text-gray-400 mt-1">Importá tu Excel o creá una nueva</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(r => (
            <Link key={r.id} href={`/recetas/${r.id}`}
              className="group bg-white rounded-2xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-all hover:-translate-y-0.5">
              <div className="flex items-start justify-between mb-3">
                <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-orange-100 text-orange-600">{r.categoria}</span>
                <ArrowRight size={16} className="text-gray-300 group-hover:text-pink-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="font-bold text-gray-900 mb-1">{r.nombre}</h3>
              {r.descripcion && <p className="text-xs text-gray-400 mb-3 line-clamp-2">{r.descripcion}</p>}
              <div className="mt-4 pt-4 border-t border-gray-50">
                <p className="text-xs text-gray-400">Precio sugerido</p>
                <p className="text-lg font-bold" style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  {r.precio_final ? formatPeso(r.precio_final) : '—'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
