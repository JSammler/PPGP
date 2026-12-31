import { useCallback, useMemo, useState } from 'react';
import type { WidokJednostki, WidokSamorzadu } from '../../../engine/src/index.ts';
import { Info, Karta, Kropka, Liczba, Stan, Tabela, uzyjDanych, uzyjGry, uzyjPartii, uzyjStron, Zakladki } from '../czesci.tsx';
import { dataDluga, dziesiate, ile, liczba, MANDATY, procent, TYGODNIE, zeZnakiem, zl } from '../format.ts';
import { Budowy } from './Budowy.tsx';
import { Mapa, odcien, Skala } from '../Mapa.tsx';
import { Sala } from '../wykresy.tsx';

type Rodzaj = 'region' | 'powiat' | 'miasto';
const TERMIN: Record<string, string> = { odwolanie: 'głosowanie nad odwołaniem', referendum: 'referendum', szef: 'przedterminowe wybory', 'druga-tura': 'druga tura', rada: 'wybory do rady' };
const mld = (mln: number): string => (mln >= 1000 ? `${dziesiate(mln / 1000)} mld zł` : `${liczba(mln)} mln zł`);
const stanOceny = (x: number): string => (x >= 60 ? 'dobra' : x >= 52 ? 'raczej dobra' : x > 47 ? 'przeciętna' : x > 40 ? 'słaba' : 'zła');

