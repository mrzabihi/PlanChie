import { ImageResponse } from "next/og";

/**
 * Favicon / app icon. Renders the PlanChie pin mark on the cream brand ground,
 * so `/favicon.ico` and `/icon` resolve instead of 404-ing.
 */
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f6f0e6",
        }}
      >
        <svg width="44" height="44" viewBox="0 0 32 32" fill="none">
          <path
            d="M16 3c-5.5 0-10 4.3-10 9.6 0 6.9 8.4 15.2 9.4 16.1.3.3.9.3 1.2 0 1-1 9.4-9.2 9.4-16.1C26 7.3 21.5 3 16 3Z"
            fill="#c6a154"
          />
          <circle cx="16" cy="12.4" r="3.6" fill="#f6f0e6" />
        </svg>
      </div>
    ),
    size,
  );
}
