/** Długi kryzys: etap po etapie, z decyzjami i stopniem opanowania. */
import { Info, Karta, Kropka, Pasek, uzyjDanych, uzyjPartii } from '../czesci.tsx';
import { dataDluga, ile, TYGODNIE } from '../format.ts';

const ocena = (x: number): string => (x >= 65 ? 'opanowany' : x >= 45 ? 'opanowany z trudem' : 'wymknął się spod kontroli');
export function PasekKryzysu() {
  const partia = uzyjPartii();
  const k = uzyjDanych('kryzys')?.trwa;
  if (!k) return null;
  return <Karta tytul={k.nazwa} klasa="wydarzenie kryzys" dodatek={<span className="termin">{k.zostalo ? `kolejny etap za ${ile(k.zostalo, TYGODNIE)}` : 'etap kończy się w tym tygodniu'}</span>}>
    <p>{k.opis}{k.regiony.length > 0 && ` Najtrudniej jest tu: ${k.regiony.join(', ')}.`}</p>
    <ol className="etapy" aria-label="Etapy kryzysu">{k.etapy.map((e) => <li key={e.nazwa} className={e.stan === 'za' ? 'minione' : e.stan === 'teraz' ? 'teraz' : ''}>{e.nazwa}</li>)}</ol>
    {k.etapy.filter((e) => e.stan === 'teraz').map((e) => <p key={e.nazwa}>{e.opis}</p>)}
    <p>Opanowanie sytuacji: <b>{k.opanowanie}</b> na 100 <Info>Zależy od decyzji na kolejnych etapach i od umiejętności ministra. Na końcu wyborcy ocenią rząd właśnie za to.</Info> <Pasek ile={k.opanowanie} znacznik={50} opis={`Opanowanie: ${k.opanowanie} na 100`} /></p>
    {k.etapy.some((e) => e.decyzja) && <ul className="punkty">{k.etapy.filter((e) => e.decyzja).map((e) => <li key={e.nazwa}><b>{e.nazwa}:</b> {e.decyzja!.tekst} <span className="drobne">({e.decyzja!.kto === 'gracz' ? 'wasza decyzja' : e.decyzja!.kto === 'sztab' ? 'sztab kryzysowy' : 'rząd'})</span></li>)}</ul>}
    <p className="drobne">Działaniami kieruje rząd: <Kropka kolor={partia(k.kieruje)?.kolor ?? '#888'} />{partia(k.kieruje)?.skrot ?? 'w dymisji'}.{k.czeka ? ' Decyzja czeka niżej.' : ''}</p></Karta>;
}
export function MinioneKryzysy() {
  const partia = uzyjPartii();
  const l = uzyjDanych('kryzys')?.minione;
  if (!l?.length) return null;
  return <Karta tytul="Kryzysy, które mamy za sobą"><ul className="programy">{l.map((k) => <li key={k.data}><b>{k.nazwa}</b><small>{dataDluga(k.data)} – {dataDluga(k.koniec)} · <Kropka kolor={partia(k.szef)?.kolor ?? '#888'} />rząd {partia(k.szef)?.skrot} · {ocena(k.opanowanie)} ({Math.round(k.opanowanie)} na 100)</small></li>)}</ul></Karta>;
}
