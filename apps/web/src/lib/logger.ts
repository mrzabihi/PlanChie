import pino from "pino";

/**
 * Structured logger (ADR-0011). Never log tokens, OTPs, phone, exact address.
 */

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  base: { app: "planchie-web" },
  redact: {
    paths: [
      "req.headers.cookie",
      "*.token",
      "*.otp",
      "*.phone",
      "*.addressExact",
      "*.sessionHash",
    ],
    censor: "[redacted]",
  },
});
