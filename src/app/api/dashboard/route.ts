import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [invoices, customerCount] = await Promise.all([
    prisma.invoice.findMany({
      select: {
        id: true,
        invoiceNumber: true,
        draftCode: true,
        customerNameSnapshot: true,
        status: true,
        issueDate: true,
        grandTotal: true,
        paidAmount: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.customer.count({ where: { isActive: true } }),
  ]);

  let totalInvoiced = 0;
  let totalReceived = 0;
  let outstanding = 0;
  let overdueCount = 0;

  const monthlyMap = new Map<string, number>();

  for (const inv of invoices) {
    if (inv.status === "DRAFT" || inv.status === "CANCELLED") continue;
    const grand = Number(inv.grandTotal);
    const paid = Number(inv.paidAmount);
    totalInvoiced += grand;
    totalReceived += paid;
    outstanding += Math.max(0, grand - paid);
    if (inv.status === "OVERDUE") overdueCount++;

    const monthKey = new Date(inv.issueDate).toISOString().slice(0, 7);
    monthlyMap.set(monthKey, (monthlyMap.get(monthKey) ?? 0) + grand);
  }

  const monthlySales = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, total]) => ({
      month,
      total: Number(total.toFixed(2)),
    }));

  return NextResponse.json({
    kpis: {
      totalInvoiced: totalInvoiced.toFixed(2),
      totalReceived: totalReceived.toFixed(2),
      outstanding: outstanding.toFixed(2),
      overdueCount,
      customerCount,
    },
    monthlySales,
    recentInvoices: invoices.slice(0, 8).map((inv) => ({
      ...inv,
      grandTotal: Number(inv.grandTotal).toFixed(2),
      paidAmount: Number(inv.paidAmount).toFixed(2),
    })),
  });
}
