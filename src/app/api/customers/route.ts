import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createCustomerSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  contactPerson: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email("Invalid email").optional().or(z.literal("")).nullable(),
  paymentTerms: z.string().optional().nullable(),
  billingAddressLine1: z.string().min(1, "Billing address is required"),
  billingAddressLine2: z.string().optional().nullable(),
  billingCity: z.string().optional().nullable(),
  deliveryAddressLine1: z.string().optional().nullable(),
  deliveryAddressLine2: z.string().optional().nullable(),
  deliveryCity: z.string().optional().nullable(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { companyName: { contains: q, mode: "insensitive" } },
            { customerCode: { contains: q, mode: "insensitive" } },
            { contactPerson: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: {
      addresses: true,
      invoices: {
        select: {
          id: true,
          grandTotal: true,
          paidAmount: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = customers.map((c) => {
    const outstanding = c.invoices
      .filter((inv) => inv.status !== "DRAFT" && inv.status !== "CANCELLED")
      .reduce((acc, inv) => acc + (Number(inv.grandTotal) - Number(inv.paidAmount)), 0);

    return {
      ...c,
      invoiceCount: c.invoices.length,
      outstandingBalance: outstanding.toFixed(2),
    };
  });

  return NextResponse.json({ customers: enriched });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer data" },
        { status: 400 }
      );
    }

    const count = await prisma.customer.count();
    const customerCode = `CUST-${String(count + 1).padStart(4, "0")}`;

    const addresses: Array<{
      type: "BILLING" | "DELIVERY";
      label: string;
      addressLine1: string;
      addressLine2?: string | null;
      city?: string | null;
      isDefault: boolean;
    }> = [
      {
        type: "BILLING",
        label: "Primary Billing",
        addressLine1: parsed.data.billingAddressLine1,
        addressLine2: parsed.data.billingAddressLine2 || null,
        city: parsed.data.billingCity || null,
        isDefault: true,
      },
    ];

    if (parsed.data.deliveryAddressLine1?.trim()) {
      addresses.push({
        type: "DELIVERY",
        label: "Primary Delivery",
        addressLine1: parsed.data.deliveryAddressLine1.trim(),
        addressLine2: parsed.data.deliveryAddressLine2 || null,
        city: parsed.data.deliveryCity || null,
        isDefault: true,
      });
    }

    const customer = await prisma.customer.create({
      data: {
        customerCode,
        companyName: parsed.data.companyName.trim(),
        contactPerson: parsed.data.contactPerson || null,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        paymentTerms: parsed.data.paymentTerms || "Due on receipt",
        addresses: {
          create: addresses,
        },
      },
      include: { addresses: true },
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create customer";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
