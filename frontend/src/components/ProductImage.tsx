import type { CSSProperties } from 'react';
import { imageUrl } from '@/lib/shop';

const sheets = ['core', 'b', 'c', 'd'];
const offsets = [0.25, 50, 99.75];

/** Product photo from the shared sprite sheets, the bundled product art or an admin upload. */
export default function ProductImage({
  image,
  name,
  className,
}: {
  image: number | string;
  name: string;
  className?: string;
}) {
  if (typeof image === 'number') {
    const style: CSSProperties = {
      backgroundImage: `url(/shop-art/${sheets[Math.floor(image / 9)] || 'core'}.webp)`,
      backgroundSize: '303% 303%',
      backgroundPosition: `${offsets[image % 3]}% ${offsets[Math.floor((image % 9) / 3)]}%`,
    };
    return <span role="img" aria-label={name} className={className} style={style} />;
  }
  return (
    // Static export serves files as-is; product art is pre-sized WebP.
     
    <img className={className} src={imageUrl(image) || ''} alt={name} loading="lazy" decoding="async" />
  );
}
