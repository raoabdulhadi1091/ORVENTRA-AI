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
 * Official ORVENTRA AI Emblem:
 * Circular glass orb housing a faceted four-point intelligent crystal star
 * with cyan, turquoise, electric blue, violet gradients and metallic reflections.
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
        className={`shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 ${
          glow
            ? 'drop-shadow-[0_0_26px_rgba(34,230,255,0.42)] drop-shadow-[0_0_52px_rgba(124,107,255,0.28)]'
            : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={orbBgId} cx="36%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#1B365A" stopOpacity="0.96" />
            <stop offset="46%" stopColor="#091326" stopOpacity="0.97" />
            <stop offset="100%" stopColor="#02050C" stopOpacity="1" />
          </radialGradient>

          <linearGradient id={rimId} x1="8" y1="8" x2="72" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6F9FF" />
            <stop offset="24%" stopColor="#22E6FF" />
            <stop offset="48%" stopColor="#2EE5A8" />
            <stop offset="74%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#7C6BFF" />
          </linearGradient>

          <linearGradient id={innerRimId} x1="72" y1="12" x2="12" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="45%" stopColor="#22E6FF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#7C6BFF" stopOpacity="0.38" />
          </linearGradient>

          <linearGradient id={starId} x1="20" y1="16" x2="60" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="28%" stopColor="#22E6FF" />
            <stop offset="52%" stopColor="#2EE5A8" />
            <stop offset="76%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B7BFF" />
          </linearGradient>

          <linearGradient id={starFacetId} x1="40" y1="14" x2="64" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="65%" stopColor="#22E6FF" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#081224" stopOpacity="0.35" />
          </linearGradient>

          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22E6FF" stopOpacity="0.5" />
            <stop offset="42%" stopColor="#2EE5A8" stopOpacity="0.18" />
            <stop offset="72%" stopColor="#7C6BFF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#7C6BFF" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={sheenId} x1="14" y1="10" x2="54" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
            <stop offset="55%" stopColor="#D6F4FF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ambient outer rim ring */}
        <circle cx="40" cy="40" r="36.5" stroke={`url(#${rimId})`} strokeWidth="0.75" strokeOpacity="0.35" />

        {/* Main circular glass emblem with metallic bezel */}
        <circle cx="40" cy="40" r="33" fill={`url(#${orbBgId})`} stroke={`url(#${rimId})`} strokeWidth="2.1" />

        {/* Inner machined glass refraction bevel */}
        <circle cx="40" cy="40" r="28" stroke={`url(#${innerRimId})`} strokeWidth="0.85" />

        {/* Delicate broken orbital calibration ring */}
        <circle
          cx="40"
          cy="40"
          r="24.5"
          stroke={`url(#${rimId})`}
          strokeWidth="0.7"
          strokeOpacity="0.32"
          strokeDasharray="16 8"
        />

        {/* Upper glass dome metallic reflection */}
        <ellipse cx="36" cy="21" rx="16.5" ry="7.2" fill={`url(#${sheenId})`} />

        {/* Internal atmospheric aura */}
        <circle cx="40" cy="40" r="24" fill={`url(#${glowId})`} />

        {/* Minimal specular orbital points */}
        <circle cx="60.5" cy="22.5" r="1.9" fill="#22E6FF" opacity="0.92" />
        <circle cx="19.5" cy="57.5" r="1.5" fill="#7C6BFF" opacity="0.85" />

        {/* Four-point intelligent crystal star */}
        <g className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] origin-[40px_40px] group-hover:rotate-45">
          <path
            d="M40 14.5 C42.4 30.8, 49.2 37.6, 65.5 40 C49.2 42.4, 42.4 49.2, 40 65.5 C37.6 49.2, 30.8 42.4, 14.5 40 C30.8 37.6, 37.6 30.8, 40 14.5 Z"
            fill={`url(#${starId})`}
          />
          {/* Right/top crystal bevel facet for realistic depth */}
          <path
            d="M40 14.5 C42.4 30.8, 49.2 37.6, 65.5 40 L40 40 Z"
            fill={`url(#${starFacetId})`}
          />
          {/* Subtle central spine highlights */}
          <path d="M40 17 L40 63 M17 40 L63 40" stroke="#FFFFFF" strokeWidth="0.6" strokeOpacity="0.45" />
          {/* Crisp dark obsidian inner diamond + luminous core */}
          <path d="M40 33.8 L46.2 40 L40 46.2 L33.8 40 Z" fill="#050C1A" fillOpacity="0.52" />
          <circle cx="40" cy="40" r="2.7" fill="#F8FCFF" />
        </g>
      </svg>

      {renderWordmark && (
        <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
          <span
            className={`font-display font-semibold tracking-[0.16em] text-[var(--ov-text)] uppercase ${
              isSidebar ? 'text-[12.5px]' : isCompact ? 'text-[13px]' : 'text-[14px]'
            }`}
          >
            ORVENTRA
          </span>
          {!isCompact && (
            <span
              className={`font-display font-semibold tracking-[0.14em] bg-gradient-to-r from-[#22E6FF] via-[#3B82F6] to-[#7C6BFF] bg-clip-text text-transparent ${
                isSidebar ? 'text-[11.5px]' : 'text-[13px]'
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
