'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { calcularCostoIngrediente, calcularResumenReceta, formatPeso, formatUnidad } from '@/lib/calculos'
import { Receta, RecetaIngrediente, Insumo } from '@/types'
import { ArrowLeft, Pencil, Trash2, Plus, X, Save, Loader2 } from 'lucide-react'
import Link from 'next/link'

const CATEGORIAS = ['Tortas', 'Tartas', 'Masas', 'Cremas', 'Postres', 'Otros', 'Sin categoría']

export default function RecetaDetallePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [receta, setReceta] = useState<Receta | null>(null)
  const [ingredientes, setIngredientes] = useState<RecetaIngrediente[]>([])
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<Partial<Receta>>({})
  const [addingIng, setAddingIng] = useState(false)
  const [newIng, setNewIng] = useState({ insumo_id: '', cantidad_usada: 0 })

  async function load() {
    const [{ data: r }, { data: ings }, { data: ins }] = await Promise.all([
      supabase.from('recetas').select('*').eq('id', id).single(),
      supabase.from('receta_ingredientes').select('*, insumo:insumos(*)').eq('receta_id', id),
      supabase.from('insumos').select('*').order('nombre'),
    ])
    if (r) { setReceta(r); setForm(r) }
    setIngredientes(ings ?? [])
    setInsumos(ins ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [id])

  async function saveReceta() {
    setSaving(true)
    await supabase.from('recetas').update(form).eq('id', id)
    setSaving(false)
    setEditing(false)
    load()
  }

  async function deleteReceta() {
    if (!confirm('¿Eliminás esta receta?')) return
    await supabase.from('recetas').delete().eq('id', id)
    router.push('/recetas')
  }

  async function addIngrediente() {
    if (!newIng.insumo_id || newIng.cantidad_usada <= 0) return
    await supabase.from('receta_ingredientes').insert({ receta_id: id, ...newIng })
    setNewIng({ insumo_id: '', cantidad_usada: 0 })
    setAddingIng(false)
    load()
  }

  async function removeIngrediente(ingId: string) {
    await supabase.from('receta_ingredientes').delete().eq('id', ingId)
    load()
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-pink-400" size={32} /></div>
  if (!receta) return <div className="text-center py-20 text-gray-400">Receta no encontrada</div>

  const resumen = calcularResumenReceta(receta, ingredientes)

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link href="/recetas" className="mt-1 p-2 text-gray-400 hover:text-gray-600 hover:bg-white rounded-xl transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          {editing ? (
            <div className="space-y-3">
              <input value={form.nombre ?? ''} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                className="text-2xl font-bold text-gray-900 border-b-2 border-pink-300 focus:outline-none bg-transparent w-full" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Categoría</label>
                  <select value={form.categoria ?? ''} onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200">
                    {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Rinde (unid.)</label>
                  <input type="number" value={form.rinde_unidades ?? 1} onChange={e => setForm(f => ({ ...f, rinde_unidades: +e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Gastos extra ($)</label>
                  <input type="number" value={form.gastos_extra ?? 0} onChange={e => setForm(f => ({ ...f, gastos_extra: +e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Rentabilidad (×)</label>
                  <input type="number" step="0.1" value={form.rentabilidad ?? 2} onChange={e => setForm(f => ({ ...f, rentabilidad: +e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-bold text-gray-900">{receta.nombre}</h1>
                <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-orange-100 text-orange-600">{receta.categoria}</span>
              </div>
              <p className="text-sm text-gray-400 mt-1">
                Rinde {receta.rinde_unidades} unidad{receta.rinde_unidades !== 1 ? 'es' : ''} · Rentabilidad ×{receta.rentabilidad} · Gastos extra {formatPeso(receta.gastos_extra)}
              </p>
            </div>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          {editing ? (
            <>
              <button onClick={() => setEditing(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-white rounded-xl transition-colors"><X size={18} /></button>
              <button onClick={saveReceta} disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Guardar
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)} className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-xl transition-colors"><Pencil size={18} /></button>
              <button onClick={deleteReceta} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"><Trash2 size={18} /></button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ingredientes */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">Ingredientes</h2>
            <button onClick={() => setAddingIng(true)}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white hover:opacity-90"
              style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
              <Plus size={14} /> Agregar
            </button>
          </div>

          {addingIng && (
            <div className="px-6 py-4 bg-orange-50 border-b border-orange-100 flex gap-3 items-end flex-wrap">
              <div className="flex-1 min-w-40">
                <label className="text-xs text-gray-600 mb-1 block">Insumo</label>
                <select value={newIng.insumo_id} onChange={e => setNewIng(n => ({ ...n, insumo_id: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200">
                  <option value="">Seleccionar...</option>
                  {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
                </select>
              </div>
              <div className="w-36">
                <label className="text-xs text-gray-600 mb-1 block">Cantidad (g/ml/unid.)</label>
                <input type="number" value={newIng.cantidad_usada} onChange={e => setNewIng(n => ({ ...n, cantidad_usada: +e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setAddingIng(false)} className="p-2 text-gray-400 hover:text-gray-600 border border-gray-200 rounded-xl"><X size={14} /></button>
                <button onClick={addIngrediente} className="p-2 text-white rounded-xl hover:opacity-90" style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}><Save size={14} /></button>
              </div>
            </div>
          )}

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-400 uppercase">Ingrediente</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400 uppercase">Cantidad</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400 uppercase">Costo unit.</th>
                <th className="text-right px-6 py-3 text-xs font-semibold text-gray-400 uppercase">Costo real</th>
                <th className="px-2 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {ingredientes.length === 0 && (
                <tr><td colSpan={5} className="text-center py-10 text-gray-300">Sin ingredientes</td></tr>
              )}
              {ingredientes.map(ing => {
                if (!ing.insumo) return null
                const costoUnit = ing.insumo.unidad === 'UNI'
                  ? ing.insumo.precio_actual / ing.insumo.cantidad_presentacion
                  : ing.insumo.precio_actual / ing.insumo.cantidad_presentacion / 1000
                const costoReal = calcularCostoIngrediente(ing.cantidad_usada, ing.insumo.unidad, ing.insumo.cantidad_presentacion, ing.insumo.precio_actual)
                return (
                  <tr key={ing.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3 font-medium text-gray-900">{ing.insumo.nombre}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{ing.cantidad_usada} {ing.insumo.unidad === 'UNI' ? 'u.' : ing.insumo.unidad === 'KG' ? 'g' : 'ml'}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{formatPeso(costoUnit)}/{ing.insumo.unidad === 'UNI' ? 'u.' : ing.insumo.unidad === 'KG' ? 'g' : 'ml'}</td>
                    <td className="px-6 py-3 text-right font-semibold text-gray-900">{formatPeso(costoReal)}</td>
                    <td className="px-2 py-3">
                      <button onClick={() => removeIngrediente(ing.id)} className="p-1.5 text-gray-300 hover:text-red-400 rounded-lg transition-colors"><X size={14} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Resumen de costos */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">Resumen de costos</h2>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Ingredientes</span>
                <span className="font-medium text-gray-900">{formatPeso(resumen.costo_ingredientes)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Gastos extra</span>
                <span className="font-medium text-gray-900">{formatPeso(resumen.gastos_extra)}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-gray-100 pt-3">
                <span className="text-gray-700 font-medium">Subtotal</span>
                <span className="font-semibold text-gray-900">{formatPeso(resumen.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Rentabilidad (×{receta.rentabilidad})</span>
                <span className="font-medium text-green-600">+{formatPeso(resumen.rentabilidad_monto)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-6 text-white" style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
            <p className="text-sm text-white/80 mb-1">Precio sugerido de venta</p>
            <p className="text-4xl font-bold">{formatPeso(resumen.precio_final)}</p>
            {receta.rinde_unidades > 1 && (
              <p className="text-sm text-white/80 mt-2">{formatPeso(resumen.precio_por_unidad)} por unidad</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
