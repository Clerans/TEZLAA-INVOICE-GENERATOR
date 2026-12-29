import crypto from "crypto";
import type { OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeSriLankanPhone, sendNotifySms } from "@/lib/sms/notify";

const OTP_TTL_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(phone: string, code: string): string {
  const secret = process.env.AUTH_SECRET || "tezlaa-otp-fallback";
  return crypto.createHmac("sha256", secret).update(`${phone}:${code}`).digest("hex");
}

export async function issueAdminOtp(rawPhone: string, purpose: OtpPurpose) {
  const phone = normalizeSriLankanPhone(rawPhone);

  const recent = await prisma.otpVerification.findFirst({
    where: {
      phone,
      purpose,
      createdAt: {
        gt: new Date(Date.now() - OTP_RESEND_COOLDOWN_SECONDS * 1000),
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (recent) {
    const waitSeconds = Math.ceil(
      (recent.createdAt.getTime() + OTP_RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000
    );
    throw new Error(`Please wait ${Math.max(1, waitSeconds)}s before requesting another OTP.`);
  }

  const code = generateSixDigitOtp();
  const codeHash = hashOtp(phone, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const record = await prisma.otpVerification.create({
    data: {
      phone,
      codeHash,
      purpose,
      expiresAt,
    },
  });

  await sendNotifySms(
    phone,
    `TEZLAA Invoice Manager: Your Admin verification OTP is ${code}. Valid for ${OTP_TTL_MINUTES} minutes. Do not share this code.`
  );

  return {
    id: record.id,
    phone,
    expiresAt,
  };
}

export async function verifyAdminOtp(rawPhone: string, code: string, purpose: OtpPurpose) {
  const phone = normalizeSriLankanPhone(rawPhone);
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error("OTP must be a 6-digit number.");
  }

  const record = await prisma.otpVerification.findFirst({
    where: {
      phone,
      purpose,
      verifiedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    throw new Error("No active OTP found for this mobile number. Please request a new code.");
  }

  if (record.expiresAt < new Date()) {
    throw new Error("OTP has expired. Please request a new code.");
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new Error("Maximum verification attempts exceeded. Please request a new OTP.");
  }

  const expectedHash = hashOtp(phone, cleanCode);
  const isValid = crypto.timingSafeEqual(
    Buffer.from(record.codeHash, "hex"),
    Buffer.from(expectedHash, "hex")
  );

  if (!isValid) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new Error("Invalid OTP code.");
  }

  await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verifiedAt: new Date() },
  });

  return { phone, verifiedAt: new Date() };
}
