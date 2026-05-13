import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const search = searchParams.get("search") ?? undefined
  const page = Number(searchParams.get("page") ?? 1)
  const limit = Number(searchParams.get("limit") ?? 50)

  const where = search
    ? {
        OR: [
          { accurateCode: { contains: search } },
          { productName: { contains: search } },
        ],
      }
    : {}

  const [data, total] = await Promise.all([
    prisma.inventory.findMany({
      where,
      orderBy: { accurateCode: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inventory.count({ where }),
  ])

  return Response.json({ data, total, page, limit, pages: Math.ceil(total / limit) })
}
