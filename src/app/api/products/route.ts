import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createProductSchema = z.object({
  sku: z.string().min(1, "Product code is required"),
  name: z.string().min(1, "Product name is required"),
  description: z.string().optional().nullable(),
  unitPrice: z.coerce.number().min(0, "Unit price must be >= 0"),
  unit: z.string().default("pcs"),
  categoryName: z.string().optional().nullable(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const products = await prisma.product.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { category: true },
    orderBy: { sku: "asc" },
  });

  return NextResponse.json({
    products: products.map((p) => ({
      ...p,
      unitPrice: Number(p.unitPrice).toFixed(2),
    })),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data" },
        { status: 400 }
      );
    }

    let categoryId: string | null = null;
    if (parsed.data.categoryName?.trim()) {
      const cat = await prisma.productCategory.upsert({
        where: { name: parsed.data.categoryName.trim() },
        update: {},
        create: { name: parsed.data.categoryName.trim() },
      });
      categoryId = cat.id;
    }

    const product = await prisma.product.create({
      data: {
        sku: parsed.data.sku.trim().toUpperCase(),
        name: parsed.data.name.trim(),
        description: parsed.data.description || null,
        unitPrice: parsed.data.unitPrice.toFixed(2),
        unit: parsed.data.unit || "pcs",
        categoryId,
      },
      include: { category: true },
    });

    return NextResponse.json(
      { product: { ...product, unitPrice: Number(product.unitPrice).toFixed(2) } },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create product";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
