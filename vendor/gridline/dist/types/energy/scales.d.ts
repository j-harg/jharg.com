export type ScaleName = 'carbon' | 'price';
export interface Scale {
    token: (v: number, o?: {
        avg?: number;
    }) => string;
    label: string;
    steps: {
        token: string;
        label: string;
    }[];
}
export declare const CARBON_BANDS: number[];
export declare function carbonStep(v: number): number;
export declare function priceToken(v: number, avg?: number): string;
export declare const scales: Record<ScaleName, Scale>;
/** Text on a filled data colour: light on the strong steps and on fuels, else ink */
export declare function labelInk(token: string): string;
