/**
 * Minimal ambient types for `qrcode` (MIT, v1.5.4) — the package ships no
 * `.d.ts` and `@types/qrcode` is not installed. Only the surface we use in the
 * invite share card is declared here. The QR payload is ALWAYS just the invite
 * URL (never a password, token, phone, or address).
 */
declare module "qrcode" {
  export interface QRCodeRenderersOptions {
    /** Quiet zone in modules (≥4 required by spec). */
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

  /** Render to a string (e.g. `type: "svg"`). */
  export function toString(
    text: string,
    options?: QRCodeRenderersOptions & { type?: "svg" | "terminal" },
  ): Promise<string>;
}
