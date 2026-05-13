/**
 * Script untuk import data dari Excel existing ke database
 * Jalankan: npx tsx scripts/import-excel.mts
 */

import * as XLSX from "xlsx"
import { PrismaClient } from "../lib/generated/prisma/client"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"
import * as path from "path"
import * as fs from "fs"

const dbPath = path.resolve("prisma/dev.db")
const adapter = new PrismaBetterSqlite3({ url: dbPath })
const prisma = new PrismaClient({ adapter })

const EXCEL_PATH = path.resolve("../Penjualan 523 - full 2026-05 (Mei 2026).xlsx")

function toNum(v: unknown): number {
  const n = Number(v)
  return isNaN(n) ? 0 : n
}

function toStr(v: unknown): string {
  return v == null ? "" : String(v).trim()
}

function parseExcelDate(v: unknown): Date | null {
  if (v instanceof Date) return v
  if (typeof v === "number") return new Date((v - 25569) * 86400 * 1000)
  if (typeof v === "string" && v) {
    const d = new Date(v)
    if (!isNaN(d.getTime())) return d
  }
  return null
}

async function importProducts(wb: XLSX.WorkBook) {
  const ws = wb.Sheets["Code"]
  if (!ws) { console.log("Sheet Code tidak ditemukan"); return }

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null })
  let count = 0

  for (const row of rows) {
    const marketplaceName = toStr(row["Nama Produk Market Place"])
    const accurateCode = toStr(row["Kode Accurate"])
    const accurateName = toStr(row["Nama Accurate"] ?? row["Nama Produk"])

    if (!marketplaceName || !accurateCode) continue

    try {
      await prisma.product.upsert({
        where: { marketplaceName },
        update: { accurateCode, accurateName },
        create: { marketplaceName, accurateCode, accurateName: accurateName || marketplaceName },
      })
      count++
    } catch {}
  }

  console.log(`✓ Produk: ${count} diimport`)
}

async function importInventory(wb: XLSX.WorkBook) {
  const ws = wb.Sheets["Inventory"]
  if (!ws) { console.log("Sheet Inventory tidak ditemukan"); return }

  // Baca raw karena format header agak kompleks
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: null })

  // Cari header row yang ada "Kode Barang"
  let headerIdx = -1
  for (let i = 0; i < Math.min(rawRows.length, 6); i++) {
    const row = rawRows[i] as unknown[]
    if (row.some((c) => String(c ?? "").includes("Kode Barang"))) {
      headerIdx = i
      break
    }
  }

  if (headerIdx < 0) { console.log("Header Inventory tidak ditemukan"); return }

  const headers = (rawRows[headerIdx] as unknown[]).map((c) => toStr(c))
  const dataRows = rawRows.slice(headerIdx + 2) // skip 1 subheader row

  let count = 0
  for (const rawRow of dataRows) {
    const row = rawRow as unknown[]
    const rowObj: Record<string, unknown> = {}
    headers.forEach((h, i) => { rowObj[h] = row[i] })

    const accurateCode = toStr(rowObj["Kode Barang"])
    const productName = toStr(rowObj["Nama Barang"])

    if (!accurateCode || !productName) continue

    const openingQty = toNum(rowObj["Kuantitas"] ?? row[4])
    const openingValue = toNum(row[5])
    const stockInQty = toNum(row[6])
    const stockInValue = toNum(row[7])
    const soldQty = toNum(row[8])
    const stockAkhirValue = toNum(row[11])
    const stockAkhirQty = toNum(row[10])
    const hppPerUnit = stockAkhirQty > 0 ? stockAkhirValue / stockAkhirQty : 0

    try {
      await prisma.inventory.upsert({
        where: { accurateCode },
        update: { productName, openingQty, openingValue, stockInQty, stockInValue, soldQty, hppPerUnit },
        create: { accurateCode, productName, openingQty, openingValue, stockInQty, stockInValue, soldQty, hppPerUnit },
      })
      count++
    } catch {}
  }

  console.log(`✓ Inventory: ${count} diimport`)
}

