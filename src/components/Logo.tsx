import React from "react";

/** Brand mark: a token (hexagon) with a lens in the middle. */
export const Logo: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Token Cost Calculator logo">
    <path
      d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25Z"
      fill="#4F46E5"
      stroke="#4F46E5"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="16" r="8" fill="#fff" />
    <circle cx="16" cy="16" r="4" fill="#4F46E5" />
    <circle cx="14.4" cy="14.4" r="1.3" fill="#fff" />
  </svg>
);
