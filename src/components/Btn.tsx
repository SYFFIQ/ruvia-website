import type { MouseEventHandler, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useCoarsePointer, useReducedMotion } from '../lib/env';
import { isStoryRoute } from '../lib/entrances';
import { useMagnetic } from './Motion';

interface BtnProps {
  children: ReactNode;
  to?: string;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  variant?: string;
  size?: 'sm' | 'lg';
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Lean toward the pointer. Default: large buttons on story pages. */
  magnetic?: boolean;
  'aria-label'?: string;
}

const MotionLink = motion.create(Link);

/**
 * Bootstrap button as a router link, plain link or button. Hover shifts the
 * colour; press scales to .98. Large buttons on story pages are magnetic
 * (mouse only, not with reduced motion).
 */
export function Btn({ children, to, href, onClick, variant = 'primary', size, className = '', type = 'button', disabled, magnetic, ...rest }: BtnProps) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const pull = (magnetic ?? (size === 'lg' && isStoryRoute(pathname))) && !reduced && !coarse && !disabled;
  const mag = useMagnetic(pull);
  const cls = ['btn', `btn-${variant}`, size ? `btn-${size}` : '', disabled ? 'disabled' : '', pull ? 'is-magnetic' : '', className].filter(Boolean).join(' ');
  const shared = { className: cls, onClick: onClick as never, 'aria-label': rest['aria-label'], style: mag.style, ...mag.handlers };
  if (to) return <MotionLink to={to} {...shared}>{children}</MotionLink>;
  if (href) return <motion.a href={href} {...shared}>{children}</motion.a>;
  return (
    <motion.button type={type} disabled={disabled} {...shared}>
      {children}
    </motion.button>
  );
}
