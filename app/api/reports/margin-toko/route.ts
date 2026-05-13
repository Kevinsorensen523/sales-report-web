import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")
  const marketplace = searchParams.get("marketplace") ?? undefined

  const conditions: string[] = []
  const params: unknown[] = []

  if (dateFrom) { conditions.push(`date >= ?`); params.push(new Date(dateFrom).toISOString()) }
  if (dateTo) { conditions.push(`date <= ?`); params.push(new Date(dateTo).toISOString()) }
  if (marketplace) { conditions.push(`marketplace = ?`); params.push(marketplace) }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  const data = await prisma.$queryRawUnsafe<{
    marketplace: string; store: string; sales: number; gp: number; gpPercent: number; paket: number
  }[]>(
    `SELECT
      marketplace,
      store,
      SUM(totalSalesNet) as sales,
      SUM(grossProfit) as gp,
      CASE WHEN SUM(totalSalesNet) > 0 THEN SUM(grossProfit) / SUM(totalSalesNet) ELSE 0 END as gpPercent,
      SUM(isPackage) as paket
    FROM "Transaction"
    ${whereClause}
    GROUP BY marketplace, store
    ORDER BY sales DESC`,
    ...params
  )

  return Response.json(data.map((d) => ({
    marketplace: d.marketplace,
    store: d.store,
    sales: Number(d.sales),
    gp: Number(d.gp),
    gpPercent: Number(d.gpPercent),
    paket: Number(d.paket),
  })))
}
