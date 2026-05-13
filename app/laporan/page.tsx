"use client"

import { useEffect, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { formatRupiah, formatPercent, formatNumber } from "@/lib/utils"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts"

interface MarginProduk {
  accurateCode: string
  accurateName: string
  qty: number
  sales: number
  hpp: number
  gp: number
  gpPercent: number
}

interface MarginToko {
  marketplace: string
  store: string
  sales: number
  gp: number
  gpPercent: number
  paket: number
}

interface EkspedisiData {
  byKurir: { kurir: string; paket: number }[]
  byDay: { date: string; paket: number }[]
}

const COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6"]

function FilterBar({ dateFrom, dateTo, onFrom, onTo }: {
  dateFrom: string; dateTo: string
  onFrom: (v: string) => void; onTo: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-3 items-center mb-4">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>Dari:</span>
        <Input type="date" value={dateFrom} onChange={(e) => onFrom(e.target.value)} className="w-36 h-8 text-sm" />
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>Sampai:</span>
        <Input type="date" value={dateTo} onChange={(e) => onTo(e.target.value)} className="w-36 h-8 text-sm" />
      </div>
    </div>
  )
}

function MarginProdukTab() {
  const [data, setData] = useState<MarginProduk[]>([])
  const [loading, setLoading] = useState(true)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (dateFrom) params.set("dateFrom", dateFrom)
    if (dateTo) params.set("dateTo", dateTo)
    fetch(`/api/reports/margin-produk?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
  }, [dateFrom, dateTo])

  const totalSales = data.reduce((s, d) => s + d.sales, 0)
  const totalGP = data.reduce((s, d) => s + d.gp, 0)

  return (
    <div>
      <FilterBar dateFrom={dateFrom} dateTo={dateTo} onFrom={setDateFrom} onTo={setDateTo} />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card><CardContent className="pt-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Total Sales</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(totalSales)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Total GP</p>
          <p className="text-lg font-bold mt-1 text-green-600">{formatRupiah(totalGP)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">GP %</p>
          <p className="text-lg font-bold mt-1">{totalSales > 0 ? formatPercent(totalGP / totalSales) : "-"}</p>
        </CardContent></Card>
      </div>

      {/* Chart top 10 */}
      {data.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 Produk by Sales</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
                <YAxis type="category" dataKey="accurateName" tick={{ fontSize: 10 }} width={150}
                  tickFormatter={(v: string) => v.length > 20 ? v.slice(0, 20) + "…" : v} />
                <Tooltip formatter={(v) => formatRupiah(Number(v))} />
                <Bar dataKey="sales" fill="#3B82F6" name="Sales" />
                <Bar dataKey="gp" fill="#10B981" name="GP" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Kode</TableHead>
                  <TableHead>Nama Produk</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">HPP</TableHead>
                  <TableHead className="text-right">GP</TableHead>
                  <TableHead className="text-right">%GP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-400">Memuat...</TableCell></TableRow>
                ) : data.map((d, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs text-blue-700">{d.accurateCode}</TableCell>
                    <TableCell className="text-sm max-w-48 truncate" title={d.accurateName}>{d.accurateName}</TableCell>
                    <TableCell className="text-right text-sm">{formatNumber(d.qty)}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{formatRupiah(d.sales)}</TableCell>
                    <TableCell className="text-right text-sm">{formatRupiah(d.hpp)}</TableCell>
                    <TableCell className={`text-right text-sm font-medium ${d.gp < 0 ? "text-red-600" : "text-green-600"}`}>{formatRupiah(d.gp)}</TableCell>
                    <TableCell className={`text-right text-sm ${d.gpPercent < 0 ? "text-red-600" : ""}`}>{formatPercent(d.gpPercent)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function MarginTokoTab() {
  const [data, setData] = useState<MarginToko[]>([])
  const [loading, setLoading] = useState(true)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (dateFrom) params.set("dateFrom", dateFrom)
    if (dateTo) params.set("dateTo", dateTo)
    fetch(`/api/reports/margin-toko?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
  }, [dateFrom, dateTo])

  return (
    <div>
      <FilterBar dateFrom={dateFrom} dateTo={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Marketplace</TableHead>
                  <TableHead>Toko</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">GP</TableHead>
                  <TableHead className="text-right">%GP</TableHead>
                  <TableHead className="text-right">Paket</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-400">Memuat...</TableCell></TableRow>
                ) : data.map((d, i) => (
                  <TableRow key={i}>
                    <TableCell><span className="text-xs font-semibold text-gray-700">{d.marketplace}</span></TableCell>
                    <TableCell className="text-sm text-gray-700">{d.store}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{formatRupiah(d.sales)}</TableCell>
                    <TableCell className={`text-right text-sm font-medium ${d.gp < 0 ? "text-red-600" : "text-green-600"}`}>{formatRupiah(d.gp)}</TableCell>
                    <TableCell className={`text-right text-sm ${d.gpPercent < 0 ? "text-red-600" : ""}`}>{formatPercent(d.gpPercent)}</TableCell>
                    <TableCell className="text-right text-sm">{formatNumber(d.paket)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function EkspedisiTab() {
  const [data, setData] = useState<EkspedisiData | null>(null)
  const [loading, setLoading] = useState(true)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (dateFrom) params.set("dateFrom", dateFrom)
    if (dateTo) params.set("dateTo", dateTo)
    fetch(`/api/reports/ekspedisi?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
  }, [dateFrom, dateTo])

  const totalPaket = data?.byKurir.reduce((s, d) => s + d.paket, 0) ?? 0

  return (
    <div>
      <FilterBar dateFrom={dateFrom} dateTo={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
      {loading ? (
        <div className="text-center py-12 text-gray-400">Memuat...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pie chart kurir */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Per Kurir — Total {formatNumber(totalPaket)} paket</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={data?.byKurir} dataKey="paket" nameKey="kurir" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false}>
                    {data?.byKurir.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [formatNumber(Number(v)), "Paket"]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 space-y-1">
                {data?.byKurir.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-gray-700">{d.kurir}</span>
                    </div>
                    <span className="font-medium">{formatNumber(d.paket)} paket</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Paket per hari */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Paket per Hari</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data?.byDay} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(8)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip labelFormatter={(l) => `Tgl ${l}`} formatter={(v) => [formatNumber(Number(v)), "Paket"]} />
                  <Bar dataKey="paket" fill="#3B82F6" name="Paket" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

export default function LaporanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Laporan</h1>
        <p className="text-gray-500 text-sm mt-1">Analisis margin produk, toko, dan ekspedisi</p>
      </div>

      <Tabs defaultValue="margin-produk">
        <TabsList className="mb-4">
          <TabsTrigger value="margin-produk">Margin per Produk</TabsTrigger>
          <TabsTrigger value="margin-toko">Margin per Toko</TabsTrigger>
          <TabsTrigger value="ekspedisi">Ekspedisi</TabsTrigger>
        </TabsList>

        <TabsContent value="margin-produk"><MarginProdukTab /></TabsContent>
        <TabsContent value="margin-toko"><MarginTokoTab /></TabsContent>
        <TabsContent value="ekspedisi"><EkspedisiTab /></TabsContent>
      </Tabs>
    </div>
  )
}
