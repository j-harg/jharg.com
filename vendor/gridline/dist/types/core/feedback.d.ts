import type * as React from 'react';
export interface DialogProps {
    title: string;
    open?: boolean;
    onClose?: (() => void) | null;
    actions?: React.ReactNode;
    inline?: boolean;
    children?: React.ReactNode;
}
export interface ToastProps {
    title: string;
    tone?: 'info' | 'positive' | 'caution' | 'critical';
    action?: React.ReactNode;
    onDismiss?: () => void;
    children?: React.ReactNode;
}
export interface SpinnerProps {
    size?: number;
    label?: string;
}
export interface SkeletonProps {
    variant?: 'text' | 'chart';
    lines?: number;
    height?: number;
}
export interface EmptyStateProps {
    title: string;
    action?: React.ReactNode;
    children?: React.ReactNode;
}
export declare function Dialog(p: DialogProps): React.ReactElement | null;
export declare function Toast(p: ToastProps): React.ReactElement;
export declare function Spinner(p: SpinnerProps): React.ReactElement;
export declare function Skeleton(p: SkeletonProps): React.ReactElement;
export declare function EmptyState(p: EmptyStateProps): React.ReactElement;
