import { icons, type IconName } from '../assets/icons'
import { cn } from '../lib/cn'

interface IconProps {
  name: IconName
  /** 不指定時依 SVG 原始尺寸顯示；指定時與設計稿相同，把圖縮放到外框 */
  size?: number
  className?: string
}

export function Icon({ name, size, className }: IconProps) {
  if (size) {
    return (
      <span aria-hidden className={cn('relative block shrink-0', className)} style={{ width: size, height: size }}>
        <img src={icons[name]} alt="" draggable={false} className="absolute inset-0 block size-full max-w-none" />
      </span>
    )
  }
  return <img src={icons[name]} alt="" aria-hidden draggable={false} className={cn('block shrink-0', className)} />
}
