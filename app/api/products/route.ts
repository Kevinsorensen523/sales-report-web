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
          { marketplaceName: { contains: search } },
          { accurateCode: { contains: search } },
          { accurateName: { contains: search } },
        ],
      }
    : {}

  const [data, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { accurateCode: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ])

  return Response.json({ data, total, page, limit, pages: Math.ceil(total / limit) })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { marketplaceName, accurateCode, accurateName, modalPrice, minPrice } = body

  if (!marketplaceName || !accurateCode) {
    return Response.json({ error: "marketplaceName dan accurateCode wajib diisi" }, { status: 400 })
  }

  try {
    const product = await prisma.product.upsert({
      where: { marketplaceName },
      update: { accurateCode, accurateName, modalPrice, minPrice, updatedAt: new Date() },
      create: { marketplaceName, accurateCode, accurateName, modalPrice: modalPrice ?? 0, minPrice: minPrice ?? 0 },
    })
    return Response.json(product)
  } catch {
    return Response.json({ error: "Gagal menyimpan produk" }, { status: 500 })
  }
}
