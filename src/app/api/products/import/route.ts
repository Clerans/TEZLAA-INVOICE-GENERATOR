import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const importRowSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  unitPrice: z.coerce.number().min(0),
  category: z.string().optional(),
  unit: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rows = z.array(importRowSchema).parse(body.rows ?? []);

    let imported = 0;
    for (const row of rows) {
      let categoryId: string | null = null;
      if (row.category?.trim()) {
        const cat = await prisma.productCategory.upsert({
          where: { name: row.category.trim() },
          update: {},
          create: { name: row.category.trim() },
        });
        categoryId = cat.id;
      }

      await prisma.product.upsert({
        where: { sku: row.sku.trim().toUpperCase() },
        update: {
          name: row.name.trim(),
          unitPrice: row.unitPrice.toFixed(2),
          unit: row.unit?.trim() || "pcs",
          categoryId,
        },
        create: {
          sku: row.sku.trim().toUpperCase(),
          name: row.name.trim(),
          unitPrice: row.unitPrice.toFixed(2),
          unit: row.unit?.trim() || "pcs",
          categoryId,
        },
      });
      imported++;
    }

    return NextResponse.json({ imported });
  } catch (err) {
    const message = err instanceof Error ? err.message : "CSV/Excel import failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
