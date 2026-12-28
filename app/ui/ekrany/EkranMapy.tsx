import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Wynik } from '../../wspolne/sesja.ts';
import { wolaj } from '../klient.ts';
import { Karta, Kropka, Tabela, uzyjDanych, uzyjGry, Zakladki } from '../czesci.tsx';
import { dziesiate, mala, procent, zeZnakiem } from '../format.ts';
import { Mapa, odcien, Skala, srodek } from '../Mapa.tsx';

/** To, co dzieje się w terenie: budowy, bastion, kryzys i trasa lidera. */
function Zywa() {
  const { v } = uzyjGry();
  const z = v.mapaZywa;
  const [lx, ly] = srodek(z.lider);
  return <g className="zywa" aria-hidden>
    {z.kryzys?.regiony.map((r) => { const [x, y] = srodek(r); return <g key={r} transform={`translate(${x} ${y})`} className="kryzys"><circle r="22" /><text y="6" textAnchor="middle">!</text></g>; })}
    {z.bastion && (() => { const [x, y] = srodek(z.bastion); return <g transform={`translate(${x} ${y})`} className="bastion-znak"><path d="M-10-9h4v4h4v-4h4v4h4v-4h4V9h-20z" fill={v.moja.kolor} /></g>; })()}
    {z.budowy.map((b) => { const [x, y] = srodek(b.miejsce); return <g key={b.nr} transform={`translate(${x} ${y})`} className="budowa-znak"><circle r="7" /><path d={b.postep >= 99 ? 'M0-7A7 7 0 1 1-.01-7' : `M0-7A7 7 0 ${b.postep > 50 ? 1 : 0} 1 ${(7 * Math.sin((b.postep * Math.PI) / 50)).toFixed(2)} ${(-7 * Math.cos((b.postep * Math.PI) / 50)).toFixed(2)}`} /><path className="dzwig" d="M-2 4V-4H4M3-4v3" /></g>; })}
    <g transform={`translate(${lx + 12} ${ly - 12})`} className="autobus"><rect x="-9" y="-6" width="18" height="10" rx="2" fill={v.moja.kolor} /><path d="M-7-4h3v3h-3zM-2-4h3v3h-3zM3-4h4v3H3z" fill="#fff" /><circle cx="-5" cy="5" r="2" /><circle cx="5" cy="5" r="2" /></g></g>;
}
/** Wędrówka głosów między dwoma wyborami, województwo po województwie. */
function Wedrowka() {
  const { v, sl } = uzyjGry();
  const partia = new Map(v.partie.map((p) => [p.id, p]));
  const d = uzyjDanych('wedrowka', {});
  const [woj, ustaw] = useState<string | null>(null);
  if (d === undefined) return <p aria-busy>Liczymy głosy…</p>;
  if (!d) return <Karta tytul="Wędrówka głosów"><p>Do porównania trzeba dwóch wyborów tego samego rodzaju. Ta mapa ożyje po kolejnych wyborach do Sejmu.</p></Karta>;
  const r = d.regiony.find((x) => x.id === woj) ?? d.regiony[0]!;
  const zwyciezca = new Map(d.regiony.map((x) => [x.id, x.zmiany[0]]));
  return <div className="z-boku"><Karta tytul={`Kto zyskał najwięcej: ${d.dataPrzed.slice(0, 4)} → ${d.data.slice(0, 4)}`}>
    <Mapa nazwa="Partia z największym przyrostem w województwie. Liczby są w tabeli obok." jednostki={sl.jednostki} kolor={(i) => partia.get(zwyciezca.get(sl.jednostki[i]!.woj)?.partia ?? '')?.kolor ?? 'var(--tlo-2)'} opis={(i) => { const x = d.regiony.find((q) => q.id === sl.jednostki[i]!.woj)!; return { tytul: x.nazwa, wiersze: [...x.zmiany.slice(0, 2), ...x.zmiany.slice(-2)].map((q) => [partia.get(q.partia)?.skrot ?? '', `${zeZnakiem(q.zmiana)} pkt`] as [string, string]) }; }} wybierz={(id) => ustaw(sl.jednostki.find((j) => j.id === id)!.woj)}
      nakladka={<g className="przyrosty" aria-hidden>{d.regiony.map((x) => { const [a, b] = srodek(x.id); const q = x.zmiany[0]; return q && <text key={x.id} x={a} y={b} textAnchor="middle">{zeZnakiem(q.zmiana)}</text>; })}</g>} />
    <p className="drobne">Kliknij województwo, żeby zobaczyć, skąd przyszły głosy.</p></Karta>
    <Karta tytul={r.nazwa}><label className="pole">Województwo<select value={r.id} onChange={(e) => ustaw(e.target.value)}>{d.regiony.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
      <ul className="strzalki" key={r.id}>{r.strzalki.map((s) => <li key={s.skad + s.dokad}><b><Kropka kolor={partia.get(s.skad)?.kolor ?? '#888'} />{partia.get(s.skad)?.skrot}</b><span className="potok" style={{ ['--od' as string]: partia.get(s.skad)?.kolor, ['--do' as string]: partia.get(s.dokad)?.kolor, height: `${Math.min(18, 4 + 3 * s.ile)}px` }} aria-hidden /><b><Kropka kolor={partia.get(s.dokad)?.kolor ?? '#888'} />{partia.get(s.dokad)?.skrot}</b><small>{dziesiate(s.ile)} pkt</small></li>)}</ul>{!r.strzalki.length && <p className="drobne">Tu prawie nikt nie zmienił zdania.</p>}
      <Tabela opis={`Zmiany: ${r.nazwa}`} glowka={['Partia', 'Teraz', 'Zmiana']} wiersze={r.zmiany.map((z) => [partia.get(z.partia)?.nazwa ?? z.partia, `${dziesiate(z.teraz)}%`, zeZnakiem(z.zmiana)])} />
      <p className="drobne">Strzałki to szacunek: ile ubyło jednym i przybyło drugim. Nikt nie wie, jak głosowała każda osoba.</p></Karta></div>;
}
export function EkranMapy() {
  const [z, ustawZ] = useState('mapa');
  return <><h1>Mapa</h1><Zakladki lista={[['mapa', 'Poparcie i problemy'], ['wedrowka', 'Wędrówka głosów']]} wybrana={z} wybierz={ustawZ} />{z === 'mapa' ? <MapaKraju /> : <Wedrowka />}</>;
}
function MapaKraju() {
  const { v, sl } = uzyjGry();
  const [m, ustawM] = useState<Wynik<'mapa'> | null>(null);
  const [tryb, ustawTryb] = useState('prowadzi');
  const [wybrana, ustawWybrana] = useState<string | null>(null);
  const [zywa, ustawZywa] = useState(true);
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
  return <>
    <div className="filtry"><label>Co pokazać<select value={tryb} onChange={(e) => ustawTryb(e.target.value)}><option value="prowadzi">Kto prowadzi</option><optgroup label="Poparcie partii">{partie.map((p) => <option key={p.id} value={`partia:${p.id}`}>{p.nazwa}</option>)}</optgroup><optgroup label="Problemy">{v.spoleczenstwo.problemy.map((p) => <option key={p.id} value={`problem:${p.id}`}>{p.nazwa}</option>)}</optgroup></select></label>
      <label>Powiat<select value={wybrana ?? ''} onChange={(e) => ustawWybrana(e.target.value || null)}><option value="">Kliknij na mapie albo wybierz</option>{[...sl.jednostki].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')).map((j) => <option key={j.id} value={j.id}>{j.nazwa}</option>)}</select></label><label className="tak"><input type="checkbox" checked={zywa} onChange={(e) => ustawZywa(e.target.checked)} />Budowy, kryzysy, bastion i lider</label></div>
    <div className="z-boku">
      <Karta><Mapa nazwa={`Mapa powiatów: ${problem ? problem.nazwa : rodzaj === 'partia' ? `poparcie, ${poId.get(id!)?.nazwa}` : 'kto prowadzi'}. Dane dla wybranego powiatu są w tabeli obok.`} jednostki={sl.jednostki} kolor={kolor} opis={opis} wybrana={wybrana} wybierz={ustawWybrana} nakladka={zywa ? <Zywa /> : undefined} />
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
