import { Info, Karta, Wskazowki, uzyjGry, uzyjPartii, Kropka } from '../czesci.tsx';
import { Wklady } from '../wykresy.tsx';
import { dataDluga, dataKrotka, DNI, ile, liczba, mala, PRZYCZYNA, PRZYCZYNA_OPIS, setne, TYGODNIE, zeZnakiem } from '../format.ts';

export function Wydarzenia() {
  const { v, rob, zajete, decyzje, idz } = uzyjGry();
  const partia = uzyjPartii();
  return <>
    {decyzje.map((d, i) => <Karta key={`d${i}`} tytul={d.tytul} klasa="rozstrzygniete"><p className="drobne">Twoja decyzja: {d.wybor}</p><p>{d.opis}</p></Karta>)}
    {v.sprawy.map((w) => <Karta key={w.klucz} tytul={w.tytul} klasa="wydarzenie" dodatek={<span className="termin">{w.typ === 'glosowanie' || w.typ === 'dlug' ? 'Sejm' : w.typ === 'posel' ? 'klub' : 'rząd i parlament'} · {w.tygodni <= 1 ? 'ostatni tydzień na decyzję' : `${ile(w.tygodni, TYGODNIE)} na decyzję`}</span>}>
      <p>{w.tekst}</p>
      <div className="opcje">{w.opcje.map((o) => <button type="button" key={o.id} disabled={zajete} onClick={() => { void rob('sprawa', { klucz: w.klucz, opcja: o.id }).then((x) => { if (x.ok && w.typ === 'misja' && o.id === 'sam') idz('rzad'); }); }}><b>{o.tekst}</b><span>{o.opis}</span></button>)}</div>
    </Karta>)}
    {v.oferty.map((o) => { const p = partia(o.od)!; return <Karta key={o.od} tytul={`${p.nazwa} proponuje ${o.forma === 'lista' ? 'wspólną listę' : 'koalicję wyborczą'}`} klasa="wydarzenie" dodatek={<span className="termin">{ile(o.tygodni, TYGODNIE)} na odpowiedź</span>}>
      <p>{p.nazwa} ma w sondażach {p.sondaz.toLocaleString('pl-PL')}%. {o.forma === 'lista' ? `Kandydaci obu partii wystartują z listy silniejszego partnera. Próg to ${v.prog.komitet}%.` : `Koalicja zachowuje obie nazwy, ale jej próg to ${v.prog.koalicja}%.`} Część wyborców obu partii takiego układu nie zaakceptuje.</p>
      <div className="opcje"><button type="button" disabled={zajete} onClick={() => void rob('oferta', { od: o.od, przyjmij: true })}><b>Zgadzamy się</b></button><button type="button" disabled={zajete} onClick={() => void rob('oferta', { od: o.od, przyjmij: false })}><b>Odmawiamy</b></button></div>
    </Karta>; })}
    {v.wydarzenia.map((w) => <Karta key={w.klucz} tytul={w.tytul} klasa="wydarzenie" dodatek={<span className="termin">{w.kategoria} · {w.termin <= 1 ? 'ostatni tydzień na decyzję' : `${ile(w.termin, TYGODNIE)} na decyzję`}</span>}>
      <p>{w.tekst}</p>
      <div className="opcje">{w.opcje.map((o, i) => <button type="button" key={i} disabled={zajete} onClick={() => void rob('decyzja', { klucz: w.klucz, opcja: i })}><b>{o.tekst}</b><span>{o.ryzyko}</span><Wskazowki lista={o.skutki} /></button>)}</div>
    </Karta>)}
  </>;
}

