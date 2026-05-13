import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// Mapping kolom sheet Rekap ke field Transaction
function parseRekapRow(row: Record<string, unknown>, headers: string[]) {
  const get = (key: string) => {
    const idx = headers.findIndex((h) => h?.toLowerCase().includes(key.toLowerCase()))
    return idx >= 0 ? row[headers[idx]] : undefined
  }

  const date = get("tgl brg")
  const marketplace = String(get("mp") ?? "").trim()
  const store = String(get("store") ?? "").trim()
  const transactionNo = String(get("no transaksi") ?? get("transaksi") ?? "").trim()
  const paymentDate = String(get("tgl bayar") ?? "").trim()
  const status = String(get("status") ?? "").trim()
  const itemName = String(get("nama item") ?? "").trim()
  const variantName = String(get("nama item 2") ?? get("gudang") ?? "").trim()
  const qty = Number(get("qty") ?? 1)
  const price = Number(get("harga") ?? 0)
  const voucher = Number(get("voucher") ?? 0)
  const subsidi = Number(get("subsidi") ?? 0)
  const shippingMethod = String(get("ekspedisi") ?? "").trim()
  const shippingCost = Number(get("ongkos kirim") ?? 0)
  const warehouse = String(get("gudang") ?? "").trim()

  if (!transactionNo || !marketplace || !itemName) return null

  const totalPrice = qty * price
  const totalSubsidi = qty * subsidi
  const totalSales = totalPrice + totalSubsidi
  const totalSalesNet = totalSales - voucher

  let parsedDate: Date | null = null
  if (date instanceof Date) {
    parsedDate = date
  } else if (typeof date === "number") {
    // Excel serial number
    parsedDate = new Date((date - 25569) * 86400 * 1000)
  } else if (typeof date === "string" && date) {
    parsedDate = new Date(date)
  }

  return {
    date: parsedDate,
    marketplace,
    store,
    transactionNo,
    paymentDate,
    status,
    itemName,
    variantName: variantName || null,
    qty,
    price,
    totalPrice,
    voucher,
    subsidi,
    totalSubsidi,
    shippingMethod: shippingMethod || null,
    shippingCost,
    warehouse: warehouse || null,
    totalSales,
    totalSalesNet,
  }
}

// Enrich transaksi dengan data produk (HPP, kode accurate, dll)
async function enrichTransaction(tx: ReturnType<typeof parseRekapRow>) {
  if (!tx) return null

  // Kode produk ada di variantName (Nama Item 2), fallback ke itemName
  let product = tx.variantName
    ? await prisma.product.findUnique({ where: { marketplaceName: tx.variantName } })
    : null

  if (!product) {
    product = await prisma.product.findUnique({ where: { marketplaceName: tx.itemName } })
  }

  const hpp = product?.modalPrice ?? 0
  const hppTotal = hpp * tx.qty
  const grossProfit = tx.totalSalesNet - hppTotal
  const gpPercent = tx.totalSalesNet > 0 ? grossProfit / tx.totalSalesNet : 0
  const minPrice = product?.minPrice ?? 0

  // Tiktok fee
  const isTiktok = tx.marketplace.toLowerCase() === "tiktok"
  const tiktokFeeAmount = isTiktok ? 0.05 * tx.totalSalesNet : 0
  const tiktokShipping = isTiktok ? 5000 : 0

  return {
    ...tx,
    accurateCode: product?.accurateCode ?? null,
    accurateName: product?.accurateName ?? null,
    hpp,
    hppTotal,
    grossProfit,
    gpPercent,
    minPrice,
    packageFee: 1250,
    tiktokFeeAmount,
    tiktokShipping,
    isPackage: 1,
    isValidGp: grossProfit >= 0 ? 1 : 0,
  }
}

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get("file") as File | null
  const sheetName = (formData.get("sheet") as string) || "Rekap"

  if (!file) {
    return Response.json({ error: "File tidak ditemukan" }, { status: 400 })
  }

  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: "array", cellDates: true })

  const sheet = workbook.Sheets[sheetName]
  if (!sheet) {
    return Response.json(
      { error: `Sheet "${sheetName}" tidak ditemukan. Sheet tersedia: ${workbook.SheetNames.join(", ")}` },
      { status: 400 }
    )
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    raw: false,
  })

  // Cari baris header (baris yang ada "MP" atau "Marketplace")
  let headerRowIdx = -1
  let headers: string[] = []
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i] as unknown[]
    const strRow = row.map((c) => String(c ?? "").trim())
    if (strRow.some((c) => c.toLowerCase() === "mp" || c.toLowerCase() === "marketplace")) {
      headerRowIdx = i
      headers = strRow
      break
    }
  }

  if (headerRowIdx < 0) {
    return Response.json({ error: "Header kolom tidak ditemukan. Pastikan ada kolom MP/Marketplace." }, { status: 400 })
  }

  const dataRows = rows.slice(headerRowIdx + 1)
  let success = 0
  let error = 0
  const errors: string[] = []

  for (const rawRow of dataRows) {
    // Convert array row ke object dengan header sebagai key
    const rowObj: Record<string, unknown> = {}
    const arr = rawRow as unknown[]
    headers.forEach((h, i) => { rowObj[h] = arr[i] })

    const parsed = parseRekapRow(rowObj, headers)
    if (!parsed) {
      error++
      continue
    }

    const enriched = await enrichTransaction(parsed)
    if (!enriched) {
      error++
      continue
    }

    try {
      await prisma.transaction.upsert({
        where: { transactionNo: enriched.transactionNo },
        update: enriched,
        create: enriched,
      })

      // Upsert store
      if (enriched.store && enriched.marketplace) {
        await prisma.store.upsert({
          where: { name_marketplace: { name: enriched.store, marketplace: enriched.marketplace } },
          update: {},
          create: { name: enriched.store, marketplace: enriched.marketplace },
        })
      }

      success++
    } catch (err) {
      error++
      errors.push(`${enriched.transactionNo}: ${String(err)}`)
    }
  }

  await prisma.uploadLog.create({
    data: {
      filename: file.name,
      marketplace: "Rekap",
      rowsTotal: dataRows.length,
      rowsSuccess: success,
      rowsError: error,
      errorLog: errors.slice(0, 20).join("\n") || null,
    },
  })

  return Response.json({ success, error, total: dataRows.length, errors: errors.slice(0, 5) })
}

export async function GET() {
  const logs = await prisma.uploadLog.findMany({
    orderBy: { uploadedAt: "desc" },
    take: 20,
  })
  return Response.json(logs)
}
