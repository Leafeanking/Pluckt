import type React from 'react';
import { useId } from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export const PlucktMarkIcon: React.FC<IconProps> = ({ size = 24, className }) => {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="16"
          y1="8"
          x2="112"
          y2="120"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#94B0B7" />
          <stop offset="45%" stopColor="#7697A0" />
          <stop offset="100%" stopColor="#4A707A" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="120" height="120" rx="28" fill={`url(#${gradId})`} />
      <path
        d="M24 80H43L48 91H80L85 80H104C106.8 80 109 82.2 109 85V99C109 104 105 108 100 108H28C23 108 19 104 19 99V85C19 82.2 21.2 80 24 80Z"
        fill="#DDDDDA"
      />
      <path
        d="M113 18L90 21C85 21.5 81 19 75 19C67 19 61 24 60 32L59 38L88 40L114 34Z"
        fill="#FFFFFF"
        stroke="#3B5B63"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M113 18L90 21C85 21.5 81 19 75 19C67 19 61 24 60 32L59 38L88 40L114 34Z"
        fill="#FFFFFF"
      />
      <path
        d="M27 45C35 41 57 31 74 28C79 44 85 59 95 72C82 78 68 85 54 88C41 78 32 62 27 45Z"
        fill="#FFFFFF"
        stroke="#3B5B63"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M27 45C35 41 57 31 74 28C79 44 85 59 95 72C82 78 68 85 54 88C41 78 32 62 27 45Z"
        fill="#FFFFFF"
      />
      <path
        d="M38 55L57 47"
        stroke="#3B5B63"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M45 68L68 58"
        stroke="#3B5B63"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M114 34L89 40L72 47C67 49 62 46 62 41C62 37 66 34 71 31L79 27L92 24L113 21Z"
        fill="#FFFFFF"
      />
      <path
        d="M79 27L68 33C64 35.5 62 39 62.5 42.5C63.5 46.5 68 48 72.5 46L89 39.5L114 34"
        stroke="#3B5B63"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
  </svg>
  );
};

export const DrawerIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="2.5" y="3" width="15" height="14" rx="2.5" />
    <path d="M12.5 3v14" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M5.5 7.5L10 12l4.5-4.5" />
  </svg>
);

export const SparkleIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6L10 2.5z" />
    <path d="M15.5 13.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="10" cy="10" r="7.5" />
    <path d="M6.8 10.2l2.1 2.1 4.3-4.6" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="9" cy="9" r="5.5" />
    <path d="M13.2 13.2L17 17" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M10 3v9.5" />
    <path d="M6.5 9.2L10 12.7l3.5-3.5" />
    <path d="M3.5 14.5v1a1.5 1.5 0 001.5 1.5h10a1.5 1.5 0 001.5-1.5v-1" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.22 2h-.44a2 2 0 00-2 2v.18a2 2 0 01-1 1.73l-.43.25a2 2 0 01-2 0l-.15-.08a2 2 0 00-2.73.73l-.22.38a2 2 0 00.73 2.73l.15.1a2 2 0 011 1.72v.51a2 2 0 01-1 1.74l-.15.09a2 2 0 00-.73 2.73l.22.38a2 2 0 002.73.73l.15-.08a2 2 0 012 0l.43.25a2 2 0 011 1.73V20a2 2 0 002 2h.44a2 2 0 002-2v-.18a2 2 0 011-1.73l.43-.25a2 2 0 012 0l.15.08a2 2 0 002.73-.73l.22-.39a2 2 0 00-.73-2.73l-.15-.08a2 2 0 01-1-1.74v-.5a2 2 0 011-1.74l.15-.09a2 2 0 00.73-2.73l-.22-.38a2 2 0 00-2.73-.73l-.15.08a2 2 0 01-2 0l-.43-.25a2 2 0 01-1-1.73V4a2 2 0 00-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M11 3.5h5.5V9" />
    <path d="M16.5 3.5L9.5 10.5" />
    <path d="M15.5 12v3a1.5 1.5 0 01-1.5 1.5H5A1.5 1.5 0 013.5 15V6A1.5 1.5 0 015 4.5h3" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M10 4v12M4 10h12" />
  </svg>
);

export const SortIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M6.5 4v12M6.5 16l-2.5-2.5M6.5 16l2.5-2.5" />
    <path d="M13.5 16V4M13.5 4L11 6.5M13.5 4L16 6.5" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M4 5.5h12M7.5 5.5V4a1 1 0 011-1h3a1 1 0 011 1v1.5" />
    <path d="M5.5 5.5l.8 10.2a1.2 1.2 0 001.2 1.1h5a1.2 1.2 0 001.2-1.1l.8-10.2" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M5 5l10 10M15 5L5 15" />
  </svg>
);
