import { useState } from 'react';
import { LOGO_IMAGE_PATH, PRODUCT_NAME } from '../constants/branding';

export default function BrandLogo({ size = 32, className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[#0b0b0e] shrink-0 flex items-center justify-center ${className}`}
    >
      {!imgFailed ? (
        <img
          src={LOGO_IMAGE_PATH}
          alt={`${PRODUCT_NAME} Logo`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.15]"
        />
      ) : (
        <svg
          width={Math.round(size * 0.72)}
          height={Math.round(size * 0.72)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <polygon
            points="12,3 21,18 3,18"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line
            x1="12"
            y1="3"
            x2="12"
            y2="18"
            stroke="var(--accent-secondary)"
            strokeWidth="1.4"
          />
        </svg>
      )}
    </div>
  );
}
