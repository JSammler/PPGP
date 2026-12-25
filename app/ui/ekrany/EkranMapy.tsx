import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Wynik } from '../../wspolne/sesja.ts';
import { wolaj } from '../klient.ts';
import { Karta, Kropka, Tabela, uzyjGry } from '../czesci.tsx';
import { dziesiate, mala, procent } from '../format.ts';
import { Mapa, odcien, Skala } from '../Mapa.tsx';

export function EkranMapy() {
  const { v, sl } = uzyjGry();
  const [m, ustawM] = useState<Wynik<'mapa'> | null>(null);
  const [tryb, ustawTryb] = useState('prowadzi');
  const [wybrana, ustawWybrana] = useState<string | null>(null);
  useEffect(() => { void wolaj('mapa').then(ustawM); }, [v]);
  const partie = v.partie.filter((p) => !p.zbiorcza && p.wycofana === null).sort((a, b) => b.sondaz - a.sondaz);
  const poId = useMemo(() => new Map(v.partie.map((p) => [p.id, p])), [v]);
  const [rodzaj, id] = tryb.split(':') as [string, string?];
  const kolumna = id ? (m?.partie.indexOf(id) ?? -1) : -1;
  const zakres = useMemo(() => {
    if (rodzaj !== 'partia' || !m || kolumna < 0) return [0, 1] as const;
    const x = m.udzialy.map((r) => r[kolumna]!).sort((a, b) => a - b);
    return [x[Math.floor(x.length * 0.02)]!, x[Math.floor(x.length * 0.98)]!] as const;
  }, [m, kolumna, rodzaj]);
  const wojNr = useMemo(() => new Map(sl.wojewodztwa.map((w, i) => [w.id, i])), [sl]);
  const problem = rodzaj === 'problem' ? v.spoleczenstwo.problemy.find((p) => p.id === id) : undefined;
  const prowadzi = useCallback((i: number): number => { const r = m!.udzialy[i]!; return r.indexOf(Math.max(...r)); }, [m]);
  const kolor = useCallback((i: number): string => {
    if (!m) return 'var(--skala-od)';
    if (problem) return odcien((problem.regiony[wojNr.get(sl.jednostki[i]!.woj) ?? 0]! - Math.min(...problem.regiony)) / Math.max(1, Math.max(...problem.regiony) - Math.min(...problem.regiony)));
    if (rodzaj === 'partia' && kolumna >= 0) return odcien((m.udzialy[i]![kolumna]! - zakres[0]) / Math.max(0.001, zakres[1] - zakres[0]));
    return poId.get(m.partie[prowadzi(i)]!)!.kolor;
  }, [m, problem, rodzaj, kolumna, zakres, wojNr, sl, poId, prowadzi]);
  const opis = useCallback((i: number) => {
    const j = sl.jednostki[i]!;
    if (problem) { const w = wojNr.get(j.woj)!; return { tytul: sl.wojewodztwa[w]!.nazwa, wiersze: [[mala(problem.nazwa), String(problem.regiony[w])]] as [string, string][] }; }
    const r = m?.udzialy[i] ?? [];
    return { tytul: j.nazwa, wiersze: r.map((u, p) => [poId.get(m!.partie[p]!)!.skrot, 100 * u] as const).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, u]) => [n, procent(u)] as [string, string]) };
  }, [m, problem, sl, wojNr, poId]);
  const wi = sl.jednostki.findIndex((j) => j.id === wybrana);
  const liderzy = useMemo(() => { const c = new Map<string, number>(); if (m) sl.jednostki.forEach((_, i) => { const p = m.partie[prowadzi(i)]!; c.set(p, (c.get(p) ?? 0) + 1); }); return [...c].sort((a, b) => b[1] - a[1]); }, [m, sl, prowadzi]);
  return <><h1>Mapa</h1>
    <div className="filtry"><label>Co pokazać<select value={tryb} onChange={(e) => ustawTryb(e.target.value)}><option value="prowadzi">Kto prowadzi</option><optgroup label="Poparcie partii">{partie.map((p) => <option key={p.id} value={`partia:${p.id}`}>{p.nazwa}</option>)}</optgroup><optgroup label="Problemy">{v.spoleczenstwo.problemy.map((p) => <option key={p.id} value={`problem:${p.id}`}>{p.nazwa}</option>)}</optgroup></select></label>
      <label>Powiat<select value={wybrana ?? ''} onChange={(e) => ustawWybrana(e.target.value || null)}><option value="">Kliknij na mapie albo wybierz</option>{[...sl.jednostki].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')).map((j) => <option key={j.id} value={j.id}>{j.nazwa}</option>)}</select></label></div>
    <div className="z-boku">
      <Karta><Mapa nazwa={`Mapa powiatów: ${problem ? problem.nazwa : rodzaj === 'partia' ? `poparcie, ${poId.get(id!)?.nazwa}` : 'kto prowadzi'}. Dane dla wybranego powiatu są w tabeli obok.`} jednostki={sl.jednostki} kolor={kolor} opis={opis} wybrana={wybrana} wybierz={ustawWybrana} />
        {rodzaj === 'prowadzi' ? <ul className="legenda">{liderzy.map(([p, n]) => <li key={p}><Kropka kolor={poId.get(p)!.kolor} />{poId.get(p)!.skrot} <span className="drobne">prowadzi w {n}</span></li>)}</ul> : problem ? <Skala od={`najlepiej: ${Math.min(...problem.regiony)}`} do={`najgorzej: ${Math.max(...problem.regiony)}`} /> : <Skala od={procent(100 * zakres[0])} do={procent(100 * zakres[1])} />}
      </Karta>
      <div className="kolumna boczna">
        <Karta tytul={wi >= 0 ? sl.jednostki[wi]!.nazwa : 'Szacunek, nie pomiar'}>
          {wi >= 0 && m ? <Tabela opis={`Szacowane poparcie: ${sl.jednostki[wi]!.nazwa}`} glowka={['Partia', 'Poparcie']} wiersze={m.partie.map((p, i) => [poId.get(p)!.nazwa, m.udzialy[wi]![i]!] as const).sort((a, b) => b[1] - a[1]).map(([n, u]) => [n, `${dziesiate(100 * u)}%`])} /> : <p>Nikt nie robi sondaży w każdym powiecie. Mapa rozkłada krajową średnią sondaży według tego, jak powiaty głosowały dotąd, więc lokalnych niespodzianek nie pokaże.</p>}
          {wi >= 0 && <p className="drobne">{sl.okregi[sl.jednostki[wi]!.okreg]?.nazwa}. Szacunek z krajowych sondaży i dotychczasowych wyników.</p>}
        </Karta>
      </div>
    </div></>;
}
