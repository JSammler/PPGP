import type { ReactNode } from 'react';
import { Info, Karta, Kropka, Pasek, uzyjGry } from '../czesci.tsx';
import { dataKrotka, dziesiate } from '../format.ts';

const NIKT = '?';
/** Skąd dokąd idą wyborcy i kto zużywa zaufanie. */
export function Przeplywy() {
  const { v } = uzyjGry();
  const x = v.przeplywy;
  const poId = new Map(v.partie.map((p) => [p.id, p]));
  const kto = (id: string): ReactNode => (id === NIKT ? <span className="nikt">niezdecydowani</span> : <span className={id === v.gracz ? 'mocne' : ''}><Kropka kolor={poId.get(id)?.kolor ?? '#888'} />{poId.get(id)?.skrot ?? id}</span>);
  const nazwa = (id: string): string => (id === NIKT ? 'niezdecydowani' : poId.get(id)?.skrot ?? id);
  const maks = Math.max(0.5, ...x.strumienie.map((s) => s.ile));
  const moje = x.strumienie.filter((s) => s.skad === v.gracz || s.dokad === v.gracz);
  const suma = (l: typeof moje): number => l.reduce((a, s) => a + s.ile, 0);
  const [zysk, strata] = [suma(moje.filter((s) => s.dokad === v.gracz)), suma(moje.filter((s) => s.skad === v.gracz))];
  const partie = v.partie.filter((p) => !p.zbiorcza && p.wycofana === null && (p.sondaz >= 1 || p.id === v.gracz)).sort((a, b) => (x.zuzycie[b.id] ?? 0) - (x.zuzycie[a.id] ?? 0));
  const dataTygodnia = (t: number): string => dataKrotka(v.historia.find((h) => h.tydzien === t)?.data ?? v.data);
  return <div className="dwie">
    <Karta tytul="Niezdecydowani i przepływy" dodatek={<Info>Sondaże partii liczymy bez niezdecydowanych, więc razem z nimi suma przekracza 100%. Przepływy to szacunek z mniej więcej ostatniego półrocza, w punktach poparcia.</Info>}>
      <p className="niezdecydowani"><b>{dziesiate(x.niezdecydowani)}%</b> <span>pytanych nie wie, na kogo zagłosuje{x.niezdecydowani >= 16 ? '. To bardzo dużo: jest o kogo walczyć.' : x.niezdecydowani <= 8 ? '. To mało: prawie wszyscy już wybrali.' : '.'}</span></p>
      {x.skad.length > 0 && <p className="drobne">Odeszli i jeszcze nie wybrali: {x.skad.slice(0, 5).map((s, i) => <span key={s.partia}>{i ? ', ' : ''}{poId.get(s.partia)?.skrot ?? 'dawna partia'} {dziesiate(s.ile)} pkt</span>)}.</p>}
      {moje.length > 0 && <p>Do nas przyszło <b>{dziesiate(zysk)}</b> pkt, odeszło <b>{dziesiate(strata)}</b> pkt.</p>}
      {x.strumienie.length ? <ul className="strumienie">{x.strumienie.map((s) => <li key={`${s.skad}/${s.dokad}`} className={s.dokad === v.gracz ? 'zysk' : s.skad === v.gracz ? 'strata' : ''}><span>{kto(s.skad)} → {kto(s.dokad)}</span><Pasek ile={s.ile} max={maks} opis={`${nazwa(s.skad)} do ${nazwa(s.dokad)}: ${dziesiate(s.ile)} pkt`} /><b>{dziesiate(s.ile)}</b></li>)}</ul>
        : <p className="drobne">Na razie nikt nie zmienia partii na większą skalę. Pierwsze przepływy zobaczysz po kilku tygodniach.</p>}
    </Karta>
    <Karta tytul="Zużyte zaufanie" dodatek={<Info>Zużywają je afery, wpadki, zwroty programu, kłótnie i słabe rządy. Po przekroczeniu kreski ({x.prog}) wyborcy odchodzą co tydzień i nie wracają sami. Spokojne miesiące, nowy lider i rozliczenie błędów odbudowują zaufanie.</Info>}>
      <ul className="strumienie">{partie.map((p) => { const [z, o] = [x.zuzycie[p.id] ?? 0, x.odplyw[p.id]]; return <li key={p.id}><span>{kto(p.id)}{o && <small>odpływ od {dataTygodnia(o.od)}, wtedy {dziesiate(o.zPoparcia)}%</small>}</span><Pasek ile={z} znacznik={x.prog} kolor={z >= x.prog ? 'var(--zle)' : z >= 0.6 * x.prog ? 'var(--ryzyko)' : 'var(--akcent)'} opis={`${p.skrot}: zużyte zaufanie ${z} ze 100, odpływ od ${x.prog}`} /><b>{z}</b></li>; })}</ul>
      <p className="drobne">Kreska to początek odpływu. Osłabiona partia o podobnych poglądach to dla nas szansa, ale lepiej prowadzona partia odbiera wyborców także bez cudzego upadku.</p>
    </Karta>
  </div>;
}
