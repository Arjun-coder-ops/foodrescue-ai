import crypto from "node:crypto";
import { env, type OtpEnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import type { OtpStoredState } from "./pickup.types.js";

export type OtpPurpose = "pickup" | "delivery";

export interface OtpSecurityService {
  createOtpState(params: {
    purpose: OtpPurpose;
    rescueScopeId: string;
    now: Date;
  }): { otp: string; state: OtpStoredState };
  verifyOtpHash(params: {
    otp: string;
    purpose: OtpPurpose;
    rescueScopeId: string;
    storedHash: string;
  }): boolean;
  decryptOtp(encrypted: string): string;
  readonly expiryMinutes: number;
  readonly maxAttempts: number;
  readonly regenerationCooldownSeconds: number;
}

export function createOtpSecurityService(
  config: OtpEnvConfig = env.otp
): OtpSecurityService {
  function requireSecret(): string {
    if (!config.isConfigured || !config.hmacSecret) {
      throw new ApiError(
        503,
        "OTP security service is not configured. Set OTP_HMAC_SECRET.",
        "OTP_SERVICE_UNAVAILABLE"
      );
    }
    return config.hmacSecret;
  }

  function deriveEncryptionKey(secret: string): Buffer {
    return crypto
      .createHash("sha256")
      .update(`foodrescue-otp-envelope:${secret}`)
      .digest();
  }

  function computeHmacHex(params: {
    secret: string;
    otp: string;
    purpose: OtpPurpose;
    rescueScopeId: string;
    salt: string;
  }): string {
    return crypto
      .createHmac("sha256", params.secret)
      .update(
        `foodrescue:${params.purpose}:${params.rescueScopeId}:${params.salt}:${params.otp}`
      )
      .digest("hex");
  }

  function encryptOtp(otp: string, secret: string): string {
    const key = deriveEncryptionKey(secret);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(otp, "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
  }

  return {
    expiryMinutes: config.expiryMinutes,
    maxAttempts: config.maxAttempts,
    regenerationCooldownSeconds: config.regenerationCooldownSeconds,

    createOtpState({ purpose, rescueScopeId, now }) {
      const secret = requireSecret();
      const otp = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
      const salt = crypto.randomBytes(16).toString("hex");
      const hmacHex = computeHmacHex({
        secret,
        otp,
        purpose,
        rescueScopeId,
        salt,
      });

      const expiresAt = new Date(
        now.getTime() + config.expiryMinutes * 60_000
      );

      return {
        otp,
        state: {
          hash: `${salt}:${hmacHex}`,
          encrypted: encryptOtp(otp, secret),
          expiresAt,
          attempts: 0,
          lastAttemptAt: null,
          lastGeneratedAt: now,
          verifiedAt: null,
        },
      };
    },

    verifyOtpHash({ otp, purpose, rescueScopeId, storedHash }): boolean {
      const secret = requireSecret();
      const parts = storedHash.split(":");
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return false;
      }
      const [salt, expectedHex] = parts;
      const computedHex = computeHmacHex({
        secret,
        otp,
        purpose,
        rescueScopeId,
        salt,
      });

      const expectedBuf = Buffer.from(expectedHex, "hex");
      const computedBuf = Buffer.from(computedHex, "hex");
      if (expectedBuf.length !== computedBuf.length) {
        return false;
      }

      return crypto.timingSafeEqual(computedBuf, expectedBuf);
    },

    decryptOtp(encrypted: string): string {
      const secret = requireSecret();
      const parts = encrypted.split(":");
      if (parts.length !== 3) {
        throw new ApiError(
          500,
          "Invalid stored OTP envelope format.",
          "OTP_DECRYPTION_FAILED"
        );
      }

      const [ivHex, tagHex, dataHex] = parts;
      const key = deriveEncryptionKey(secret);
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(ivHex, "hex")
      );
      decipher.setAuthTag(Buffer.from(tagHex, "hex"));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataHex, "hex")),
        decipher.final(),
      ]);
      return decrypted.toString("utf8");
    },
  };
}

export const defaultOtpService = createOtpSecurityService();
