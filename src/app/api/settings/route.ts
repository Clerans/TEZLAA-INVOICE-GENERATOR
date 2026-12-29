import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const settingsSchema = z.object({
  company: z.object({
    name: z.string().min(1),
    registrationNumber: z.string().optional().nullable(),
    taxNumber: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    website: z.string().optional().nullable(),
    addressLine1: z.string().optional().nullable(),
    addressLine2: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    country: z.string().optional().nullable(),
    logoUrl: z.string().optional().nullable(),
    signatureUrl: z.string().optional().nullable(),
  }),
  bankAccount: z.object({
    id: z.string().optional(),
    bankName: z.string().min(1),
    branchName: z.string().optional().nullable(),
    accountName: z.string().min(1),
    accountNumber: z.string().min(1),
    swiftCode: z.string().optional().nullable(),
  }),
});

export async function GET() {
  const company = await prisma.company.findFirst({
    include: { bankAccounts: true },
  });
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ company, users });
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }

    let company = await prisma.company.findFirst();
    if (!company) {
      company = await prisma.company.create({
        data: {
          ...parsed.data.company,
          country: parsed.data.company.country || "Sri Lanka",
        },
      });
    } else {
      company = await prisma.company.update({
        where: { id: company.id },
        data: {
          ...parsed.data.company,
          country: parsed.data.company.country || "Sri Lanka",
        },
      });
    }

    const existingBank = await prisma.bankAccount.findFirst({
      where: { companyId: company.id, isDefault: true },
    });

    if (existingBank) {
      await prisma.bankAccount.update({
        where: { id: existingBank.id },
        data: {
          bankName: parsed.data.bankAccount.bankName,
          branchName: parsed.data.bankAccount.branchName || null,
          accountName: parsed.data.bankAccount.accountName,
          accountNumber: parsed.data.bankAccount.accountNumber,
          swiftCode: parsed.data.bankAccount.swiftCode || null,
        },
      });
    } else {
      await prisma.bankAccount.create({
        data: {
          companyId: company.id,
          bankName: parsed.data.bankAccount.bankName,
          branchName: parsed.data.bankAccount.branchName || null,
          accountName: parsed.data.bankAccount.accountName,
          accountNumber: parsed.data.bankAccount.accountNumber,
          swiftCode: parsed.data.bankAccount.swiftCode || null,
          isDefault: true,
        },
      });
    }

    const updated = await prisma.company.findUnique({
      where: { id: company.id },
      include: { bankAccounts: true },
    });
    return NextResponse.json({ company: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
