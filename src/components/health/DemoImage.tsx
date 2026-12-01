import type { ImgHTMLAttributes } from 'react';
import { useCachedImage } from '../../hooks/useCachedImage';

/** An exercise photo that stays available offline once seen. */
export function DemoImage({ src, alt = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const cached = useCachedImage(src);
  return <img loading="lazy" {...props} src={cached} alt={alt} />;
}
