declare module 'virtual:tresc' { const tresc: unknown; export default tresc; }
declare module 'virtual:mapa' { const mapa: import('topojson-specification').Topology<{ powiaty: import('topojson-specification').GeometryCollection<{ t: string }> }>; export default mapa; }
declare const __PRZEGLADARKA__: boolean;
interface Window { gra?: { wywolaj(metoda: string, dane: unknown): Promise<{ ok: true; wynik: unknown } | { ok: false; blad: string }> } }