export function Jednostka({ id, w, czesc }: { id: string; w: WidokSamorzadu; /** Bez wyboru widać wszystko. */ czesc?: 'rada' | 'urzad' }) {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const j: WidokJednostki | undefined = uzyjDanych('samorzadJednostka', { id });
  if (!j) return <Karta><p aria-busy>Wczytuję…</p></Karta>;
  const strona = uzyjStron();
  const skrot = (p: string): string => partia(p)?.skrot ?? p;
  const razem = j.sklad.reduce((a, x) => a + x.ile, 0);
  const rzadza = j.sklad.filter((x) => x.rzadzi).reduce((a, x) => a + x.ile, 0);
  const blokada = zajete || v.faza === 'po';
  const k = j.kierunki.find((x) => x.id === j.kierunek)!;
  const miejsce = j.rada[0]!.toUpperCase() + j.rada.slice(1);
  return <div className="kolumna boczna">
    {czesc !== 'rada' && <Karta tytul={j.nazwa} dodatek={<span className="drobne">{liczba(j.ludnosc)} mieszkańców</span>}>
      {j.szef ? <p><Kropka kolor={partia(j.szef.partia)?.kolor ?? '#888'} /><b>{j.funkcja}</b>: {j.szef.osoba ? <button type="button" className="lacze" onClick={() => osoba(j.szef!.osoba!)}>{j.szef.nazwa}</button> : j.szef.nazwa}, {j.szef.wiek} l. ({skrot(j.szef.partia)}){j.szef.ostatniaKadencja && <span className="drobne"> Ostatnia kadencja: prawo pozwala na dwie.</span>}</p> : <p className="zle">Urząd pusty. Miastem kieruje komisarz wyznaczony przez rząd.</p>}
      {j.termin && <p className="wyroznione">{dataDluga(j.termin.data)}: {TERMIN[j.termin.typ]}.</p>}
      <dl className="liczby">
        <Liczba nazwa="Ocena mieszkańców" wartosc={j.ocena} zmiana={stanOceny(j.ocena)} zla={j.ocena < 40} info="50 to ocena obojętna. Zależy od kierunku wydatków, kompetencji na szczycie urzędu, pieniędzy i sporów w radzie. Dobra ocena pomaga partii także w sondażach krajowych, ale tylko w tym miejscu." />
        <Liczba nazwa="Dług" wartosc={`${j.budzet.dlug}%`} zmiana="rocznych dochodów" zla={j.budzet.dlug > 50} info="Powyżej 60% regionalna izba obrachunkowa żąda programu naprawczego: trzy lata oszczędności. Prawdziwy limit z ustawy jest liczony od spłat rat, tu dla czytelności od całego długu." />
        <Liczba nazwa="Dochody" wartosc={mld(j.budzet.dochody)} zmiana="rocznie" />
        <Liczba nazwa="Wydatki" wartosc={mld(j.budzet.wydatki)} zmiana={`w tym ${j.budzet.inwestycje}% inwestycje`} />
      </dl>
      {j.budzet.naprawczy !== null && <p className="zle">Program naprawczy jeszcze przez {ile(j.budzet.naprawczy, TYGODNIE)}. Do tego czasu tylko oszczędności.</p>}
      {j.budzet.izba && <p className="drobne">Tegoroczny budżet ustaliła regionalna izba obrachunkowa, bo rada go nie uchwaliła.</p>}
      <div className="wiersz">{j.opieka ? <button type="button" disabled={blokada} onClick={() => void rob('opieka', { id, tak: false })}>Oddaj w ręce miejscowych</button> : j.mozeOpieka && <button type="button" className="glowny" disabled={blokada || w.opieka.length >= w.maksOpieka} onClick={() => void rob('opieka', { id, tak: true })}>Kieruj osobiście</button>}
        <Info>Możesz osobiście prowadzić najwyżej {w.maksOpieka} miejsca. Wtedy lokalne spory trafiają na Twój pulpit, a tam, gdzie na czele stoi Twoja partia, wybierasz też kierunek wydatków. W pozostałych decydują ludzie na miejscu.</Info>
        {!j.opieka && j.mozeOpieka && w.opieka.length >= w.maksOpieka && <span className="drobne">Masz już {w.maksOpieka} miejsca pod opieką.</span>}</div>
    </Karta>}
    {czesc !== 'urzad' && <Karta tytul={miejsce} dodatek={<span className={j.wiekszosc ? 'drobne' : 'zle'}>{rzadza} z {razem}, większość {j.potrzeba}</span>}>
      <Sala razem={razem} kluby={j.sklad.map((x) => ({ id: x.partia, nazwa: partia(x.partia)?.nazwa ?? x.partia, kolor: partia(x.partia)?.kolor ?? '#888', ile: x.ile, strona: strona([x.partia]) }))} />
      <ul className="legenda">{j.sklad.map((x) => <li key={x.partia}><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{skrot(x.partia)} <b>{x.ile}</b>{x.rzadzi && <span className="drobne">rządzi</span>}</li>)}</ul>
      {!j.wiekszosc && <p className="drobne">Rządzący nie mają większości. Rada może nie uchwalić budżetu i odmówić absolutorium.</p>}
    </Karta>}
    {czesc !== 'rada' && <Karta tytul="Na co idą pieniądze">
      {j.kieruje ? <label className="pole">Kierunek<select value={j.kierunek} disabled={blokada} onChange={(e) => void rob('kierunekSamorzadu', { id, kierunek: e.target.value })}>{j.kierunki.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label> : <p><b>{k.nazwa}</b></p>}
      <p>{k.opis}</p>
      <p className="drobne">Pomaga na: {k.problemy.filter((x) => x.sila > 0).map((x) => x.nazwa.toLowerCase()).join(', ')}.{k.problemy.some((x) => x.sila < 0) ? ` Szkodzi: ${k.problemy.filter((x) => x.sila < 0).map((x) => x.nazwa.toLowerCase()).join(', ')}.` : ''} Dług: {k.koszt > 0.4 ? `rośnie o ok. ${dziesiate(k.koszt - 0.4)} pkt rocznie` : `spada o ok. ${dziesiate(0.4 - k.koszt)} pkt rocznie`}.</p>
      <h3>Gdzie jest gorzej niż w kraju</h3>
      <Tabela opis="Problemy regionu wobec średniej krajowej" glowka={['Problem', 'Tutaj', 'Kraj']} wiersze={j.problemy.map((p) => [p.nazwa, p.poziom, p.kraj])} />
    </Karta>}
    {j.wybieraniPrzezLudzi && <Karta tytul="Najbliższe wybory prezydenta miasta">
      <label className="pole">Twój kandydat<select value={j.kandydat ?? ''} disabled={blokada} onChange={(e) => void rob('kandydatSamorzadu', { id, kto: e.target.value || null })}><option value="">Wybiorą lokalne władze partii</option>{w.ludzie.slice(0, 60).map((o) => <option key={o.id} value={o.id}>{o.nazwa}: {o.sila}{o.mandat ? ', po wygranej odda mandat' : ''}</option>)}</select></label>
      <p className="drobne">Liczba to średnia kompetencji i medialności. Urzędująca osoba ma dużą przewagę, zwłaszcza przy dobrej ocenie.</p>
    </Karta>}
    {czesc !== 'urzad' && j.szef && j.szef.partia !== v.gracz && <Karta tytul="Odwołanie" dodatek={<Info>{j.wybieraniPrzezLudzi ? 'Prezydenta miasta odwołują tylko mieszkańcy w referendum. Zarządza je rada (3/5 składu) albo jedna dziesiąta wyborców podpisami. Wynik wiąże, gdy przyjdzie co najmniej 3/5 tych, którzy głosowali w ostatnich wyborach. Gdy rada przegra ważne referendum, sama zostaje rozwiązana.' : 'Wniosek podpisuje jedna czwarta rady. Po miesiącu rada głosuje tajnie i potrzebuje 3/5 ustawowego składu.'}</Info>}>
      {j.odwolanie.prognoza && <p>Sztab liczy głosy w radzie: {j.odwolanie.prognoza.za}, potrzeba {j.odwolanie.prognoza.potrzeba}.</p>}
      <div className="wiersz"><button type="button" disabled={blokada || j.odwolanie.rada !== null} onClick={() => void rob('odwolanieSamorzadu', { id, sposob: 'rada' })}>{j.wybieraniPrzezLudzi ? 'Wniosek rady o referendum' : 'Złóż wniosek'}</button>
        {j.wybieraniPrzezLudzi && <button type="button" disabled={blokada || j.odwolanie.podpisy !== null} onClick={() => void rob('odwolanieSamorzadu', { id, sposob: 'podpisy' })}>Zbierz podpisy ({zl(j.odwolanie.koszt)})</button>}</div>
      {[...new Set([j.odwolanie.rada, j.odwolanie.podpisy])].filter(Boolean).map((x) => <p key={x} className="drobne">{x}</p>)}
    </Karta>}
    {czesc !== 'rada' && j.historia.length > 0 && <Karta tytul="Ostatnio"><ul className="bez-numerow">{j.historia.map((h, i) => <li key={i}><span className="drobne">{dataDluga(h.data)}</span> {h.tekst}</li>)}</ul></Karta>}
  </div>;
}

function MapaSamorzadu({ w }: { w: WidokSamorzadu }) {
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const [co, ustawCo] = useState<'partia' | 'ocena'>('partia');
  const [filtr, ustawFiltr] = useState('wszystkie');
  const [id, ustawId] = useState<string>(w.opieka[0] ?? w.jednostki.find((j) => j.szef?.partia === v.gracz)?.id ?? '14');
  const [poziom, ustawPoziom] = useState<'region' | 'powiat'>(id.length === 2 ? 'region' : 'powiat');
  const poId = useMemo(() => new Map(w.jednostki.map((j) => [j.id, j])), [w]);
  const naMapie = useCallback((i: number) => { const j = sl.jednostki[i]!; return poId.get(poziom === 'region' ? j.woj : j.id); }, [poId, poziom, sl]);
  const kolor = useCallback((i: number): string => { const j = naMapie(i); return !j ? 'var(--skala-od)' : co === 'ocena' ? odcien((j.ocena - 25) / 50) : j.szef ? partia(j.szef.partia)?.kolor ?? '#888' : 'var(--linia)'; }, [naMapie, co, partia]);
  const opis = useCallback((i: number) => { const j = naMapie(i); return { tytul: j?.nazwa ?? '', wiersze: j ? [[j.szef ? partia(j.szef.partia)?.skrot ?? '' : 'komisarz', 'Na czele:'], [String(j.ocena), 'Ocena:'], [`${j.moje} z ${j.razem}`, 'Wasi radni:']].map(([a, b]) => [a!, b!] as [string, string]) : [] }; }, [naMapie, partia]);
  const lista = w.jednostki.filter((j) => (poziom === 'region') === (j.rodzaj === 'region')).filter((j) => filtr === 'wszystkie' || (filtr === 'moje' ? j.szef?.partia === v.gracz : filtr === 'wspolrzadzimy' ? j.zarzad.includes(v.gracz) : filtr === 'opieka' ? w.opieka.includes(j.id) : filtr === 'dlug' ? j.dlug > 40 : j.ocena < 45));
  const kto = useMemo(() => { const c = new Map<string, number>(); for (const j of w.jednostki) if ((poziom === 'region') === (j.rodzaj === 'region') && j.szef) c.set(j.szef.partia, (c.get(j.szef.partia) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1]); }, [w, poziom]);
  return <>
    <div className="filtry">
      <label>Poziom<select value={poziom} onChange={(e) => { const x = e.target.value as 'region' | 'powiat'; ustawPoziom(x); if ((x === 'region') !== (id.length === 2)) ustawId(x === 'region' ? id.slice(0, 2) : w.jednostki.find((j) => j.woj === id && j.rodzaj === 'miasto')?.id ?? id); }}><option value="region">Województwa</option><option value="powiat">Powiaty i miasta</option></select></label>
      <label>Kolor mapy<select value={co} onChange={(e) => ustawCo(e.target.value as 'partia' | 'ocena')}><option value="partia">Kto rządzi</option><option value="ocena">Ocena mieszkańców</option></select></label>
      <label>Znajdź<select value={id} onChange={(e) => { ustawId(e.target.value); ustawPoziom(e.target.value.length === 2 ? 'region' : 'powiat'); }}>{(['region', 'miasto', 'powiat'] as const).map((r) => <optgroup key={r} label={w.rodzaje[r].mnoga}>{w.jednostki.filter((j) => j.rodzaj === r).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')).map((j) => <option key={j.id} value={j.id}>{j.nazwa}</option>)}</optgroup>)}</select></label>
    </div>
    <div className="z-boku">
      <div><Karta>
        <Mapa nazwa="Mapa samorządów. Te same dane są w tabeli poniżej." jednostki={sl.jednostki} kolor={kolor} opis={opis} wybrana={id.length === 4 ? id : null} wybierz={(x) => ustawId(poziom === 'region' ? x.slice(0, 2) : x)} />
        {co === 'ocena' ? <Skala od="ocena 25" do="75" /> : <ul className="legenda">{kto.map(([p, n]) => <li key={p}><Kropka kolor={partia(p)?.kolor ?? '#888'} />{partia(p)?.skrot} <b>{n}</b></li>)}</ul>}
        <p className="drobne">„{partia(sl.zbiorcza)?.skrot}” to komitety lokalne i radni bez partii. W wielu powiatach są największą siłą.</p>
      </Karta>
      <Karta tytul="Lista" dodatek={<select aria-label="Które pokazać" value={filtr} onChange={(e) => ustawFiltr(e.target.value)}><option value="wszystkie">Wszystkie</option><option value="moje">Rządzi Twoja partia</option><option value="wspolrzadzimy">Twoja partia w koalicji</option><option value="opieka">Kierujesz osobiście</option><option value="slabe">Źle oceniane</option><option value="dlug">Zadłużone</option></select>}>
        {lista.length ? <div className="przewijana"><Tabela opis="Samorządy" glowka={['Miejsce', 'Na czele', 'Rządzą', 'Wasi radni', 'Ocena', 'Dług']} wiersze={lista.map((j) => [<button type="button" className="lacze" onClick={() => ustawId(j.id)}>{j.nazwa}</button>, j.szef ? <><Kropka kolor={partia(j.szef.partia)?.kolor ?? '#888'} />{j.szef.nazwa}</> : 'komisarz', `${j.zarzad.map((p) => partia(p)?.skrot).join(', ')}${j.wiekszosc ? '' : ' (mniejszość)'}`, `${j.moje} z ${j.razem}`, j.ocena, `${j.dlug}%${j.naprawczy ? ' ⚠ program naprawczy' : ''}`])} /></div> : <p className="drobne">Żaden samorząd nie pasuje do tego filtra.</p>}
      </Karta></div>
      <Jednostka key={id} id={id} w={w} />
    </div>
  </>;
}

function Wybory({ w }: { w: WidokSamorzadu }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const r = w.wyniki;
  const blokada = zajete || v.faza === 'po';
  const inne = v.partie.filter((p) => !p.zbiorcza && p.wycofana === null && p.id !== v.gracz);
  const wiersz = (a: { region: number; powiat: number; miasto: number; szefowie: number }, b?: typeof a) => (['region', 'powiat', 'miasto', 'szefowie'] as const).map((k) => <>{a[k]}{b && a[k] !== b[k] ? <small> {zeZnakiem(a[k] - b[k], liczba)}</small> : ''}</>);
  return <div className="dwie">
    <Karta tytul={w.data ? `Wybory: ${dataDluga(w.data)}` : 'Najbliższe wybory'}>
      <p>{w.data ? 'Trwa kampania samorządowa.' : `Kadencja rad kończy się ${dataDluga(w.koniec)}. Wybory wypadną w niedzielę na 7-30 dni przed tym dniem.`} Głosuje się do sejmików, rad powiatów, rad miast i na prezydentów miast.</p>
      <label className="pole">Pieniądze z centrali<select value={w.kampania} disabled={blokada} onChange={(e) => void rob('kampaniaSamorzadowa', { poziom: Number(e.target.value) })}>{w.kampanie.map((k, i) => <option key={k.nazwa} value={i}>{k.nazwa}{k.zl ? `: ${zl(k.zl)}` : ''}</option>)}</select></label>
      <p className="drobne">Zapłacicie w dniu ogłoszenia wyborów. W powiatach dawny wynik lokalnych ludzi waży więcej niż dzisiejsze sondaże, więc przełom wymaga kilku kampanii.</p>
      {w.terminy.length > 0 && <><h3>Zaplanowane głosowania</h3><ul>{w.terminy.slice(0, 12).map((t) => <li key={`${t.id}${t.data}`}>{dataDluga(t.data)}: {t.nazwa}, {TERMIN[t.typ]}</li>)}</ul>{w.terminy.length > 12 && <p className="drobne">I {w.terminy.length - 12} innych.</p>}</>}
    </Karta>
    <Karta tytul="Z kim nie wchodzimy w koalicje" dodatek={<Info>Lokalne koalicje układają się same: liczą się poglądy, relacje kierownictw i wspólny rząd. Zakaz działa na nowe koalicje, a istniejące zaczynają się rozpadać. Może Was to kosztować władzę w wielu miejscach.</Info>}>
      <ul className="bez-numerow">{inne.map((p) => <li key={p.id}><label><input type="checkbox" checked={w.bezKoalicji.includes(p.id)} disabled={blokada} onChange={(e) => void rob('bezKoalicji', { partia: p.id, zakaz: e.target.checked })} /> <Kropka kolor={p.kolor} />{p.nazwa}</label></li>)}</ul>
    </Karta>
    <Karta tytul={r ? `Wyniki z ${dataDluga(r.data)}` : 'Kto ma ilu ludzi'} dodatek={r && <span className="drobne">frekwencja {procent(r.frekwencja)}</span>}>
      {r ? <Tabela opis="Wyniki wyborów samorządowych; mała liczba to zmiana" glowka={['Partia', 'Głosy do sejmików', 'Sejmiki', 'Powiaty', 'Rady miast', 'Prezydenci']} wiersze={Object.entries(r.partie).sort((a, b) => b[1].procent - a[1].procent).map(([p, x]) => [<><Kropka kolor={partia(p)?.kolor ?? '#888'} />{partia(p)?.skrot}</>, procent(x.procent), ...wiersz(x, r.przed[p] ?? { region: 0, powiat: 0, miasto: 0, szefowie: 0 })])} />
        : <Tabela opis="Radni i prezydenci miast według partii" glowka={['Partia', 'Sejmiki', 'Powiaty', 'Rady miast', 'Prezydenci']} wiersze={Object.entries(w.stan).sort((a, b) => b[1].region - a[1].region).map(([p, x]) => [<><Kropka kolor={partia(p)?.kolor ?? '#888'} />{partia(p)?.skrot}</>, ...wiersz(x)])} />}
      {!r && <p className="drobne">Mandaty z wyborów 7 kwietnia 2024 r. Radni Trzeciej Drogi są podzieleni na PSL i Polskę 2050 szacunkowo.</p>}
    </Karta>
    {r && <Karta tytul="Stan na dziś"><Tabela opis="Radni i prezydenci miast według partii dzisiaj" glowka={['Partia', 'Sejmiki', 'Powiaty', 'Rady miast', 'Prezydenci']} wiersze={Object.entries(w.stan).sort((a, b) => b[1].region - a[1].region).map(([p, x]) => [<><Kropka kolor={partia(p)?.kolor ?? '#888'} />{partia(p)?.skrot}</>, ...wiersz(x)])} /></Karta>}
  </div>;
}

function Wojewodowie({ w }: { w: WidokSamorzadu }) {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const wolni = [...w.ludzie].sort((a, b) => Number(a.mandat) - Number(b.mandat)).slice(0, 60);
  return <Karta tytul="Wojewodowie" dodatek={<Info>Wojewoda to człowiek rządu w regionie. Powołuje go premier. Pilnuje, czy uchwały samorządów są zgodne z prawem. Gdy pochodzi z innego obozu niż lokalna władza, częściej dochodzi do sporów.</Info>}>
    <p>{w.powoluje ? 'Kierujesz rządem, więc możesz zmieniać wojewodów. Koalicjanci zapamiętają utratę stanowiska.' : 'Wojewodów powołuje premier. Możesz ich zmieniać tylko wtedy, gdy rządem kieruje Twoja partia.'}</p>
    <ul className="zarzad dwa-rzedy">{w.namiestnicy.map((n) => <li key={n.woj}><div><b>{n.nazwa}</b></div><div>{n.kto ? <><Kropka kolor={partia(n.kto.partia)?.kolor ?? '#888'} />{n.kto.osoba ? <button type="button" className="lacze" onClick={() => osoba(n.kto!.osoba!)}>{n.kto.nazwa}</button> : n.kto.nazwa} <small>({partia(n.kto.partia)?.skrot})</small></> : 'wakat'}
      {w.powoluje && <select aria-label={`${n.nazwa}: powołaj inną osobę`} value="" disabled={zajete || v.faza === 'po'} onChange={(e) => void rob('wojewoda', { woj: n.woj, kto: e.target.value })}><option value="">Zmień…</option>{wolni.map((o) => <option key={o.id} value={o.id}>{o.nazwa}: {o.sila}{o.region === n.woj ? ', stąd' : ''}{o.mandat ? ', odda mandat' : ''}</option>)}</select>}</div></li>)}</ul>
  </Karta>;
}

export function Samorzad({ start = 'mapa' }: { start?: string }) {
  const { v } = uzyjGry();
  const w = uzyjDanych('samorzad');
  const [z, ustawZ] = useState(start);
  if (!w) return <Stan tytul="Samorząd" />;
  const m = w.stan[v.gracz] ?? { region: 0, powiat: 0, miasto: 0, szefowie: 0 };
  const rzadzimy = (r: Rodzaj): number => w.jednostki.filter((j) => j.rodzaj === r && j.szef?.partia === v.gracz).length;
  return <><h1>Samorząd</h1><p className="wstep">16 województw, 314 powiatów i 66 miast na prawach powiatu. Większość radzi sobie sama. Możesz osobiście pokierować trzema.</p>
    <dl className="liczby">
      <Liczba nazwa="Wasi radni" wartosc={liczba(m.region + m.powiat + m.miasto)} zmiana={`${ile(m.region, MANDATY)} w sejmikach`} />
      <Liczba nazwa="Rządzicie" wartosc={`${rzadzimy('region')} + ${rzadzimy('powiat')} + ${rzadzimy('miasto')}`} zmiana="województwa, powiaty, miasta" info="Miejsca, w których na czele stoi ktoś z Twojej partii. Władza w terenie powoli wzmacnia struktury." />
      <Liczba nazwa="Pieniądze samorządów" wartosc={`${zeZnakiem(w.indeks)}%`} zmiana="wobec stycznia 2027" zla={w.indeks < -3} info="Zależą od gospodarki i ustaw. Parlament może zwiększyć udział samorządów w podatkach albo zabrać im część dochodów." />
      <Liczba nazwa="Pod Twoją opieką" wartosc={`${w.opieka.length} z ${w.maksOpieka}`} zmiana={w.opieka.map((id) => w.jednostki.find((j) => j.id === id)!.nazwa).join(', ') || 'żadne'} />
    </dl>
    <Zakladki lista={[['mapa', 'Mapa i rządzący'], ['budowy', 'Budowy'], ['wybory', 'Wybory i koalicje'], ['wojewodowie', 'Wojewodowie']]} wybrana={z} wybierz={ustawZ} />
    {z === 'mapa' ? <MapaSamorzadu w={w} /> : z === 'budowy' ? <Budowy /> : z === 'wybory' ? <Wybory w={w} /> : <Wojewodowie w={w} />}</>;
}
