import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Svg({ children, ...rest }: IconProps) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function IconSelect(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 3l14 9-6.5 1.8L10 20z" />
    </Svg>
  );
}

export function IconWall(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="8" width="18" height="8" rx="1" />
      <path d="M9 8v8M15 8v8" />
    </Svg>
  );
}

export function IconFoundation(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20V6h16v14" />
      <path d="M8 20V10h8v10" />
    </Svg>
  );
}

export function IconOpening(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 20V5h9v15" />
      <path d="M14 20a9 9 0 0 0 5-8H14" />
    </Svg>
  );
}

export function IconBathFixture(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3z" />
      <path d="M7 12V7a2 2 0 0 1 4 0" />
    </Svg>
  );
}

export function IconMeasure(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 16L16 3l5 5L8 21z" />
      <path d="M12 7l2 2M9 10l2 2M6 13l2 2" />
    </Svg>
  );
}

export function IconPan(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2v20M2 12h20" />
      <path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
    </Svg>
  );
}

export function IconPost(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="6" width="12" height="12" rx="1" />
      <path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  );
}

export function IconBeam(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 6h16M4 18h16M12 6v12" />
    </Svg>
  );
}

export function IconSoffit(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="1" strokeDasharray="3 2" />
      <path d="M3 12h18" />
    </Svg>
  );
}

export function IconElectricalPanel(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <path d="M13 7l-3 5h4l-3 5" />
    </Svg>
  );
}

export function IconPlumbingStub(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </Svg>
  );
}

export function IconWindowBuck(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="6" width="18" height="12" rx="1" />
      <path d="M12 6v12M3 12h18" />
    </Svg>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </Svg>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </Svg>
  );
}

export function IconSun(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </Svg>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </Svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
    </Svg>
  );
}

export function IconMagnet(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 15v-5a6 6 0 0 1 12 0v5" />
      <path d="M6 15v4h3v-4M15 15v4h3v-4" />
    </Svg>
  );
}

export function IconZoomIn(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
    </Svg>
  );
}

export function IconZoomOut(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35M8 11h6" />
    </Svg>
  );
}

export function IconFit(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
    </Svg>
  );
}
