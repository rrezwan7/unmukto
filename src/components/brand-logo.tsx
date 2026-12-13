import Image from "next/image";

// The adjacent wordmark or link label provides the accessible name.
export function BrandLogo({ size = 56 }: { size?: number }) {
  return (
    <Image
      src="/images/logo.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full"
    />
  );
}
