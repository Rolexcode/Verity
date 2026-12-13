import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { colors } from '@/constants/theme'

type IconProps = { size?: number; color?: string }

const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' })
const stroke = (color: string) => ({
  stroke: color,
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
})

export function ShieldIcon({ size = 24, color = colors.accent }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" {...stroke(color)} />
      <Path d="M9 12l2 2 4-4" {...stroke(color)} />
    </Svg>
  )
}

export function SendIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M4 12l16-8-6 16-2.5-6.5L4 12z" {...stroke(color)} />
    </Svg>
  )
}

export function ContactsIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Circle cx="9" cy="8" r="3.5" {...stroke(color)} />
      <Path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" {...stroke(color)} />
      <Path d="M16 4.5a3.5 3.5 0 010 7M18 14c2 .8 3 3 3 6" {...stroke(color)} />
    </Svg>
  )
}

export function InboxIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M4 13l2.5-8h11L20 13v6H4v-6z" {...stroke(color)} />
      <Path d="M4 13h5l1 2h4l1-2h5" {...stroke(color)} />
    </Svg>
  )
}

export function CoinsIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Circle cx="9" cy="9" r="5.5" {...stroke(color)} />
      <Path d="M14.5 8.6A5.5 5.5 0 1115.4 19" {...stroke(color)} />
      <Path d="M9 6.5v5M7.5 8h2.8" {...stroke(color)} />
    </Svg>
  )
}

export function EyeIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...stroke(color)} />
      <Circle cx="12" cy="12" r="3" {...stroke(color)} />
    </Svg>
  )
}

export function CodeIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" {...stroke(color)} />
    </Svg>
  )
}

export function CheckIcon({ size = 20, color = colors.pass }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Circle cx="12" cy="12" r="9" {...stroke(color)} />
      <Path d="M8 12.5l2.5 2.5L16 9.5" {...stroke(color)} />
    </Svg>
  )
}

export function AlertIcon({ size = 20, color = colors.caution }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M12 3.5L21.5 20h-19L12 3.5z" {...stroke(color)} />
      <Path d="M12 10v4.5M12 17.5v.01" {...stroke(color)} />
    </Svg>
  )
}

export function BlockIcon({ size = 20, color = colors.danger }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Circle cx="12" cy="12" r="9" {...stroke(color)} />
      <Path d="M6 6l12 12" {...stroke(color)} />
    </Svg>
  )
}

export function PasteIcon({ size = 18, color = colors.muted }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Rect x="6" y="4" width="12" height="17" rx="2" {...stroke(color)} />
      <Path d="M9 4V3h6v1M9 10h6M9 14h4" {...stroke(color)} />
    </Svg>
  )
}

export function ChevronIcon({ size = 18, color = colors.muted }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M9 6l6 6-6 6" {...stroke(color)} />
    </Svg>
  )
}

export function LevelIcon({ level, size = 20 }: { level: 'pass' | 'caution' | 'block'; size?: number }) {
  if (level === 'pass') return <CheckIcon size={size} />
  if (level === 'caution') return <AlertIcon size={size} />
  return <BlockIcon size={size} />
}
