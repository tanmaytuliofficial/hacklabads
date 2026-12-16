import React from 'react';

interface Props {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'light' | 'dark';
}

export const HackLabAdsLogo: React.FC<Props> = ({ compact = false, size = 'md', theme = 'light' }) => {
  const height = size === 'lg' ? 30 : size === 'sm' ? 20 : 24;
  // On light/white backgrounds, invert white ink to deep obsidian #0B0F17
  const ink = theme === 'light' ? '#0B0F17' : '#FFFFFF';

  if (compact) {
    return (
      <svg
        width={height}
        height={height}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 select-none"
        aria-label="HackLab Ads"
      >
        <rect x="4" y="4" width="8.5" height="28" fill={ink} />
        <rect x="23.5" y="4" width="8.5" height="28" fill={ink} />
        <path
          d="M11.5 5.5C11.5 14.5 14.8 18 18.5 18C22.2 18 26.5 19.8 29.5 24.5"
          stroke="#0078FF"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      height={height}
      viewBox="0 0 332 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none w-auto"
      aria-label="HACKLAB ADS"
    >
      {/* H Monogram */}
      <rect x="2" y="4" width="8.5" height="28" fill={ink} />
      <rect x="21.5" y="4" width="8.5" height="28" fill={ink} />
      <path
        d="M9.5 5.5C9.5 14.5 12.8 18 16.5 18C20.2 18 24.5 19.8 27.5 24.5"
        stroke="#0078FF"
        strokeWidth="4.6"
        strokeLinecap="round"
      />

      {/* H */}
      <path d="M46 10H49.2V16.6H60.8V10H64V26H60.8V19.4H49.2V26H46V10Z" fill={ink} />
      {/* Λ */}
      <path d="M74 26L82.5 10H86L94.5 26H90.8L84.25 13.4L77.7 26H74Z" fill={ink} />
      {/* C */}
      <path
        d="M109.5 10H119.5C121 10 122 10.6 122 11.8V13H118.8V12.7H110.2C108.3 12.7 107.2 13.7 107.2 15.6V20.4C107.2 22.3 108.3 23.3 110.2 23.3H118.8V23H122V24.2C122 25.4 121 26 119.5 26H109.5C106.1 26 104 24.1 104 20.6V15.4C104 11.9 106.1 10 109.5 10Z"
        fill={ink}
      />
      {/* K */}
      <path d="M133 10H136.2V17.4L146.5 10H151.4L140.4 17.8L151.8 26H146.7L136.2 18.4V26H133V10Z" fill={ink} />
      {/* L */}
      <path d="M162 10H165.2V23.2H177.5V26H162V10Z" fill={ink} />
      {/* Λ */}
      <path d="M185.5 26L194 10H197.5L206 26H202.3L195.75 13.4L189.2 26H185.5Z" fill={ink} />
      {/* B */}
      <path
        d="M216.5 10H230.2C232.9 10 234.6 11.4 234.6 13.9C234.6 15.6 233.6 16.9 231.9 17.5C234.1 18.1 235.3 19.6 235.3 21.7C235.3 24.4 233.4 26 230.4 26H216.5V10ZM219.7 12.6V16.5H229.5C230.8 16.5 231.5 15.8 231.5 14.5C231.5 13.3 230.8 12.6 229.5 12.6H219.7ZM219.7 19.1V23.4H229.9C231.3 23.4 232.1 22.7 232.1 21.2C232.1 19.8 231.3 19.1 229.9 19.1H219.7Z"
        fill={ink}
      />

      {/* Slanted Electric Blue ADS Badge */}
      <path d="M254 8H326L319 28H247L254 8Z" fill="#0078FF" />
      {/* Λ in ADS */}
      <path d="M261.5 23.2L267 12.8H269.4L274.9 23.2H272.4L268.2 15.1L264 23.2H261.5Z" fill="#FFFFFF" />
      {/* D in ADS */}
      <path
        d="M281.5 12.8H288.2C291.6 12.8 293.6 14.7 293.6 18C293.6 21.3 291.6 23.2 288.2 23.2H281.5V12.8ZM283.8 14.8V21.2H288C290.1 21.2 291.3 20.1 291.3 18C291.3 15.9 290.1 14.8 288 14.8H283.8Z"
        fill="#FFFFFF"
      />
      {/* S in ADS */}
      <path
        d="M300.5 20.8H302.9C303.1 21.5 304 21.8 305.7 21.8C307.6 21.8 308.5 21.3 308.5 20.3C308.5 19.4 307.8 19.1 305.5 18.8C302.3 18.4 300.7 17.7 300.7 15.7C300.7 13.7 302.5 12.6 305.4 12.6C308.2 12.6 310.1 13.6 310.4 15.4H308C307.8 14.7 306.9 14.4 305.4 14.4C303.8 14.4 303 14.9 303 15.6C303 16.4 303.7 16.7 306 17C309.2 17.4 310.8 18.1 310.8 20.2C310.8 22.3 308.9 23.4 305.6 23.4C302.5 23.4 300.7 22.4 300.5 20.8Z"
        fill="#FFFFFF"
      />
    </svg>
  );
};
