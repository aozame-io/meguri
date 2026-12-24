import { tidy } from '../canvas/marks';

export const px = (value: number): string => `${String(tidy(value))}px`;
