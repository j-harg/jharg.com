import type * as React from 'react';
export interface WordmarkProps {
    href?: string;
    children?: React.ReactNode;
}
export interface NavItem {
    label: string;
    href?: string;
    current?: boolean;
    icon?: string;
    badge?: React.ReactNode;
}
export interface TopBarProps {
    items?: NavItem[];
    product?: string;
    actions?: React.ReactNode;
}
export interface SideNavProps {
    sections: {
        title?: string;
        items: NavItem[];
    }[];
    label?: string;
}
export interface BreadcrumbsProps {
    items: {
        label: string;
        href?: string;
    }[];
}
export declare function Wordmark(p: WordmarkProps): React.ReactElement;
export declare function TopBar(p: TopBarProps): React.ReactElement;
export declare function SideNav(p: SideNavProps): React.ReactElement;
export declare function Breadcrumbs(p: BreadcrumbsProps): React.ReactElement;
