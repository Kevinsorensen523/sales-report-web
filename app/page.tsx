"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatRupiah, formatNumber, formatPercent } from "@/lib/utils"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts"
import { TrendingUp, ShoppingBag, Package, BarChart2 } from "lucide-react"

interface DashboardData {
  period: string
  summary: {
    totalSales: number
    totalGP: number
    gpPercent: number
    totalTransaksi: number
    totalPaket: number
  }
  dailyData: { date: string; sales: number; gp: number; paket: number }[]
  topProduk: { name: string; qty: number; sales: number; gp: number; gpPercent: number }[]
  byMarketplace: { marketplace: string; sales: number; gp: number; paket: number; gpPercent: number }[]
}

const MP_COLORS: Record<string, string> = {
  Shopee: "#EE4D2D",
  Lazada: "#0F146D",
  Tiktok: "#000000",
  Blibli: "#0095DA",
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-500">Memuat data...</div>

  if (!data || data.summary.totalTransaksi === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <BarChart2 className="w-12 h-12 text-gray-300" />
        <div className="text-center">
          <p className="text-gray-600 font-medium">Belum ada data transaksi</p>
          <p className="text-gray-400 text-sm mt-1">Upload file Excel dari halaman Upload Data</p>
        </div>
      </div>
    )
  }

  const { summary, dailyData, topProduk, byMarketplace } = data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Periode: {data.period}</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Total Sales</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatRupiah(summary.totalSales)}</p>
              </div>
              <div className="p-2 bg-blue-50 rounded-lg">
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Gross Profit</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatRupiah(summary.totalGP)}</p>
                <p className="text-xs text-green-600 font-medium mt-0.5">{formatPercent(summary.gpPercent)} GP</p>
              </div>
              <div className="p-2 bg-green-50 rounded-lg">
                <BarChart2 className="w-4 h-4 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Transaksi</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatNumber(summary.totalTransaksi)}</p>
              </div>
              <div className="p-2 bg-purple-50 rounded-lg">
                <ShoppingBag className="w-4 h-4 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Jumlah Paket</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatNumber(summary.totalPaket)}</p>
              </div>
              <div className="p-2 bg-orange-50 rounded-lg">
                <Package className="w-4 h-4 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grafik sales harian */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Sales & GP Harian</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={dailyData} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(8)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
                <Tooltip
                  formatter={(value, name) => [
                    formatRupiah(Number(value)),
                    name === "sales" ? "Sales" : "Gross Profit",
                  ]}
                  labelFormatter={(l) => `Tgl ${l}`}
                />
                <Legend formatter={(v) => (v === "sales" ? "Sales" : "Gross Profit")} />
                <Line type="monotone" dataKey="sales" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="gp" stroke="#10B981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* By Marketplace */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Per Marketplace</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {byMarketplace.map((mp) => (
                <div key={mp.marketplace} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: MP_COLORS[mp.marketplace] ?? "#6B7280" }}
                    />
                    <span className="text-sm font-medium text-gray-700">{mp.marketplace}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{formatRupiah(mp.sales)}</p>
                    <p className="text-xs text-gray-500">{formatPercent(mp.gpPercent)} GP</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Produk */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top 10 Produk</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={topProduk.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 10 }}
                width={160}
                tickFormatter={(v: string) => (v.length > 22 ? v.slice(0, 22) + "…" : v)}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatRupiah(Number(value)),
                  name === "sales" ? "Sales" : "GP",
                ]}
              />
              <Legend />
              <Bar dataKey="sales" fill="#3B82F6" name="Sales" />
              <Bar dataKey="gp" fill="#10B981" name="GP" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}
