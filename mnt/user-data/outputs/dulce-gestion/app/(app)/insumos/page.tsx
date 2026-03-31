'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatPeso, formatUnidad } from '@/lib/calculos'
import { Insumo } from '@/types'
import { Plus, Search, Pencil, History, Loader2, X, Check } from 'lucide-react'

type Modal = { type: 'create' | 'edit' | 'historial'; insumo?: Insumo }

export default function InsumosPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<Modal | null>(null)
  const [historial, setHistorial] = useState<any[]>([])

  async function load() {
    const { data } = await supabase.from('insumos').select('*').order('nombre')
    setInsumos(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function openHistorial(insumo: Insumo) {
    const { data } = await supabase
      .from('insumos_historial')
      .select('*')
      .eq('insumo_id', insumo.id)
      .order('registrado_en', { ascending: false })
      .limit(20)
    setHistorial(data ?? [])
    setModal({ type: 'historial', insumo })
  }

  const filtered = insumos.filter(i => i.nombre.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Insumos</h1>
          <p className="text-gray-500 mt-1">Maestro centralizado de precios</p>
        </div>
        <button
          onClick={() => setModal({ type: 'create' })}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md hover:opacity-90 transition-opacity"
          style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}
        >
          <Plus size={18} /> Nuevo insumo
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar insumo..."
          className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-pink-400" size={32} /></div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nombre</th>
                <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Unidad</th>
                <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Presentación</th>
                <th className="text-right px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Precio</th>
                <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="text-center py-16 text-gray-400">No hay insumos cargados</td></tr>
              )}
              {filtered.map(ins => (
                <tr key={ins.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-gray-900">{ins.nombre}</td>
                  <td className="px-4 py-4">
                    <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-purple-100 text-purple-700">{ins.unidad}</span>
                  </td>
                  <td className="px-4 py-4 text-gray-600">{ins.cantidad_presentacion} {formatUnidad(ins.unidad)}</td>
                  <td className="px-4 py-4 text-right font-semibold text-gray-900">{formatPeso(ins.precio_actual)}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openHistorial(ins)} className="p-2 text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded-lg transition-colors" title="Historial">
                        <History size={16} />
                      </button>
                      <button onClick={() => setModal({ type: 'edit', insumo: ins })} className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors" title="Editar">
                        <Pencil size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <InsumoModal
          modal={modal}
          historial={historial}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load() }}
        />
      )}
    </div>
  )
}

function InsumoModal({ modal, historial, onClose, onSaved }: {
  modal: Modal; historial: any[]; onClose: () => void; onSaved: () => void
}) {
  const isHistorial = modal.type === 'historial'
  const isEdit = modal.type === 'edit'
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    nombre: modal.insumo?.nombre ?? '',
    unidad: modal.insumo?.unidad ?? 'KG',
    cantidad_presentacion: modal.insumo?.cantidad_presentacion ?? 1,
    precio_actual: modal.insumo?.precio_actual ?? 0,
  })

  async function handleSave() {
    setSaving(true)
    if (isEdit && modal.insumo) {
      await supabase.from('insumos').update(form).eq('id', modal.insumo.id)
    } else {
      const { data } = await supabase.from('insumos').insert(form).select().single()
      if (data) await supabase.from('insumos_historial').insert({ insumo_id: data.id, precio: form.precio_actual, nota: 'Precio inicial' })
    }
    setSaving(false)
    onSaved()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="font-bold text-gray-900">
            {isHistorial ? `Historial: ${modal.insumo?.nombre}` : isEdit ? 'Editar insumo' : 'Nuevo insumo'}
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <div className="p-6">
          {isHistorial ? (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {historial.length === 0 && <p className="text-center text-gray-400 py-8">Sin historial registrado</p>}
              {historial.map(h => (
                <div key={h.id} className="flex items-center justify-between py-2 border-b border-gray-50">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{formatPeso(h.precio)}</p>
                    <p className="text-xs text-gray-400">{h.nota}</p>
                  </div>
                  <p className="text-xs text-gray-400">{new Date(h.registrado_en).toLocaleDateString('es-AR')}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
                <input value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Unidad</label>
                  <select value={form.unidad} onChange={e => setForm(f => ({ ...f, unidad: e.target.value as any }))}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200">
                    <option value="KG">KG (gramos)</option>
                    <option value="LT">LT (mililitros)</option>
                    <option value="UNI">UNI (unidades)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cant. presentación</label>
                  <input type="number" value={form.cantidad_presentacion} onChange={e => setForm(f => ({ ...f, cantidad_presentacion: +e.target.value }))}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Precio ($)</label>
                <input type="number" value={form.precio_actual} onChange={e => setForm(f => ({ ...f, precio_actual: +e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-200" />
              </div>
              <button onClick={handleSave} disabled={saving}
                className="w-full py-3 rounded-xl text-white font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}>
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                {isEdit ? 'Guardar cambios' : 'Crear insumo'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
