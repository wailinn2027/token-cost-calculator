import { ImageResponse } from "next/og";

export const alt = "Token Cost Calculator — compare AI API pricing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="104" height="104" viewBox="0 0 32 32">
            <path
              d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25Z"
              fill="#6366F1"
              stroke="#6366F1"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="16" r="8" fill="#fff" />
            <circle cx="16" cy="16" r="4" fill="#6366F1" />
            <circle cx="14.4" cy="14.4" r="1.3" fill="#fff" />
          </svg>
          <div style={{ fontSize: 68, fontWeight: 700 }}>Token Cost Calculator</div>
        </div>
        <div style={{ fontSize: 40, marginTop: 40, color: "#c7d2fe" }}>
          Estimate and compare AI API costs
        </div>
        <div style={{ fontSize: 28, marginTop: 20, color: "#94a3b8" }}>
          Compare OpenAI, Anthropic, Google, DeepSeek, xAI and 400+ models
        </div>
      </div>
    ),
    { ...size }
  );
}
