import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/** Shows a web image. A blank or broken link renders the fallback instead. */
export default function WebLogo({
  src,
  fallback,
  className,
  style,
}: {
  src?: string | null;
  fallback: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  const link = src?.trim();
  if (!link || failed) {
    return <>{fallback}</>;
  }
  return (
    <img
      src={link}
      alt=""
      className={className}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: '100%', height: '100%', objectFit: 'contain', ...style }}
    />
  );
}
