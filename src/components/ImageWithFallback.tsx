import { useState } from 'react';
import { Trophy } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  label?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  label,
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#14201C] text-[#00E58F] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Trophy className="w-8 h-8 opacity-75" strokeWidth={1.75} />
        {label && (
          <span className="mt-2 text-xs font-semibold text-[#9BA9A3]">{label}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
