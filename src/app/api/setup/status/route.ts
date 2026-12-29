import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const adminCount = await prisma.user.count({
    where: { role: "ADMIN", isActive: true },
  });
  return NextResponse.json({ hasAdmin: adminCount > 0 });
}
