import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const page = Number(searchParams.get("page") ?? 1)
  const limit = Number(searchParams.get("limit") ?? 50)
  const marketplace = searchParams.get("marketplace") ?? undefined
  const store = searchParams.get("store") ?? undefined
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")
  const search = searchParams.get("search") ?? undefined

  const where = {
    ...(marketplace && { marketplace }),
    ...(store && { store }),
    ...(dateFrom || dateTo
      ? {
          date: {
            ...(dateFrom && { gte: new Date(dateFrom) }),
            ...(dateTo && { lte: new Date(dateTo) }),
          },
        }
      : {}),
    ...(search && {
      OR: [
        { itemName: { contains: search } },
        { transactionNo: { contains: search } },
        { accurateName: { contains: search } },
      ],
    }),
  }

  const [data, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        date: true,
        marketplace: true,
        store: true,
        transactionNo: true,
        status: true,
        itemName: true,
        variantName: true,
        qty: true,
        price: true,
        totalSalesNet: true,
        voucher: true,
        subsidi: true,
        shippingMethod: true,
        accurateName: true,
        hpp: true,
        hppTotal: true,
        grossProfit: true,
        gpPercent: true,
        isValidGp: true,
      },
    }),
    prisma.transaction.count({ where }),
  ])

  return Response.json({ data, total, page, limit, pages: Math.ceil(total / limit) })
}
