"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { formatRupiah, formatPercent } from "@/lib/utils"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"

interface Transaction {
  id: number
  date: string | null
  marketplace: string
  store: string
  transactionNo: string
  status: string | null
  itemName: string
  variantName: string | null
  qty: number
  price: number
  totalSalesNet: number
  voucher: number
  subsidi: number
  shippingMethod: string | null
  accurateName: string | null
  hpp: number
  hppTotal: number
  grossProfit: number
  gpPercent: number
  isValidGp: number
}

const MP_OPTIONS = ["Semua", "Shopee", "Lazada", "Tiktok", "Blibli"]

const STATUS_COLOR: Record<string, string> = {
  Completed: "bg-green-100 text-green-700",
  Shipping: "bg-blue-100 text-blue-700",
  Processed: "bg-yellow-100 text-yellow-700",
  Cancelled: "bg-red-100 text-red-700",
  "Return/Refund": "bg-gray-100 text-gray-700",
}

export default function TransaksiPage() {
  const [data, setData] = useState<Transaction[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [marketplace, setMarketplace] = useState("Semua")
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
      ...(marketplace !== "Semua" && { marketplace }),
      ...(debouncedSearch && { search: debouncedSearch }),
    })
    fetch(`/api/transactions?${params}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d.data)
        setTotal(d.total)
        setPages(d.pages)
        setLoading(false)
      })
  }, [page, marketplace, debouncedSearch])

  useEffect(() => { fetchData() }, [fetchData])

  useEffect(() => { setPage(1) }, [marketplace, debouncedSearch])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transaksi</h1>
          <p className="text-gray-500 text-sm mt-1">{total.toLocaleString("id-ID")} total transaksi</p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Cari nama item, no transaksi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 w-64"
          />
        </div>
        <div className="flex gap-1">
          {MP_OPTIONS.map((mp) => (
            <button
              key={mp}
              onClick={() => setMarketplace(mp)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                marketplace === mp
                  ? "bg-blue-600 text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {mp}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="whitespace-nowrap">Tanggal</TableHead>
                  <TableHead>MP</TableHead>
                  <TableHead>Toko</TableHead>
                  <TableHead className="whitespace-nowrap">No Transaksi</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="max-w-48">Nama Item</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Harga</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Sales Net</TableHead>
                  <TableHead className="text-right">HPP</TableHead>
                  <TableHead className="text-right">GP</TableHead>
                  <TableHead className="text-right">%GP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-12 text-gray-400">
                      Memuat...
                    </TableCell>
                  </TableRow>
                ) : data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-12 text-gray-400">
                      Tidak ada data
                    </TableCell>
                  </TableRow>
                ) : (
                  data.map((tx) => (
                    <TableRow key={tx.id} className={tx.isValidGp === 0 ? "bg-red-50" : ""}>
                      <TableCell className="whitespace-nowrap text-sm text-gray-600">
                        {tx.date ? new Date(tx.date).toLocaleDateString("id-ID") : "-"}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold text-gray-700">{tx.marketplace}</span>
                      </TableCell>
                      <TableCell className="text-sm text-gray-600 max-w-28 truncate">{tx.store}</TableCell>
                      <TableCell className="font-mono text-xs text-gray-500 whitespace-nowrap">{tx.transactionNo}</TableCell>
                      <TableCell>
                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLOR[tx.status ?? ""] ?? "bg-gray-100 text-gray-600"}`}>
                          {tx.status ?? "-"}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm max-w-48">
                        <p className="truncate" title={tx.itemName}>{tx.itemName}</p>
                        {tx.accurateName && tx.accurateName !== tx.itemName && (
                          <p className="text-xs text-gray-400 truncate">{tx.accurateName}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm">{tx.qty}</TableCell>
                      <TableCell className="text-right text-sm whitespace-nowrap">{formatRupiah(tx.price)}</TableCell>
                      <TableCell className="text-right text-sm font-medium whitespace-nowrap">{formatRupiah(tx.totalSalesNet)}</TableCell>
                      <TableCell className="text-right text-sm whitespace-nowrap">{formatRupiah(tx.hppTotal)}</TableCell>
                      <TableCell className={`text-right text-sm font-medium whitespace-nowrap ${tx.grossProfit < 0 ? "text-red-600" : "text-green-600"}`}>
                        {formatRupiah(tx.grossProfit)}
                      </TableCell>
                      <TableCell className={`text-right text-sm ${tx.gpPercent < 0 ? "text-red-600" : "text-gray-700"}`}>
                        {formatPercent(tx.gpPercent)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-sm text-gray-500">Halaman {page} dari {pages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= pages}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