/** Najbliższe zadania i terminy, wyliczone ze stanu partii i kalendarza. */
function Zadania() {
  const { v, idz } = uzyjGry();
  const m = v.moja;
  const w = v.wybory;
  const z: { tekst: string; ekran?: 'dzialania' | 'partia' | 'partie' | 'rzad'; pilne?: boolean }[] = [];
  if (!m.zarejestrowana) z.push(m.rejestracja.tygodniDoDecyzji === null ? { tekst: `Rejestracja partii: ${liczba(m.rejestracja.podpisy)} z ${liczba(m.rejestracja.potrzeba)} podpisów.`, ekran: 'dzialania', pilne: true } : { tekst: `Sąd rozpatruje wniosek o rejestrację, jeszcze ok. ${ile(m.rejestracja.tygodniDoDecyzji, TYGODNIE)}.` });
  if (w.data && v.faza === 'kampania') {
    const gotowe = m.listy.okregi.filter((o) => o.podpisy >= m.listy.potrzeba).length;
    if (!w.komitety.length) {
      z.push({ tekst: `Do ${dataDluga(w.terminKomitetu!)}: zgłoszenie komitetu i wspólnych list.`, ekran: 'partie' });
      z.push({ tekst: `Do ${dataDluga(w.terminList!)}: podpisy pod listami. Komplet w ${gotowe} z ${m.listy.okregi.length} okręgów.`, ekran: 'partia', pilne: gotowe < m.listy.okregi.length });
    } else if (w.niezarejestrowane.includes(v.gracz)) z.push({ tekst: 'Twoja lista nie została zarejestrowana. Nie wystartujesz w tych wyborach.', pilne: true });
    z.push({ tekst: `${dataDluga(w.data)}: wybory (${ile(w.dni!, DNI)}).` });
  } else if (v.faza === 'przed') z.push({ tekst: `Kadencja trwa do ${dataDluga(v.koniecKadencji)}. Data wyborów będzie znana ok. trzy miesiące wcześniej.` });
  if (v.tworzeRzad) z.push({ tekst: 'Tworzysz rząd. Zbierz koalicję.', ekran: 'rzad', pilne: true });
  if (m.kasa < 0) z.push({ tekst: 'Kasa jest pusta. Partia zwalnia ludzi i traci struktury.', ekran: 'partia', pilne: true });
  if (v.rzad.mozliwe.some((x) => x.przeszkoda === null)) z.push({ tekst: 'Rząd może uruchomić nowy program.', ekran: 'rzad' });
  return <Karta tytul="Terminy i zadania"><ul className="zadania">{z.map((x) => <li key={x.tekst} className={x.pilne ? 'pilne' : ''}>{x.pilne && <span aria-label="Pilne">!</span>}{x.ekran ? <button type="button" className="lacze" onClick={() => idz(x.ekran!)}>{x.tekst}</button> : x.tekst}</li>)}</ul></Karta>;
}
export function DlaczegoZmiana() {
  const { v } = uzyjGry();
  const x = v.moja.wyjasnienie.filter((y) => y.przyczyna !== 'ukryte' && Math.abs(y.punkty) >= 0.01).slice(0, 7);
  return <Karta tytul="Co ruszyło Twoim poparciem" dodatek={<Info>Szacunek analityków dla ostatniego tygodnia, w punktach procentowych. Pokazuje, skąd wzięła się zmiana, a nie ile dokładnie masz wyborców: tego nie wie nikt.</Info>}>
    {x.length ? <Wklady dane={x.map((y) => ({ nazwa: PRZYCZYNA[y.przyczyna] ?? y.przyczyna, ile: y.punkty, tekst: zeZnakiem(y.punkty, setne), dymek: PRZYCZYNA_OPIS[y.przyczyna] ?? '' }))} /> : <p className="drobne">{v.tydzien ? 'W ostatnim tygodniu prawie nic się nie zmieniło.' : 'Pierwsza analiza pojawi się po pierwszym tygodniu.'}</p>}
  </Karta>;
}
export function Pulpit() {
  const { v, sl, idz } = uzyjGry();
  const partie = [...v.partie].filter((p) => !p.zbiorcza && p.wycofana === null).sort((a, b) => b.sondaz - a.sondaz);
  const temat = v.spoleczenstwo.problemy.find((p) => p.id === v.media.temat);
  const spokojnie = !v.wydarzenia.length && !v.sprawy.length && !v.oferty.length;
  return <div className="pulpit"><h1 className="ukryte">Pulpit</h1>
    <div className="kolumna">
      <Wydarzenia />
      {spokojnie && <Karta tytul={v.faza === 'po' ? 'Wyniki są znane' : 'Nic nie czeka na decyzję'}><p>{v.faza === 'po' ? 'Wyniki znajdziesz w wieczorze wyborczym. Przycisk „Nowa kadencja” przenosi do pierwszego posiedzenia Sejmu.' : 'Sztab pracuje według stałego planu. Możesz zająć się projektami w Sejmie, rozmowami albo przewinąć czas do następnej sprawy.'}</p>{v.faza !== 'po' && <p className="przyciski"><button type="button" onClick={() => idz('parlament')}>Sejm i Senat</button><button type="button" onClick={() => idz('dzialania')}>Działania</button></p>}</Karta>}
      <Karta tytul="Przegląd prasy" dodatek={temat && <span className="drobne">Temat tygodnia: <b>{mala(temat.nazwa)}</b></span>}>
        <ul className="prasa">{v.media.naglowki.filter((n) => n.partia).slice(0, 5).map((n, i) => <li key={i}><q>{n.tekst}</q><small>{sl.media.find((m) => m.id === n.medium)?.nazwa}</small></li>)}</ul>
        <button type="button" className="lacze" onClick={() => idz('media')}>Wszystkie tytuły</button>
      </Karta>
      <Karta tytul="Ostatnio"><ul className="kronika-krotka">{v.kronika.slice(-6).reverse().map((k, i) => <li key={i}><time>{dataKrotka(k.data)}</time><span>{k.tekst}</span></li>)}</ul></Karta>
    </div>
    <div className="kolumna boczna">
      <Zadania />
      <DlaczegoZmiana />
      <Karta tytul="Średnia sondaży" dodatek={<button type="button" className="lacze" onClick={() => idz('sondaze')}>Szczegóły</button>}>
        <table className="tabela-sondazy"><caption className="ukryte">Średnia sondaży i zmiana w cztery tygodnie</caption><tbody>{partie.map((p) => <tr key={p.id} className={p.id === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={p.kolor} />{p.skrot}</th><td><span className="mini"><i style={{ width: `${Math.min(100, p.sondaz * 2.5)}%`, background: p.kolor }} /></span></td><td className="l">{p.sondaz.toFixed(1).replace('.', ',')}%</td><td className="l drobne">{p.zmiana ? zeZnakiem(p.zmiana) : '0'}</td></tr>)}</tbody></table>
      </Karta>
    </div>
  </div>;
}
