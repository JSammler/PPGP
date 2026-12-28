declare module 'virtual:tresc' { const tresc: unknown; export default tresc; }
declare module 'virtual:mapa' { const mapa: import('topojson-specification').Topology<{ powiaty: import('topojson-specification').GeometryCollection<{ t: string }> }>; export default mapa; }
declare const __PRZEGLADARKA__: boolean;
interface Window { gra?: { wywolaj(metoda: string, dane: unknown): Promise<{ ok: true; wynik: unknown } | { ok: false; blad: string }>; /** Zapisuje to, co jest w druku, jako PDF. Zwraca ścieżkę albo null, gdy gracz zrezygnował. */ pdf?(nazwa: string): Promise<string | null> } }
