/** Komisja jako gra na punkty: skład przy stole, ruchy za wpływy, sprawozdawca i stan projektu. */
import { Czlowiek, Info, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii } from '../czesci.tsx';
import { dziesiate, ile, TYGODNIE, zeZnakiem } from '../format.ts';
import { dzialacz, Postac } from '../postac.tsx';

export function Komisja({ druk }: { druk: number }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const k = uzyjDanych('komisja', { druk });
  if (k === undefined) return <p aria-busy>Wczytuję…</p>;
  if (!k) return null;
  const miejsca = k.sklad.flatMap((x) => Array.from({ length: x.ile }, () => x.partia)).slice(0, 16);
  return <div className="komisja">
    <div className="stol-komisji" role="img" aria-label={`${k.komisja}: ${k.sklad.map((x) => `${partia(x.partia)?.skrot} ${x.ile}`).join(', ')}`}>
      <div className="za-stolem">{miejsca.map((p, i) => <Postac key={i} o={dzialacz(i, `${k.komisja}${p}`)} kolor={partia(p)?.kolor ?? '#888'} />)}</div><div className="blat"><b>{k.komisja}</b>{k.przewodniczy && <span>przewodniczy {partia(k.przewodniczy)?.skrot}</span>}</div></div>
    <p className="wiersz drobne">{k.sklad.map((x) => <span key={x.partia} className="pigulka"><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{partia(x.partia)?.skrot} {x.ile}</span>)}<span>Komisja kończy za {ile(Math.max(1, k.tygodni), TYGODNIE)}.</span></p>
    <div className="wplywy"><span><b>{dziesiate(k.punkty)}</b> z {k.maks} punktów wpływu <Info>Punkty przybywają co tydzień. Więcej dają miejsca w komisjach, ich przewodniczący i dobrzy posłowie. Mały klub też je zbiera, tylko wolniej.</Info></span><Pasek ile={k.punkty} max={k.maks} opis={`Punkty wpływu: ${dziesiate(k.punkty)} z ${k.maks}`} /><small>+{k.przyrost.toFixed(2).replace('.', ',')} na tydzień</small><span>Klimat wokół projektu: <b className={k.grunt > 0 ? 'dobrze' : k.grunt < 0 ? 'zle' : ''}>{k.grunt ? zeZnakiem(k.grunt, String) : 'obojętny'}</b></span></div>
    <div className="ruchy-komisji">{k.ruchy.map((r) => <button key={r.id} type="button" disabled={zajete || r.przeszkoda !== null} title={r.przeszkoda ?? undefined} onClick={() => void rob('ruchKomisji', { druk, ruch: r.id })}><b>{r.nazwa}<em>{r.koszt} pkt</em></b><span>{r.opis}</span>{r.przeszkoda && <span className="powod">{r.przeszkoda}</span>}</button>)}</div>
    {k.sprawozdawca && <p>Sprawozdawca: <Czlowiek id={k.sprawozdawca.id} nazwa={k.sprawozdawca.nazwa} partia={v.gracz} /> <small>(siła {k.sprawozdawca.sila})</small>. Jeśli ustawa przejdzie, zyska nazwisko i pozycję w partii.</p>}
    {k.chetni.length > 0 && <div><p><b>Kto poprowadzi ustawę?</b> <span className="drobne">Dobry sprawozdawca przekonuje wahających się, a po uchwaleniu staje się znany.</span></p><p className="wiersz">{k.chetni.map((o) => <button key={o.id} type="button" className="maly" disabled={zajete} onClick={() => void rob('sprawozdawca', { druk, osoba: o.id })}>{o.nazwa} <small>{o.sila}</small></button>)}</p></div>}
    {k.dziennik.length > 0 && <ul className="drobne">{k.dziennik.slice(-4).map((x, i) => <li key={i}>{x.tekst}</li>)}</ul>}
  </div>;
}
