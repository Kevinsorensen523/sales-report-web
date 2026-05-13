import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")
  const marketplace = searchParams.get("marketplace") ?? undefined
  const store = searchParams.get("store") ?? undefined

  const conditions: string[] = []
  const params: unknown[] = []

  if (dateFrom) {
    conditions.push(`date >= ?`)
    params.push(new Date(dateFrom).toISOString())
  }
  if (dateTo) {
    conditions.push(`date <= ?`)
    params.push(new Date(dateTo).toISOString())
  }
  if (marketplace) {
    conditions.push(`marketplace = ?`)
    params.push(marketplace)
  }
  if (store) {
    conditions.push(`store = ?`)
    params.push(store)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  const data = await prisma.$queryRawUnsafe<{
    accurateCode: string
    accurateName: string
    qty: number
    sales: number
    hpp: number
    gp: number
    gpPercent: number
  }[]>(
    `SELECT
      COALESCE(accurateCode, 'UNKNOWN') as accurateCode,
      COALESCE(accurateName, itemName) as accurateName,
      SUM(qty) as qty,
      SUM(totalSalesNet) as sales,
      SUM(hppTotal) as hpp,
      SUM(grossProfit) as gp,
      CASE WHEN SUM(totalSalesNet) > 0 THEN SUM(grossProfit) / SUM(totalSalesNet) ELSE 0 END as gpPercent
    FROM "Transaction"
    ${whereClause}
    GROUP BY COALESCE(accurateCode, 'UNKNOWN'), COALESCE(accurateName, itemName)
    ORDER BY sales DESC`,
    ...params
  )

  return Response.json(
    data.map((d) => ({
      accurateCode: d.accurateCode,
      accurateName: d.accurateName,
      qty: Number(d.qty),
      sales: Number(d.sales),
      hpp: Number(d.hpp),
      gp: Number(d.gp),
      gpPercent: Number(d.gpPercent),
    }))
  )
}
