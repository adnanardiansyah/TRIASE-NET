
import { NextResponse, type NextRequest } from "next/server";
import {
  apiErrorResponse,
} from "@/lib/api/errors";
import {
  assertSameOrigin,
  readJson,
} from "@/lib/api/validation";
import {
  enforceRateLimit,
  getClientIp,
} from "@/lib/auth/rate-limit";
import {
  resendSchema,
} from "@/lib/auth/schemas";
import {
  authCommand,
  newEmailToken,
} from "@/lib/auth/real-accounts";
import {
  mailConfiguration,
} from "@/lib/auth/email";
import {
  accountMailPayload,
  triggerAccountMailDelivery,
} from "@/lib/auth/mail-outbox";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    await enforceRateLimit(
      "forgot-password",
      getClientIp(request),
      undefined,
      20
    );

    const { email } = await readJson(
      request,
      resendSchema,
      1024
    );

    await enforceRateLimit(
      "forgot-password-account",
      getClientIp(request),
      email,
      5
    );

    mailConfiguration();

    const token = newEmailToken();

    const mail = accountMailPayload(
      email,
      token.raw,
      "reset"
    );

    const queued = await authCommand<boolean>(
      "reset_request",
      {
        email,
        token_hash: token.hash,
        ...mail,
      }
    );

    if (queued === true) {
      await triggerAccountMailDelivery();
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "Jika akun memenuhi syarat, instruksi pemulihan akan dikirim. Periksa inbox dan spam.",
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
