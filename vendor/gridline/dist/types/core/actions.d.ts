import type * as React from 'react';
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'lg';
    icon?: string;
    iconRight?: string;
}
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    icon: string;
    label: string;
    variant?: ButtonProps['variant'];
    size?: 'sm';
}
export declare function Button(p: ButtonProps): React.ReactElement;
export declare function IconButton(p: IconButtonProps): React.ReactElement;
