'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatPeso } from '@/lib/calculos'
import { BookOpen, ShoppingBag, ClipboardList, TrendingUp, ArrowRight, AlertCircle } from 'lucide-react'
import Link from 'next/link'

interface Stats {
  totalRecetas: number
  totalInsumos: number
  totalComprasMes: number
  insumosDesactualizados: { nombre: string; dias: number }[]
  recetasRecientes: { id: string; nombre: string; categoria: string }[]
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    totalRecetas: 0, totalInsumos: 0, totalComprasMes: 0,
    insumosDesactualizados: [], recetasRecientes: []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const now = new Date()
      const primerDiaMes = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]

      const [recetas, insumos, compras] = await Promise.all([
        supabase.from('recetas').select('id, nombre, categoria').order('creado_en', { ascending: false }).limit(5),
        supabase.from('insumos').select('id, nombre, actualizado_en'),
        supabase.from('compras').select('total').gte('fecha', primerDiaMes),
      ])

      const insumosViejos = (insumos.data ?? []).filter(i => {
        const dias = Math.floor((Date.now() - new Date(i.actualizado_en).getTime()) / 86400000)
        return dias > 30
      }).map(i => ({
        nombre: i.nombre,
        dias: Math.floor((Date.now() - new Date(i.actualizado_en).getTime()) / 86400000)
      })).slice(0, 4)

      const totalComprasMes = (compras.data ?? []).reduce((acc, c) => acc + (c.total ?? 0), 0)

      setStats({
        totalRecetas: recetas.data?.length ?? 0,
        totalInsumos: insumos.data?.length ?? 0,
        totalComprasMes,
        insumosDesactualizados: insumosViejos,
        recetasRecientes: recetas.data ?? [],
      })
      setLoading(false)
    }
    load()
  }, [])

  const cards = [
    { label: 'Recetas cargadas', value: stats.totalRecetas, icon: BookOpen, color: '#f97316', href: '/recetas' },
    { label: 'Insumos en maestro', value: stats.totalInsumos, icon: ShoppingBag, color: '#ec4899', href: '/insumos' },
    { label: 'Gasto del mes', value: formatPeso(stats.totalComprasMes), icon: ClipboardList, color: '#8b5cf6', href: '/compras' },
  ]

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-10 h-10 border-4 border-pink-300 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">¡Bienvenida! 👋</h1>
        <p className="text-gray-500 mt-1">Acá tenés un resumen de tu emprendimiento</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map(({ label, value, icon: Icon, color, href }) => (
          <Link key={href} href={href} className="group bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">{label}</p>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
              </div>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: color + '20' }}>
                <Icon size={22} style={{ color }} />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-4 text-xs font-medium" style={{ color }}>
              Ver detalle <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recetas recientes */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Últimas recetas</h2>
            <Link href="/recetas" className="text-xs text-pink-500 hover:underline font-medium">Ver todas</Link>
          </div>
          {stats.recetasRecientes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">Todavía no cargaste recetas</p>
          ) : (
            <div className="space-y-3">
              {stats.recetasRecientes.map(r => (
                <Link key={r.id} href={`/recetas/${r.id}`} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 hover:bg-gray-50 rounded-lg px-2 -mx-2 transition-colors">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{r.nombre}</p>
                    <p className="text-xs text-gray-400">{r.categoria}</p>
                  </div>
                  <ArrowRight size={14} className="text-gray-300" />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Alertas de precios */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Precios a revisar</h2>
            <Link href="/insumos" className="text-xs text-pink-500 hover:underline font-medium">Ver todos</Link>
          </div>
          {stats.insumosDesactualizados.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <TrendingUp size={32} className="text-green-400 mb-2" />
              <p className="text-sm text-gray-500">Todos los precios están al día</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.insumosDesactualizados.map(i => (
                <div key={i.nombre} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{i.nombre}</p>
                    <p className="text-xs text-gray-400">Sin actualizar hace {i.dias} días</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
