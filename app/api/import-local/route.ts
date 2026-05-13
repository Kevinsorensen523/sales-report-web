import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"
import * as fs from "fs"
import * as path from "path"

function toNum(v: unknown): number {
  const n = Number(v)
  return isNaN(n) ? 0 : n
}
function toStr(v: unknown): string {
  return v == null ? "" : String(v).trim()
}
function parseExcelDate(v: unknown): Date | null {
  if (v instanceof Date) return v
  if (typeof v === "number" && v > 0) return new Date((v - 25569) * 86400 * 1000)
  if (typeof v === "string" && v) {
    const d = new Date(v)
    if (!isNaN(d.getTime())) return d
  }
  return null
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const filePath = body.filePath as string | undefined

  // Default ke file Excel di parent directory
  const excelPath = filePath
    ? path.resolve(filePath)
    : path.resolve(process.cwd(), "../Penjualan 523 - full 2026-05 (Mei 2026).xlsx")

  if (!fs.existsSync(excelPath)) {
    return Response.json({ error: `File tidak ditemukan: ${excelPath}` }, { status: 404 })
  }

  const buffer = fs.readFileSync(excelPath)
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true })
  const results: Record<string, { success: number; error: number }> = {}

  // 1. Import products dari sheet Code
  const wsCode = wb.Sheets["Code"]
  if (wsCode) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wsCode, { defval: null })
    let ok = 0, err = 0
    for (const row of rows) {
      const marketplaceName = toStr(row["Nama Produk Market Place"])
      const accurateCode = toStr(row["Kode Accurate"])
      const accurateName = toStr(row["Nama Accurate"] ?? row["Nama Produk"] ?? "")
      const modalPrice = toNum(row["Harga Modal"])
      const minPrice = toNum(row["Harga Jual Minimum"])
      if (!marketplaceName || !accurateCode) continue
      try {
        await prisma.product.upsert({
          where: { marketplaceName },
          update: { accurateCode, accurateName, modalPrice, minPrice },
          create: { marketplaceName, accurateCode, accurateName: accurateName || marketplaceName, modalPrice, minPrice },
        })
        ok++
      } catch { err++ }
    }
    results.products = { success: ok, error: err }
  }

  // 2. Import inventory dari sheet Inventory
  const wsInv = wb.Sheets["Inventory"]
  if (wsInv) {
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(wsInv, { header: 1, defval: null })
    let headerIdx = -1
    for (let i = 0; i < Math.min(rawRows.length, 6); i++) {
      const row = rawRows[i] as unknown[]
      if (row.some((c) => String(c ?? "").includes("Kode Barang"))) { headerIdx = i; break }
    }
    if (headerIdx >= 0) {
      const dataRows = rawRows.slice(headerIdx + 2)
      let ok = 0, err = 0
      for (const rawRow of dataRows) {
        const row = rawRow as unknown[]
        const accurateCode = toStr(row[2])
        const productName = toStr(row[3])
        if (!accurateCode || !productName) continue
        const stockAkhirQty = toNum(row[10])
        const stockAkhirValue = toNum(row[11])
        const hppPerUnit = stockAkhirQty > 0 ? stockAkhirValue / stockAkhirQty : 0
        try {
          await prisma.inventory.upsert({
            where: { accurateCode },
            update: { productName, openingQty: toNum(row[4]), openingValue: toNum(row[5]), stockInQty: toNum(row[6]), stockInValue: toNum(row[7]), soldQty: toNum(row[8]), hppPerUnit },
            create: { accurateCode, productName, openingQty: toNum(row[4]), openingValue: toNum(row[5]), stockInQty: toNum(row[6]), stockInValue: toNum(row[7]), soldQty: toNum(row[8]), hppPerUnit },
          })
          ok++
        } catch { err++ }
      }
      results.inventory = { success: ok, error: err }
    }
  }

  // 3. Import transaksi dari sheet Rekap
  const wsRekap = wb.Sheets["Rekap"]
  if (wsRekap) {
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(wsRekap, { header: 1, defval: null })
    let headerIdx = -1
    let headers: string[] = []
    for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
      const row = (rawRows[i] as unknown[]).map((c) => toStr(c))
      if (row.some((c) => c.toLowerCase() === "mp" || c === "Month")) {
        headerIdx = i; headers = row; break
      }
    }

    if (headerIdx >= 0) {
      const dataRows = rawRows.slice(headerIdx + 1)
      const products = await prisma.product.findMany()
      const prodMap = new Map(products.map((p) => [p.marketplaceName.toLowerCase(), p]))

      const H = (key: string) => headers.findIndex((h) => h.toLowerCase().includes(key.toLowerCase()))
      const idxDate = H("tgl brg")
      const idxMp = headers.findIndex((h) => h === "MP")
      const idxStore = H("store")
      const idxTxNo = H("no transaksi")
      const idxPayDate = H("tgl bayar")
      const idxStatus = H("status")
      const idxItemName = H("nama item")
      const idxVariant = H("nama item 2")
      const idxQty = H("qty")
      const idxPrice = H("harga")
      const idxVoucher = H("voucher")
      const idxSubsidi = H("subsidi")
      const idxEksp = H("ekspedisi")
      const idxOngkir = H("ongkos kirim")
      const idxGudang = H("gudang")

      let ok = 0, err = 0, skip = 0

      for (const rawRow of dataRows) {
        const row = rawRow as unknown[]
        const txNo = toStr(row[idxTxNo])
        const marketplace = toStr(row[idxMp])
        const itemName = toStr(row[idxItemName])
        if (!txNo || !marketplace || !itemName) { skip++; continue }

        const variantName = toStr(row[idxVariant])
        const qty = Math.max(1, toNum(row[idxQty]) || 1)
        const price = toNum(row[idxPrice])
        const voucher = toNum(row[idxVoucher])
        const subsidi = toNum(row[idxSubsidi])
        const totalPrice = qty * price
        const totalSubsidi = qty * subsidi
        const totalSales = totalPrice + totalSubsidi
        const totalSalesNet = totalSales - voucher

        // Produk code ada di variantName (Nama Item 2), fallback ke itemName
        const product = (variantName ? prodMap.get(variantName.toLowerCase()) : undefined)
          ?? prodMap.get(itemName.toLowerCase())
        const hpp = product?.modalPrice ?? 0
        const hppTotal = hpp * qty
        const grossProfit = totalSalesNet - hppTotal
        const gpPercent = totalSalesNet > 0 ? grossProfit / totalSalesNet : 0
        const isTiktok = marketplace.toLowerCase() === "tiktok"

        const record = {
          date: parseExcelDate(row[idxDate]),
          marketplace,
          store: toStr(row[idxStore]),
          transactionNo: txNo,
          paymentDate: toStr(row[idxPayDate]) || null,
          status: toStr(row[idxStatus]) || null,
          itemName,
          variantName: variantName || null,
          qty, price, totalPrice, voucher, subsidi, totalSubsidi,
          shippingMethod: toStr(row[idxEksp]) || null,
          shippingCost: toNum(row[idxOngkir]),
          warehouse: toStr(row[idxGudang]) || null,
          totalSales, totalSalesNet,
          accurateCode: product?.accurateCode ?? null,
          accurateName: product?.accurateName ?? null,
          hpp, hppTotal, grossProfit, gpPercent,
          minPrice: product?.minPrice ?? 0,
          packageFee: 1250,
          tiktokFeeAmount: isTiktok ? 0.05 * totalSalesNet : 0,
          tiktokShipping: isTiktok ? 5000 : 0,
          isPackage: 1,
          isValidGp: grossProfit >= 0 ? 1 : 0,
        }

        try {
          await prisma.transaction.upsert({
            where: { transactionNo: txNo },
            update: record,
            create: record,
          })
          ok++
        } catch { err++ }
      }

      results.transactions = { success: ok, error: err, skip } as typeof results["transactions"] & { skip: number }
    }
  }

  return Response.json({ ok: true, file: path.basename(excelPath), results })
}
