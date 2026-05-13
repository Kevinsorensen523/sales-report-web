import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const month = searchParams.get("month") // format: 2026-05

  const now = new Date()
  const targetMonth = month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [year, mon] = targetMonth.split("-").map(Number)

  const startDate = new Date(year, mon - 1, 1)
  const endDate = new Date(year, mon, 1)

  const [totalSales, totalGP, totalTransaksi, totalPaket, dailyData, topProduk, byMarketplace] =
    await Promise.all([
      prisma.transaction.aggregate({
        where: { date: { gte: startDate, lt: endDate } },
        _sum: { totalSalesNet: true },
      }),
      prisma.transaction.aggregate({
        where: { date: { gte: startDate, lt: endDate } },
        _sum: { grossProfit: true },
      }),
      prisma.transaction.count({
        where: { date: { gte: startDate, lt: endDate } },
      }),
      prisma.transaction.aggregate({
        where: { date: { gte: startDate, lt: endDate } },
        _sum: { isPackage: true },
      }),
      // Sales per hari
      prisma.$queryRaw<{ date: string; sales: number; gp: number; paket: number }[]>`
        SELECT
          strftime('%Y-%m-%d', date) as date,
          SUM(totalSalesNet) as sales,
          SUM(grossProfit) as gp,
          SUM(isPackage) as paket
        FROM "Transaction"
        WHERE date >= ${startDate.toISOString()} AND date < ${endDate.toISOString()}
        GROUP BY strftime('%Y-%m-%d', date)
        ORDER BY date ASC
      `,
      // Top 10 produk by sales
      prisma.$queryRaw<{ accurateName: string; qty: number; sales: number; gp: number }[]>`
        SELECT
          COALESCE(accurateName, itemName) as accurateName,
          SUM(qty) as qty,
          SUM(totalSalesNet) as sales,
          SUM(grossProfit) as gp
        FROM "Transaction"
        WHERE date >= ${startDate.toISOString()} AND date < ${endDate.toISOString()}
          AND accurateName IS NOT NULL
        GROUP BY COALESCE(accurateName, itemName)
        ORDER BY sales DESC
        LIMIT 10
      `,
      // By marketplace
      prisma.$queryRaw<{ marketplace: string; sales: number; gp: number; paket: number }[]>`
        SELECT
          marketplace,
          SUM(totalSalesNet) as sales,
          SUM(grossProfit) as gp,
          SUM(isPackage) as paket
        FROM "Transaction"
        WHERE date >= ${startDate.toISOString()} AND date < ${endDate.toISOString()}
        GROUP BY marketplace
        ORDER BY sales DESC
      `,
    ])

  const totalSalesVal = Number(totalSales._sum.totalSalesNet ?? 0)
  const totalGPVal = Number(totalGP._sum.grossProfit ?? 0)
  const gpPercent = totalSalesVal > 0 ? totalGPVal / totalSalesVal : 0

  return Response.json({
    period: targetMonth,
    summary: {
      totalSales: totalSalesVal,
      totalGP: totalGPVal,
      gpPercent,
      totalTransaksi,
      totalPaket: Number(totalPaket._sum.isPackage ?? 0),
    },
    dailyData: dailyData.map((d) => ({
      date: d.date,
      sales: Number(d.sales),
      gp: Number(d.gp),
      paket: Number(d.paket),
    })),
    topProduk: topProduk.map((p) => ({
      name: p.accurateName,
      qty: Number(p.qty),
      sales: Number(p.sales),
      gp: Number(p.gp),
      gpPercent: Number(p.sales) > 0 ? Number(p.gp) / Number(p.sales) : 0,
    })),
    byMarketplace: byMarketplace.map((m) => ({
      marketplace: m.marketplace,
      sales: Number(m.sales),
      gp: Number(m.gp),
      paket: Number(m.paket),
      gpPercent: Number(m.sales) > 0 ? Number(m.gp) / Number(m.sales) : 0,
    })),
  })
}
