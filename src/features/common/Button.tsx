import type { ComponentChildren } from 'preact';

interface ButtonProps {
  onClick: () => void;
  variant?: 'solid' | 'ghost';
  children: ComponentChildren;
}

export function Button({ onClick, variant = 'solid', children }: ButtonProps) {
  return (
    <button type="button" class={variant === 'ghost' ? 'btn btn--ghost' : 'btn'} onClick={onClick}>
      {children}
    </button>
  );
}
