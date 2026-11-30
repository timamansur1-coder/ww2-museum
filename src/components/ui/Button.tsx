import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import styles from './ui.module.css';

type Variant = 'primary' | 'secondary' | 'ghost';

interface Common {
  variant?: Variant;
  className?: string;
  children: ReactNode;
}

type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;
type AsLink = Common & Omit<LinkProps, 'className' | 'children'>;

/** Кнопка дизайн-системы (раздел 6.4): `<button>` или, если передан `to`, `<Link>` роутера. */
export function Button({ variant = 'primary', className, children, ...rest }: AsButton | AsLink) {
  const cls = [styles.button, styles[variant], className].filter(Boolean).join(' ');

  if ('to' in rest) {
    return (
      <Link {...rest} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" {...rest} className={cls}>
      {children}
    </button>
  );
}
