import { createContext, useContext, useEffect, useState } from 'react';
import type { Widok } from '../../../engine/src/index.ts';
import type { OpisZapisu } from '../../wspolne/sesja.ts';
import { wolaj } from '../klient.ts';
import { Kropka, Okno } from '../czesci.tsx';
import { dataDluga } from '../format.ts';

interface Ustawienia { motyw: 'auto' | 'jasny' | 'ciemny'; kontrast: boolean; tekst: 90 | 100 | 115 | 130; ruch: boolean; /** Przy których głosowaniach gra pokazuje listę i pyta, czy iść do Sejmu. */ transmisje: 'wszystkie' | 'wazne' | 'nigdy'; /** Jak ogłaszany jest exit poll. */ noc: 'sztaby' | 'slupki' | 'bez'; dzwiek: boolean }
const DOMYSLNE: Ustawienia = { motyw: 'auto', kontrast: false, tekst: 100, ruch: true, transmisje: 'wazne', noc: 'sztaby', dzwiek: true };
export const KontekstUstawien = createContext<ReturnType<typeof uzyjUstawien>>([DOMYSLNE, () => {}]);
export const uzyjWspolnych = (): ReturnType<typeof uzyjUstawien> => useContext(KontekstUstawien);
export function uzyjUstawien(): [Ustawienia, (u: Partial<Ustawienia>) => void] {
  const [u, ustaw] = useState<Ustawienia>(() => { try { return { ...DOMYSLNE, ...(JSON.parse(localStorage.getItem('ustawienia') ?? '{}') as Partial<Ustawienia>) }; } catch { return DOMYSLNE; } });
  useEffect(() => {
    const h = document.documentElement;
    const ciemny = matchMedia('(prefers-color-scheme: dark)');
    const f = (): void => { h.dataset['motyw'] = u.motyw === 'auto' ? (ciemny.matches ? 'ciemny' : 'jasny') : u.motyw; };
    f();
    ciemny.addEventListener('change', f);
    h.dataset['kontrast'] = String(u.kontrast);
    h.dataset['ruch'] = String(u.ruch);
    h.dataset['dzwiek'] = String(u.dzwiek);
    h.style.fontSize = `${u.tekst}%`;
    localStorage.setItem('ustawienia', JSON.stringify(u));
    return () => ciemny.removeEventListener('change', f);
  }, [u]);
  return [u, (x) => ustaw({ ...u, ...x })];
}
export function PanelUstawien({ ustawienia: [u, zmien] }: { ustawienia: ReturnType<typeof uzyjUstawien> }) {
  return <div className="pola">
    <label>Wieczór wyborczy<select value={u.noc} onChange={(e) => zmien({ noc: e.target.value as Ustawienia['noc'] })}><option value="sztaby">Sztaby na żywo, wynik po wyniku</option><option value="slupki">Słupki z liderami</option><option value="bez">Od razu liczenie głosów</option></select></label>
    <label>Motyw<select value={u.motyw} onChange={(e) => zmien({ motyw: e.target.value as Ustawienia['motyw'] })}><option value="auto">Jak w systemie</option><option value="jasny">Jasny</option><option value="ciemny">Ciemny</option></select></label>
    <label>Wielkość tekstu<select value={u.tekst} onChange={(e) => zmien({ tekst: Number(e.target.value) as Ustawienia['tekst'] })}>{[90, 100, 115, 130].map((x) => <option key={x} value={x}>{x}%</option>)}</select></label>
    <label>Lista głosowań i pytanie o Sejm<select value={u.transmisje} onChange={(e) => zmien({ transmisje: e.target.value as Ustawienia['transmisje'] })}><option value="wazne">Gdy jest ważne głosowanie</option><option value="wszystkie">Przy każdym głosowaniu</option><option value="nigdy">Nie pytaj</option></select></label>
    <label className="tak"><input type="checkbox" checked={u.kontrast} onChange={(e) => zmien({ kontrast: e.target.checked })} />Wysoki kontrast</label>
    <label className="tak"><input type="checkbox" checked={u.ruch} onChange={(e) => zmien({ ruch: e.target.checked })} />Animacje</label>
    <label className="tak"><input type="checkbox" checked={u.dzwiek} onChange={(e) => zmien({ dzwiek: e.target.checked })} />Dźwięki (dżingiel, gwar sali, laska marszałkowska)</label>
  </div>;
}
export function ListaZapisow({ wczytaj }: { wczytaj: (v: Widok) => void }) {
  const [lista, ustaw] = useState<OpisZapisu[] | null>(null);
  const [blad, ustawBlad] = useState('');
  const [usuwany, ustawUsuwany] = useState<string | null>(null);
  const b = (e: Error): void => ustawBlad(e.message);
  useEffect(() => { wolaj('zapisy').then(ustaw, b); }, []);
  const pobierz = (z: OpisZapisu): void => { wolaj('doPliku', { id: z.id }).then((x) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([x], { type: 'text/plain' }));
    a.download = `PPGP ${z.partia} ${z.data}.ppgp`.replace(/[\\/:*?"<>|]/g, '');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, b); };
  const zPliku = (p: File | undefined): void => { if (p) p.text().then((dane) => wolaj('zPliku', { dane })).then((x) => wczytaj(x.widok), b); };
  if (!lista) return <p className="drobne">{blad || 'Sprawdzam zapisy…'}</p>;
  return <>{blad && <p className="zle" role="alert">{blad}</p>}
    {!lista.length ? <p className="drobne">Nie ma jeszcze zapisanych gier.</p> : <ul className="zapisy">{lista.map((z) => <li key={z.id}>
      <span><b><Kropka kolor={z.kolor} />{z.partia}</b><small>{z.nazwa} · {dataDluga(z.data)}{z.koniec ? ' · po wyborach' : ''}</small></span>
      <button type="button" onClick={() => { wolaj('wczytaj', { id: z.id }).then((x) => wczytaj(x.widok), b); }}>Wczytaj</button>
      <button type="button" className="cichy" onClick={() => pobierz(z)}>Do pliku</button>
      {usuwany === z.id ? <button type="button" className="zly" onClick={() => { wolaj('usunZapis', { id: z.id }).then((x) => { ustaw(x); ustawUsuwany(null); }, b); }}>Na pewno usuń</button> : <button type="button" className="cichy" onClick={() => ustawUsuwany(z.id)}>Usuń</button>}
    </li>)}</ul>}
    <label className="drobne z-pliku">Wczytaj grę z pliku: <input type="file" onChange={(e) => zPliku(e.target.files?.[0])} /></label></>;
}
export function MenuGry({ v, zamknij, wczytaj, wyjdz, ustawienia }: { v: Widok; zamknij: () => void; wczytaj: (v: Widok) => void; wyjdz: () => void; ustawienia: ReturnType<typeof uzyjUstawien> }) {
  const [nazwa, ustawNazwe] = useState(`${v.moja.skrot}, ${dataDluga(v.data)}`);
  const [stan, ustawStan] = useState('');
  const [wersja, ustawWersje] = useState(0);
  return <Okno tytul="Menu" zamknij={zamknij} szerokie>
    <h3>Zapisz grę</h3>
    <form className="wiersz" onSubmit={(e) => { e.preventDefault(); wolaj('zapisz', { nazwa }).then(() => { ustawStan('Zapisano.'); ustawWersje((x) => x + 1); }, (b: Error) => ustawStan(b.message)); }}>
      <input value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} maxLength={60} aria-label="Nazwa zapisu" /><button type="submit" className="glowny">Zapisz</button><span role="status">{stan}</span>
    </form>
    <p className="drobne">Gra zapisuje się też sama po każdej turze.</p>
    <h3>Zapisane gry</h3><ListaZapisow key={wersja} wczytaj={wczytaj} />
    <h3>Ustawienia</h3><PanelUstawien ustawienia={ustawienia} />
    <p className="przyciski"><button type="button" onClick={wyjdz}>Wyjdź do ekranu startowego</button><button type="button" className="glowny" onClick={zamknij}>Wróć do gry</button></p>
  </Okno>;
}
