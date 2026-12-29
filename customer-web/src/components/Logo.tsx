import Image from 'next/image';

/** The one-line logo. The watermelon is the A and the carrot is the I. */
export function Logo({ className }: { className?: string }) {
  return <Image className={className} src="/brand/logo.svg" alt="Organica AIsle" width={1225} height={164} loading="eager" />;
}
