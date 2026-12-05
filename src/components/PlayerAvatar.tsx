import { User } from 'lucide-react'

interface PlayerAvatarProps {
  name: string
  avatarDataUrl?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  shape?: 'circle' | 'rounded'
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'h-5 w-5',
  sm: 'h-7 w-7',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-16 w-16',
}

const ICON_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-8 w-8',
}

export function PlayerAvatar({
  name,
  avatarDataUrl,
  size = 'md',
  shape = 'circle',
  className = '',
}: PlayerAvatarProps) {
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg'

  if (avatarDataUrl) {
    return (
      <img
        src={avatarDataUrl}
        alt={`${name} 大頭貼`}
        className={`${SIZE_CLASSES[size]} ${radiusClass} shrink-0 object-cover border border-white/20 bg-slate-900 shadow-sm ${className}`}
      />
    )
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${radiusClass} shrink-0 bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center ${className}`}
      aria-label={`${name} 預設頭像`}
    >
      <User className={ICON_CLASSES[size]} />
    </div>
  )
}
