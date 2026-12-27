import { useState } from 'react';
import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataDluga, dataKrotka, ile, TYGODNIE } from '../format.ts';

/** Duże inwestycje w terenie: nasze, cudze i te, których wstęgi już przecięto. */
export function Budowy() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const x = uzyjDanych('projekty');
  const [miejsce, ustawMiejsce] = useState('');
  if (!x) return <Karta><p aria-busy>Wczytuję…</p></Karta>;
  const nasze = x.trwa.filter((p) => p.partia === v.gracz);
  const cudze = x.trwa.filter((p) => p.partia !== v.gracz).sort((a, b) => b.postep - a.postep);
  const m = x.moje.find((q) => q.id === miejsce);
  const lata = (t: number): string => (t < 50 ? `ok. ${Math.round(t / 4.3)} mies.` : `ok. ${(t / 52).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} roku`);
  return <><p className="wstep">Miasta i województwa budują tramwaje, szpitale i mieszkania. Miejscowi zaczynają sami, także nasi. Wstęgę przecina ten, kto rządzi w dniu otwarcia, więc cudzy projekt może się okazać prezentem.</p>
    <div className="dwie">
      <Karta tytul={`Nasze budowy (${nasze.length})`} dodatek={<Info>Tempo zależy od kompetencji gospodarza i Waszej opieki. Dotacja z Unii zmniejsza dług i ryzyko opóźnień. Kosztuje {x.kosztDotacji} punktów wpływu, macie {x.wplyw}.</Info>}>
        {nasze.length ? <ul className="budowy">{nasze.map((p) => <li key={p.nr}><div><b>{p.nazwa}</b><small>{p.miejsce}{p.szef ? `, ${p.szef}` : ''}{p.zaczela !== v.gracz ? ` · zaczęła ją partia ${partia(p.zaczela)?.skrot ?? 'dawna'}` : ''}</small></div><Pasek ile={p.postep} opis={`${p.nazwa}: ${p.postep}%`} /><p className="drobne">{p.postep}%{p.zostalo ? `, zostało ${lata(p.zostalo)}` : ', prace stoją'}{p.opoznienie ? ` · opóźnienie ${ile(p.opoznienie, TYGODNIE)}` : ''}{p.unia ? ' · z pieniędzmi z Unii ⭐' : ''}</p>{!p.unia && <button type="button" className="maly" disabled={zajete || x.wplyw < x.kosztDotacji} title={x.wplyw < x.kosztDotacji ? `Potrzeba ${x.kosztDotacji} punktów wpływu w Unii` : undefined} onClick={() => void rob('dotacja', { nr: p.nr })}>Załatw dotację z Unii</button>}</li>)}</ul> : <p className="drobne">Nic teraz nie budujemy.{x.moje.length ? ' Wybierz miejsce i zacznij.' : ' Najpierw trzeba wygrać w jakimś mieście, powiecie albo województwie.'}</p>}
      </Karta>
      <Karta tytul="Zacznij budowę" dodatek={<Info>Koszt to część rocznych dochodów miejsca. Rozkłada się na cały czas budowy i zwiększa dług. Centrala dopilnuje najwyżej {x.maks} budów naraz.</Info>}>
        {x.moje.length ? <><label className="blok">Gdzie: <select value={miejsce} onChange={(e) => ustawMiejsce(e.target.value)}><option value="">Wybierz miejsce</option>{x.moje.map((q) => <option key={q.id} value={q.id}>{q.nazwa} (dług {q.dlug}%)</option>)}</select></label>
          {m && <div className="opcje odstep">{x.wzory.flatMap((z) => { const q = m.wzory.find((r) => r.id === z.id); return q ? [<button key={z.id} type="button" disabled={zajete || q.przeszkoda !== null} onClick={() => void rob('inwestycja', { miejsce: m.id, wzor: z.id }).then((o) => { if (o.ok) ustawMiejsce(''); })}><b>{z.nazwa}</b><span>{z.opis}</span><small>{q.przeszkoda ?? `Koszt: ${z.dlug}% rocznych dochodów, ${lata(z.tygodni)}`}</small></button>] : []; })}</div>}</> : <p className="drobne">Nie mamy wolnego miejsca pod budowę. Możesz za to zabrać głos w sprawie cudzych.</p>}
      </Karta>
    </div>
    <div className="dwie">
      <Karta tytul={`Budują inni (${cudze.length})`} dodatek={<Info>Nie rządzisz, ale możesz mieć zdanie. Kto poparł, dostaje część zasługi w dniu otwarcia. Kto krytykował, zyskuje przy opóźnieniu, a traci przy otwarciu w terminie. Kosztuje dzień lidera, najwyżej cztery budowy naraz.</Info>}><ul className="budowy krotkie">{cudze.map((p) => { const q = p.partia ? partia(p.partia) : undefined; return <li key={p.nr}><div><b>{p.miejsce}</b><small><Kropka kolor={q?.kolor ?? '#888'} />{q?.skrot ?? 'komisarz'} · {p.nazwa.toLowerCase()}</small></div><Pasek ile={p.postep} kolor={q?.kolor ?? '#888'} opis={`${p.nazwa}: ${p.postep}%`} /><span className="wiersz">{p.nasz ? <small>{p.nasz === 'za' ? 'Popieramy' : 'Krytykujemy'}{p.opoznienie ? ` · ${p.opoznienie} tyg. opóźnienia` : ''}</small> : (['za', 'przeciw'] as const).map((g) => <button key={g} type="button" className="maly" aria-label={`${p.miejsce}, ${p.nazwa}: ${g === 'za' ? 'poprzyj' : 'krytykuj'}`} disabled={zajete || v.moja.dni < 1} onClick={() => void rob('glosBudowa', { nr: p.nr, glos: g })}>{g === 'za' ? 'Poprzyj' : 'Krytykuj'}</button>)}</span></li>; })}{!cudze.length && <li className="drobne">Nikt teraz nie buduje.</li>}</ul></Karta>
      <Karta tytul="Przecięte wstęgi">{x.gotowe.length ? <ul className="wiesci stale">{x.gotowe.map((p) => <li key={p.nr}><time>{dataKrotka(p.koniec!)}</time><span><b>{p.miejsce}</b>: {p.nazwa.toLowerCase()} <small>({partia(p.partia ?? '')?.skrot ?? 'komisarz'}{p.opoznienie ? `, ${p.opoznienie} tyg. po terminie` : ''})</small></span></li>)}</ul> : <p className="drobne">Pierwsze otwarcia za kilka miesięcy. Gra trwa od {dataDluga(v.historia[0]?.data ?? v.data)}.</p>}</Karta>
    </div></>;
}
