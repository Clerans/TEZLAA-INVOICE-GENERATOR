import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { issueAdminOtp } from "@/lib/otp";

const sendOtpSchema = z.object({
  phone: z.string().min(9, "Valid mobile number is required"),
  purpose: z.enum(["ADMIN_SETUP", "ADMIN_CREATE"]).default("ADMIN_SETUP"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { phone, purpose } = parsed.data;
    const adminCount = await prisma.user.count({
      where: { role: "ADMIN", isActive: true },
    });

    if (purpose === "ADMIN_SETUP" && adminCount > 0) {
      return NextResponse.json(
        { error: "An Admin account already exists. Please sign in to create additional admins." },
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

    const result = await issueAdminOtp(phone, purpose);
    return NextResponse.json({
      message: "OTP sent via Notify.lk",
      phone: result.phone,
      expiresAt: result.expiresAt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send OTP";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