async function importTransactions(wb: XLSX.WorkBook) {
  const ws = wb.Sheets["Rekap"]
  if (!ws) { console.log("Sheet Rekap tidak ditemukan"); return }

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: null,
    raw: false,
  })

  // Cari header row
  let headerIdx = -1
  let headers: string[] = []
  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const row = (rawRows[i] as unknown[]).map((c) => toStr(c))
    if (row.some((c) => c.toLowerCase() === "mp" || c === "Month")) {
      headerIdx = i
      headers = row
      break
    }
  }

  if (headerIdx < 0) { console.log("Header Rekap tidak ditemukan"); return }

  const dataRows = rawRows.slice(headerIdx + 1) as unknown[][]

  // Build product lookup map
  const products = await prisma.product.findMany()
  const prodByMpName = new Map(products.map((p) => [p.marketplaceName.toLowerCase(), p]))

  let success = 0
  let error = 0
  let skip = 0

  const BATCH = 200
  const batch: Parameters<typeof prisma.transaction.upsert>[0]["create"][] = []

  const flush = async () => {
    if (batch.length === 0) return
    for (const item of batch) {
      try {
        await prisma.transaction.upsert({
          where: { transactionNo: item.transactionNo },
          update: item,
          create: item,
        })
        success++
      } catch { error++ }
    }
    batch.length = 0
  }

  const H = (key: string) => {
    const idx = headers.findIndex((h) => h.toLowerCase().includes(key.toLowerCase()))
    return idx
  }

  const idxMap = {
    date: H("tgl brg"),
    mp: H("mp") >= 0 ? H("mp") : headers.findIndex((h) => h === "MP"),
    store: H("store"),
    txNo: H("no transaksi"),
    payDate: H("tgl bayar"),
    status: H("status"),
    itemName: H("nama item"),
    variantName: H("nama item 2"),
    qty: H("qty"),
    price: H("harga"),
    voucher: H("voucher"),
    subsidi: H("subsidi"),
    ekspedisi: H("ekspedisi"),
    ongkir: H("ongkos kirim"),
    gudang: H("gudang"),
  }

  for (const rawRow of dataRows) {
    const row = rawRow as unknown[]
    const get = (idx: number) => (idx >= 0 ? row[idx] : undefined)

    const txNo = toStr(get(idxMap.txNo))
    const marketplace = toStr(get(idxMap.mp))
    const itemName = toStr(get(idxMap.itemName))

    if (!txNo || !marketplace || !itemName) { skip++; continue }

    const date = parseExcelDate(get(idxMap.date))
    const store = toStr(get(idxMap.store))
    const qty = Math.max(1, toNum(get(idxMap.qty)) || 1)
    const price = toNum(get(idxMap.price))
    const voucher = toNum(get(idxMap.voucher))
    const subsidi = toNum(get(idxMap.subsidi))
    const shippingMethod = toStr(get(idxMap.ekspedisi))
    const variantName = toStr(get(idxMap.variantName))

    const totalPrice = qty * price
    const totalSubsidi = qty * subsidi
    const totalSales = totalPrice + totalSubsidi
    const totalSalesNet = totalSales - voucher

    // Lookup produk
    const product = prodByMpName.get(itemName.toLowerCase())
      ?? (variantName ? prodByMpName.get(variantName.toLowerCase()) : undefined)

    const hpp = product?.modalPrice ?? 0
    const hppTotal = hpp * qty
    const grossProfit = totalSalesNet - hppTotal
    const gpPercent = totalSalesNet > 0 ? grossProfit / totalSalesNet : 0
    const isTiktok = marketplace.toLowerCase() === "tiktok"

    const record = {
      date,
      marketplace,
      store,
      transactionNo: txNo,
      paymentDate: toStr(get(idxMap.payDate)) || null,
      status: toStr(get(idxMap.status)) || null,
      itemName,
      variantName: variantName || null,
      qty,
      price,
      totalPrice,
      voucher,
      subsidi,
      totalSubsidi,
      shippingMethod: shippingMethod || null,
      shippingCost: toNum(get(idxMap.ongkir)),
      warehouse: toStr(get(idxMap.gudang)) || null,
      totalSales,
      totalSalesNet,
      accurateCode: product?.accurateCode ?? null,
      accurateName: product?.accurateName ?? null,
      hpp,
      hppTotal,
      grossProfit,
      gpPercent,
      minPrice: product?.minPrice ?? 0,
      packageFee: 1250,
      tiktokFeeAmount: isTiktok ? 0.05 * totalSalesNet : 0,
      tiktokShipping: isTiktok ? 5000 : 0,
      isPackage: 1,
      isValidGp: grossProfit >= 0 ? 1 : 0,
    }

    batch.push(record)

    if (batch.length >= BATCH) {
      process.stdout.write(`\r  → ${success + error} diproses...`)
      await flush()
    }
  }

  await flush()

  console.log(`\n✓ Transaksi: ${success} berhasil, ${error} gagal, ${skip} dilewati`)
}

async function main() {
  if (!fs.existsSync(EXCEL_PATH)) {
    console.error(`File tidak ditemukan: ${EXCEL_PATH}`)
    process.exit(1)
  }

  console.log(`Membaca ${path.basename(EXCEL_PATH)}...`)
  const wb = XLSX.readFile(EXCEL_PATH, { cellDates: true, raw: false })
  console.log(`Sheet: ${wb.SheetNames.join(", ")}`)

  await importProducts(wb)
  await importInventory(wb)
  await importTransactions(wb)

  console.log("\n✅ Import selesai!")
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err)
  prisma.$disconnect()
  process.exit(1)
})
