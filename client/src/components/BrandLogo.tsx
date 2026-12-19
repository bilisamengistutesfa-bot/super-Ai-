interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-black shadow-sm ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/favicon.png"
        alt="Super AI"
        className="h-full w-full object-cover"
        draggable={false}
      />
    </div>
  );
}
