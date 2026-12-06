import type * as React from 'react';
import { type Opt } from './util';
export interface TextFieldProps {
    label: string;
    value?: string;
    defaultValue?: string;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    placeholder?: string;
    help?: string;
    error?: string;
    unit?: string;
    type?: string;
    disabled?: boolean;
    style?: React.CSSProperties;
}
export interface SelectProps {
    label: string;
    options: Opt[];
    value?: string;
    defaultValue?: string;
    onChange?: React.ChangeEventHandler<HTMLSelectElement>;
    help?: string;
    error?: string;
    disabled?: boolean;
    style?: React.CSSProperties;
}
export interface CheckboxProps {
    label: string;
    checked?: boolean;
    defaultChecked?: boolean;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    disabled?: boolean;
}
export interface RadioGroupProps {
    label: string;
    options: Opt[];
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
}
export interface SwitchProps {
    label: string;
    checked?: boolean;
    defaultChecked?: boolean;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    disabled?: boolean;
}
export interface SegmentedControlProps {
    label: string;
    options: Opt[];
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
}
export interface SliderProps {
    label: string;
    min?: number;
    max?: number;
    step?: number;
    value?: number;
    defaultValue?: number;
    onChange?: (value: number) => void;
    format?: (value: number) => string;
    ticks?: string[];
}
export declare function TextField(p: TextFieldProps): React.ReactElement;
export declare function Select(p: SelectProps): React.ReactElement;
export declare function Checkbox(p: CheckboxProps): React.ReactElement;
export declare function RadioGroup(p: RadioGroupProps): React.ReactElement;
export declare function Switch(p: SwitchProps): React.ReactElement;
export declare function SegmentedControl(p: SegmentedControlProps): React.ReactElement;
export declare function Slider(p: SliderProps): React.ReactElement;
