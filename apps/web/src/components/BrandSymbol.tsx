import Image from 'next/image'

/** Símbolo da The Playroom (ananás invertido com máscara). variant="light" para usar sobre Rubi. */
export function BrandSymbol({ size = 48, variant = 'default' }: { size?: number; variant?: 'default' | 'light' }) {
  const src = variant === 'light' ? '/brand/playroom-symbol-light.svg' : '/brand/playroom-symbol.svg'
  return <Image src={src} alt="" width={size} height={size} unoptimized style={{ width: size, height: size, display: 'inline-block' }} />
}
