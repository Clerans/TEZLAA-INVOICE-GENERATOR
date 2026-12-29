const NOTIFY_ENDPOINT = "https://app.notify.lk/api/v1/send";

/**
 * Normalizes a Sri Lankan mobile number to international format `947XXXXXXXX`.
 */
export function normalizeSriLankanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length === 11) {
    return digits;
  }
  if (digits.startsWith("0") && digits.length === 10) {
    return `94${digits.slice(1)}`;
  }
  if (digits.startsWith("7") && digits.length === 9) {
    return `94${digits}`;
  }
  throw new Error("Invalid Sri Lankan mobile number. Expected format: 07XXXXXXXX or +947XXXXXXXX");
}

export interface SendSmsResult {
  success: boolean;
  providerResponse?: unknown;
}

/**
 * Sends an SMS via Notify.lk API v1 using credentials from environment variables.
 */
export async function sendNotifySms(toRaw: string, message: string): Promise<SendSmsResult> {
  const userId = process.env.NOTIFY_USER_ID;
  const apiKey = process.env.NOTIFY_API_KEY;
  const senderId = process.env.NOTIFY_SENDER_ID || "TEZLAA";

  if (!userId || !apiKey) {
    throw new Error("Notify.lk credentials (NOTIFY_USER_ID, NOTIFY_API_KEY) are not configured");
  }

  const to = normalizeSriLankanPhone(toRaw);

  const response = await fetch(NOTIFY_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user_id: userId,
      api_key: apiKey,
      sender_id: senderId,
      to,
      message,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: unknown;
  };

  if (!response.ok || data.status !== "success") {
    throw new Error(data.message || `Notify.lk SMS delivery failed (${response.status})`);
  }

  return {
    success: true,
    providerResponse: data,
  };
}
