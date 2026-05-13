import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")

  const conditions: string[] = [`isPackage = 1`]
  const params: unknown[] = []

  if (dateFrom) { conditions.push(`date >= ?`); params.push(new Date(dateFrom).toISOString()) }
  if (dateTo) { conditions.push(`date <= ?`); params.push(new Date(dateTo).toISOString()) }

  const whereClause = `WHERE ${conditions.join(" AND ")}`

  const [byKurir, byDay] = await Promise.all([
    prisma.$queryRawUnsafe<{ kurir: string; paket: number }[]>(
      `SELECT
        COALESCE(shippingMethod, 'Tidak Diketahui') as kurir,
        COUNT(*) as paket
      FROM "Transaction"
      ${whereClause}
      GROUP BY COALESCE(shippingMethod, 'Tidak Diketahui')
      ORDER BY paket DESC`,
      ...params
    ),
    prisma.$queryRawUnsafe<{ date: string; paket: number }[]>(
      `SELECT
        strftime('%Y-%m-%d', date) as date,
        COUNT(*) as paket
      FROM "Transaction"
      ${whereClause}
      GROUP BY strftime('%Y-%m-%d', date)
      ORDER BY date ASC`,
      ...params
    ),
  ])

  return Response.json({
    byKurir: byKurir.map((d) => ({ kurir: d.kurir, paket: Number(d.paket) })),
    byDay: byDay.map((d) => ({ date: d.date, paket: Number(d.paket) })),
  })
}
