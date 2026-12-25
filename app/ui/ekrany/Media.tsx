import { Info, Karta, Kropka, uzyjGry, uzyjPartii } from '../czesci.tsx';

const TON = { 1: ['▲', 'przychylnie'], 0: ['●', 'neutralnie'], [-1]: ['▼', 'krytycznie'] } as const;
export function Media() {
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const temat = v.spoleczenstwo.problemy.find((p) => p.id === v.media.temat);
  return <><h1>Media</h1><p className="wstep">Temat tygodnia: <b>{temat?.nazwa}</b>. Redakcje są fikcyjne. Każda ma własną widownię i linię, a to, o kim pisze, zależy od wielkości partii i od tego, co zrobiła w tym tygodniu.</p>
    <div className="redakcje">{sl.media.map((m) => { const n = v.media.naglowki.filter((x) => x.medium === m.id); return <Karta key={m.id} tytul={m.nazwa} dodatek={<Info nazwa={`O redakcji ${m.nazwa}`}>{m.typ}. Zasięg {Math.round(100 * m.zasieg)}% wyborców, najwięcej w wieku: {sl.wiekiMediow[m.wiek.indexOf(Math.max(...m.wiek))]}. {m.styl}</Info>}>
      {n.map((x, i) => { const p = x.partia ? partia(x.partia) : undefined; const t = TON[x.ton]; return <p key={i} className={i ? 'tytul-maly' : 'tytul-duzy'}>{x.tekst}{p && <small><Kropka kolor={p.kolor} />{p.skrot} <span className={x.ton > 0 ? 'dobrze' : x.ton < 0 ? 'zle' : ''}>{t[0]} {t[1]}</span></small>}</p>; })}</Karta>; })}</div></>;
}
