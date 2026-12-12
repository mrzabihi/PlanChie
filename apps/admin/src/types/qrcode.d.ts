/**
 * Minimal ambient types for `qrcode` (MIT, v1.5.4) — the package ships no
 * `.d.ts` and `@types/qrcode` is not installed. Only the surface the admin
 * TOTP-enrollment screen uses is declared here. The QR payload is ALWAYS the
 * otpauth:// enrollment URI (the TOTP secret, never a password or token).
 */
declare module "qrcode" {
  export interface QRCodeRenderersOptions {
    margin?: number;
    width?: number;
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    color?: {
      dark?: string;
      light?: string;
    };
  }

  /** Render to a PNG data URL (browser + node). */
  export function toDataURL(
    text: string,
    options?: QRCodeRenderersOptions,
  ): Promise<string>;
}
