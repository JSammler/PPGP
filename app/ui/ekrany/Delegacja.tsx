import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dataKrotka, ile } from '../format.ts';

const POSLOWIE = ['europoseł', 'europosłowie', 'europosłów'] as const;
/** Nasi w Brukseli: jedno zadanie, reszta dzieje się sama i wraca w raporcie. */
export function Delegacja() {
  const { rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const x = uzyjDanych('delegacja');
  if (!x) return <Karta><p aria-busy>Wczytuję…</p></Karta>;
  const inni = <Karta tytul="Co robią inni"><ul>{x.inne.map((q) => <li key={q.partia}><Kropka kolor={partia(q.partia)?.kolor ?? '#888'} />{partia(q.partia)?.skrot}: {q.zadanie.toLowerCase()}</li>)}</ul></Karta>;
  if (!x.poslow) return <div className="dwie"><Karta tytul="Delegacja"><p>Nie mamy nikogo w Parlamencie Europejskim. Najbliższa szansa to następne wybory europejskie. Do tego czasu wpływ w Unii zbiera lider: dodaj Brukselę do jego tygodnia w zakładce Działania.</p></Karta>{inni}</div>;
  return <div className="dwie">
    <Karta tytul="Zadanie delegacji" dodatek={<Info>Siła delegacji zależy od liczby posłów i wpływu partii w Unii. Zadanie możesz zmienić w każdej chwili.</Info>}>
      <p>{ile(x.poslow, POSLOWIE)}, siła {x.sila.toLocaleString('pl-PL')}.</p>
      <div className="opcje">{x.zadania.map((z) => <button key={z.id} type="button" aria-pressed={z.id === x.zadanie} disabled={zajete} onClick={() => { if (z.id !== x.zadanie) void rob('zadanieDelegacji', { zadanie: z.id }); }}><b>{z.nazwa}</b><span>{z.opis}</span></button>)}</div>
      {x.zadanie === 'pieniadze' && <><p className="odstep">Do następnej dotacji:</p><Pasek ile={x.dotacja} opis={`Dotacja: ${x.dotacja}%`} /><p className="drobne">Przywiezione dotacje: {x.dotacje}. Trafiają najpierw na nasze budowy w miastach i województwach.</p></>}
    </Karta>
    <div className="kolumna"><Karta tytul="Raporty z Brukseli">{x.raport.length ? <ul className="wiesci stale">{x.raport.map((r, i) => <li key={i}><time>{dataKrotka(r.data)}</time><span>{r.tekst}</span></li>)}</ul> : <p className="drobne">Pierwszy raport przyjdzie za kilka tygodni.</p>}</Karta>
      {inni}</div>
  </div>;
}
