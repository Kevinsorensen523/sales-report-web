"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { formatRupiah, formatNumber } from "@/lib/utils"
import { Search, ChevronLeft, ChevronRight } from "lucide-react"

interface Inventory {
  id: number
  accurateCode: string
  productName: string
  openingQty: number
  stockInQty: number
  soldQty: number
  hppPerUnit: number
  minSellPrice: number
}

export default function InventoryPage() {
  const [data, setData] = useState<Inventory[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(t)
  }, [search])

  const fetchData = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(page),
      limit: "50",
      ...(debouncedSearch && { search: debouncedSearch }),
    })
    fetch(`/api/inventory?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d.data); setTotal(d.total); setPages(d.pages); setLoading(false) })
  }, [page, debouncedSearch])

  useEffect(() => { fetchData() }, [fetchData])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
        <p className="text-gray-500 text-sm mt-1">{total.toLocaleString("id-ID")} item</p>
      </div>

      <div className="relative w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Cari kode atau nama item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Kode</TableHead>
                  <TableHead>Nama Barang</TableHead>
                  <TableHead className="text-right">Saldo Awal</TableHead>
                  <TableHead className="text-right">Masuk</TableHead>
                  <TableHead className="text-right">Keluar</TableHead>
                  <TableHead className="text-right">Saldo Akhir</TableHead>
                  <TableHead className="text-right">HPP/Unit</TableHead>
                  <TableHead className="text-right">Min Jual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-12 text-gray-400">Memuat...</TableCell></TableRow>
                ) : data.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-12 text-gray-400">Tidak ada data inventory. Upload Excel terlebih dahulu.</TableCell></TableRow>
                ) : (
                  data.map((inv) => {
                    const stockAkhir = inv.openingQty + inv.stockInQty - inv.soldQty
                    return (
                      <TableRow key={inv.id} className={stockAkhir <= 0 ? "bg-red-50" : ""}>
                        <TableCell className="font-mono text-xs text-blue-700">{inv.accurateCode}</TableCell>
                        <TableCell className="text-sm text-gray-800 max-w-64 truncate" title={inv.productName}>{inv.productName}</TableCell>
                        <TableCell className="text-right text-sm">{formatNumber(inv.openingQty)}</TableCell>
                        <TableCell className="text-right text-sm text-green-600">{formatNumber(inv.stockInQty)}</TableCell>
                        <TableCell className="text-right text-sm text-red-500">{formatNumber(inv.soldQty)}</TableCell>
                        <TableCell className={`text-right text-sm font-semibold ${stockAkhir <= 0 ? "text-red-600" : "text-gray-900"}`}>
                          {formatNumber(stockAkhir)}
                        </TableCell>
                        <TableCell className="text-right text-sm">{inv.hppPerUnit > 0 ? formatRupiah(inv.hppPerUnit) : "-"}</TableCell>
                        <TableCell className="text-right text-sm">{inv.minSellPrice > 0 ? formatRupiah(inv.minSellPrice) : "-"}</TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-sm text-gray-500">Halaman {page} dari {pages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}><ChevronLeft className="w-4 h-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= pages}><ChevronRight className="w-4 h-4" /></Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
