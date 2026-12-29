import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyAdminOtp } from "@/lib/otp";

const createAdminSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(9, "Valid mobile number is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit number"),
  purpose: z.enum(["ADMIN_SETUP", "ADMIN_CREATE"]).default("ADMIN_SETUP"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, phone, password, otp, purpose } = parsed.data;
    const adminCount = await prisma.user.count({
      where: { role: "ADMIN", isActive: true },
    });

    if (purpose === "ADMIN_SETUP" && adminCount > 0) {
      return NextResponse.json(
        { error: "Initial setup is already complete. Please sign in." },
        { status: 403 }
      );
    }

    if (purpose === "ADMIN_CREATE") {
      const session = await auth();
      const role = (session?.user as { role?: string } | undefined)?.role;
      if (!session || role !== "ADMIN") {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
    }

    const verified = await verifyAdminOtp(phone, otp, purpose);
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { phone: verified.phone }],
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email or mobile number already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        phone: verified.phone,
        phoneVerifiedAt: verified.verifiedAt,
        passwordHash,
        role: "ADMIN",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: purpose === "ADMIN_SETUP" ? "ADMIN_INITIAL_SETUP" : "ADMIN_CREATED",
        entityType: "User",
        entityId: user.id,
        metadata: { phone: verified.phone },
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create admin";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
