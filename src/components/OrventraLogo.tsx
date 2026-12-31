import { useId } from 'react';

export interface OrventraLogoProps {
  size?: number;
  showWordmark?: boolean;
  compact?: boolean;
  variant?: 'main' | 'icon' | 'compact' | 'sidebar';
  glow?: boolean;
  className?: string;
}

/**
 * Official ORVENTRA AI Emblem — Deep Space Violet Glass Edition:
 * Translucent cosmic emblem housing a faceted violet-to-lavender four-point
 * star with crisp specular rim highlights.
 */
export function OrventraLogo({
  size = 34,
  showWordmark = true,
  compact = false,
  variant = 'main',
  glow = false,
  className = '',
}: OrventraLogoProps) {
  const uid = useId().replace(/:/g, '');
  const orbBgId = `ovOrbBg_${uid}`;
  const rimId = `ovOrbRim_${uid}`;
  const innerRimId = `ovInnerRim_${uid}`;
  const starId = `ovStarGrad_${uid}`;
  const starFacetId = `ovStarFacet_${uid}`;
  const glowId = `ovCoreGlow_${uid}`;
  const sheenId = `ovMetalSheen_${uid}`;

  const renderWordmark = showWordmark && variant !== 'icon';
  const isSidebar = variant === 'sidebar';
  const isCompact = compact || variant === 'compact';

  return (
    <span className={`group inline-flex items-center gap-2.5 shrink-0 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05] ${
          glow ? 'drop-shadow-[0_0_26px_rgba(124,58,237,0.55)]' : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={orbBgId} cx="35%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#2A1658" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#120B24" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#05040A" stopOpacity="1" />
          </radialGradient>

          <linearGradient id={rimId} x1="8" y1="8" x2="72" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0EBEB" />
            <stop offset="28%" stopColor="#C4B5FD" />
            <stop offset="65%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4F1BE2" />
          </linearGradient>

          <linearGradient id={innerRimId} x1="70" y1="12" x2="12" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.58" />
            <stop offset="52%" stopColor="#7C3AED" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#44384E" stopOpacity="0.5" />
          </linearGradient>

          <linearGradient id={starId} x1="18" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="30%" stopColor="#D8B4FE" />
            <stop offset="68%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#4F1BE2" />
          </linearGradient>

          <linearGradient id={starFacetId} x1="40" y1="14" x2="64" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="62%" stopColor="#A855F7" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0B0814" stopOpacity="0.45" />
          </linearGradient>

          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.42" />
            <stop offset="54%" stopColor="#4F1BE2" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#05040A" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={sheenId} x1="16" y1="10" x2="52" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#C4B5FD" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <circle cx="40" cy="40" r="36.5" stroke={`url(#${rimId})`} strokeWidth="0.7" strokeOpacity="0.38" />
        <circle cx="40" cy="40" r="33" fill={`url(#${orbBgId})`} stroke={`url(#${rimId})`} strokeWidth="1.9" />
        <circle cx="40" cy="40" r="28" stroke={`url(#${innerRimId})`} strokeWidth="0.8" />
        <circle
          cx="40"
          cy="40"
          r="24.5"
          stroke={`url(#${rimId})`}
          strokeWidth="0.65"
          strokeOpacity="0.32"
          strokeDasharray="16 9"
        />
        <ellipse cx="36" cy="21" rx="15.5" ry="6.5" fill={`url(#${sheenId})`} />
        <circle cx="40" cy="40" r="23.5" fill={`url(#${glowId})`} />

        <g className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] origin-[40px_40px] group-hover:rotate-45">
          <path
            d="M40 15.5 C42.2 31, 49 37.8, 64.5 40 C49 42.2, 42.2 49, 40 64.5 C37.8 49, 31 42.2, 15.5 40 C31 37.8, 37.8 31, 40 15.5 Z"
            fill={`url(#${starId})`}
          />
          <path
            d="M40 15.5 C42.2 31, 49 37.8, 64.5 40 L40 40 Z"
            fill={`url(#${starFacetId})`}
          />
          <path d="M40 18 L40 62 M18 40 L62 40" stroke="#FFFFFF" strokeWidth="0.55" strokeOpacity="0.42" />
          <path d="M40 34.2 L45.8 40 L40 45.8 L34.2 40 Z" fill="#0B0814" fillOpacity="0.52" />
          <circle cx="40" cy="40" r="2.4" fill="#FFFFFF" />
        </g>
      </svg>

      {renderWordmark && (
        <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
          <span
            className={`font-display font-bold tracking-[0.16em] text-[var(--ov-text)] uppercase ${
              isSidebar ? 'text-[12px]' : isCompact ? 'text-[13px]' : 'text-[14px]'
            }`}
          >
            ORVENTRA
          </span>
          {!isCompact && (
            <span
              className={`font-display font-semibold tracking-[0.14em] text-[#A855F7] ${
                isSidebar ? 'text-[11px]' : 'text-[12.5px]'
              }`}
            >
              AI
            </span>
          )}
        </span>
      )}
    </span>
  );
}
