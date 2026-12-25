export const CECHY = ['charyzma', 'kompetencje', 'medialnosc', 'negocjacje', 'uczciwosc', 'odpornosc'] as const;
export type Cecha = (typeof CECHY)[number];
