export type IconTone = 'accent' | 'muted' | 'text' | 'on-accent'

/**
 * Ícone SVG pintado com a cor do tema (máscara + currentColor), para que o mesmo arquivo
 * funcione nos temas claro e escuro.
 */
export function Icon({ src, tone = 'muted', className }: { src: string; tone?: IconTone; className?: string }) {
  // O Vite embute SVGs pequenos como data URI; as aspas protegem caracteres especiais.
  const url = `url("${src.replace(/"/g, '%22')}")`
  return (
    <span
      aria-hidden="true"
      className={`icon icon-${tone}${className ? ` ${className}` : ''}`}
      style={{ maskImage: url, WebkitMaskImage: url }}
    />
  )
}
