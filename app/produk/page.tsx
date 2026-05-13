"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { formatRupiah } from "@/lib/utils"
import { Search, ChevronLeft, ChevronRight } from "lucide-react"

interface Product {
  id: number
  marketplaceName: string
  accurateCode: string
  accurateName: string
  modalPrice: number
  minPrice: number
}

export default function ProdukPage() {
  const [data, setData] = useState<Product[]>([])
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
    fetch(`/api/products?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d.data); setTotal(d.total); setPages(d.pages); setLoading(false) })
  }, [page, debouncedSearch])

  useEffect(() => { fetchData() }, [fetchData])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Master Produk</h1>
        <p className="text-gray-500 text-sm mt-1">{total.toLocaleString("id-ID")} produk terdaftar</p>
      </div>

      <div className="relative w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Cari kode, nama produk..."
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
                  <TableHead>Nama Marketplace</TableHead>
                  <TableHead>Kode Accurate</TableHead>
                  <TableHead>Nama Accurate</TableHead>
                  <TableHead className="text-right">Harga Modal</TableHead>
                  <TableHead className="text-right">Harga Min</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-gray-400">Memuat...</TableCell></TableRow>
                ) : data.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-gray-400">Tidak ada data produk. Upload Excel terlebih dahulu untuk mengisi master produk.</TableCell></TableRow>
                ) : (
                  data.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-sm font-medium text-gray-800 max-w-64 truncate" title={p.marketplaceName}>{p.marketplaceName}</TableCell>
                      <TableCell className="font-mono text-xs text-blue-700">{p.accurateCode}</TableCell>
                      <TableCell className="text-sm text-gray-600 max-w-48 truncate" title={p.accurateName}>{p.accurateName}</TableCell>
                      <TableCell className="text-right text-sm">{p.modalPrice > 0 ? formatRupiah(p.modalPrice) : <span className="text-gray-300">-</span>}</TableCell>
                      <TableCell className="text-right text-sm">{p.minPrice > 0 ? formatRupiah(p.minPrice) : <span className="text-gray-300">-</span>}</TableCell>
                    </TableRow>
                  ))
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
