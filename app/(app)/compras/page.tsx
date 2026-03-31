'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatPeso } from '@/lib/calculos'
import { Compra, Insumo } from '@/types'
import { Plus, X, Save, Loader2, ClipboardList } from 'lucide-react'

export default function ComprasPage() {
  const [compras, setCompras] = useState<Compra[]>([])
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [totalMes, setTotalMes] = useState(0)
  const [form, setForm] = useState({
    insumo_id: '',
    cantidad_presentaciones: 1,
    precio_unitario: 0,
    fecha: new Date().toISOString().split('T')[0],
    nota: '',
  })

  async function load() {
    const primerDiaMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
    const [{ data: c }, { data: i }] = await Promise.all([
      supabase.from('compras').select('*, insumo:insumos(nombre, unidad)').order('fecha', { ascending: false }).limit(100),
      supabase.from('insumos').select('*').order('nombre'),
    ])
    setCompras(c ?? [])
    setInsumos(i ?? [])
    const mes = (c ?? []).filter((x: any) => x.fecha >= primerDiaMes).reduce((acc: number, x: any) => acc + x.total, 0)
    setTotalMes(mes)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleSave() {
    if (!form.insumo_id || form.precio_unitario <= 0) return
    setSaving(true)

    // Actualizar precio en maestro si cambió
    const insumo = insumos.find(i => i.id === form.insumo_id)
    if (insumo && insumo.precio_actual !== form.precio_unitario) {
      await supabase.from('insumos').update({ precio_actual: form.precio_unitario }).eq('id', form.insumo_id)
    }

    await supabase.from('compras').insert({
      insumo_id: form.insumo_id,
      cantidad_presentaciones: form.cantidad_presentaciones,
      precio_unitario: form.precio_unitario,
      fecha: form.fecha,
      nota: form.nota || null,
    })

    setForm({ insumo_id: '', cantidad_presentaciones: 1, precio_unitario: 0, fecha: new Date().toISOString().split('T')[0], nota: '' })
    setShowForm(false)
    setSaving(false)
    load()
  }

  function handleInsumoChange(id: string) {
    const insumo = insumos.find(i => i.id === id)
    setForm(f => ({ ...f, insumo_id: id, precio_unitario: insumo?.precio_actual ?? 0 }))
  }

  // Agrupar por mes
  const grupos = compras.reduce((acc, c) => {
    const mes = c.fecha.slice(0, 7)
    if (!acc[mes]) acc[mes] = []
    acc[mes].push(c)
    return acc
  }, {} as Record<string, Compra[]>)

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Compras</h1>
          <p className="text-gray-500 mt-1">Registro de insumos comprados</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md hover:opacity-90 transition-opacity"
          style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
          <Plus size={18} /> Registrar compra
        </button>
      </div>

      {/* Resumen mes */}
      <div className="rounded-2xl p-6 text-white" style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
        <p className="text-sm text-white/80">Gasto total este mes</p>
        <p className="text-4xl font-bold mt-1">{formatPeso(totalMes)}</p>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Nueva compra</h2>
            <button onClick={() => setShowForm(false)} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Insumo</label>
              <select value={form.insumo_id} onChange={e => handleInsumoChange(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200">
                <option value="">Seleccionar insumo...</option>
                {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad de presentaciones</label>
              <input type="number" min={1} value={form.cantidad_presentaciones} onChange={e => setForm(f => ({ ...f, cantidad_presentaciones: +e.target.value }))}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio unitario ($)</label>
              <input type="number" value={form.precio_unitario} onChange={e => setForm(f => ({ ...f, precio_unitario: +e.target.value }))}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
              <input type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nota (opcional)</label>
              <input value={form.nota} onChange={e => setForm(f => ({ ...f, nota: e.target.value }))} placeholder="Ej: Maxiconsumo"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
            </div>
          </div>
          {form.insumo_id && form.precio_unitario > 0 && (
            <div className="bg-orange-50 rounded-xl px-4 py-3 text-sm">
              <span className="text-gray-600">Total: </span>
              <span className="font-bold text-orange-600">{formatPeso(form.cantidad_presentaciones * form.precio_unitario)}</span>
              {insumos.find(i => i.id === form.insumo_id)?.precio_actual !== form.precio_unitario && (
                <span className="ml-3 text-amber-600 text-xs">⚠️ Se actualizará el precio en el maestro de insumos</span>
              )}
            </div>
          )}
          <button onClick={handleSave} disabled={saving || !form.insumo_id || form.precio_unitario <= 0}
            className="w-full py-3 rounded-xl text-white font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Guardar compra
          </button>
        </div>
      )}

      {/* Lista agrupada por mes */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-pink-400" size={32} /></div>
      ) : Object.keys(grupos).length === 0 ? (
        <div className="text-center py-20">
          <ClipboardList size={48} className="mx-auto text-gray-200 mb-4" />
          <p className="text-gray-500">No hay compras registradas</p>
        </div>
      ) : (
        Object.entries(grupos).map(([mes, items]) => {
          const [anio, numMes] = mes.split('-')
          const label = new Date(+anio, +numMes - 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
          const totalGrupo = items.reduce((acc, c) => acc + c.total, 0)
          return (
            <div key={mes} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50">
                <h3 className="font-semibold text-gray-700 capitalize">{label}</h3>
                <span className="font-bold text-gray-900">{formatPeso(totalGrupo)}</span>
              </div>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-50">
                  {items.map(c => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-6 py-3 font-medium text-gray-900">{(c.insumo as any)?.nombre ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{c.fecha}</td>
                      <td className="px-4 py-3 text-gray-500">{c.cantidad_presentaciones}×{formatPeso(c.precio_unitario)}</td>
                      {c.nota && <td className="px-4 py-3 text-gray-400 text-xs">{c.nota}</td>}
                      <td className="px-6 py-3 text-right font-semibold text-gray-900">{formatPeso(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        })
      )}
    </div>
  )
}
