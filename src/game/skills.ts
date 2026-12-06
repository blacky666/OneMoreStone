// The concept's skill tree (Konzept rev 171, "Meisterrollen und Skillbaum"): 4 guilds, 37 skills, 94 Meisterrollen
// in total. Names, effect texts and costs are the concept's (TESTWERT). Tiers open with the buildings 1/4/7/10/11; a
// skill above tier I needs at least one skill of the tier below in the same guild.
// `implemented` marks the skills whose effect exists in this build; the others can be learnt (by the rules) and take
// effect in a later stage.

export type Guild = 'Steinmetze' | 'Baumeister' | 'Zahlmeister' | 'Fuhrwesen';
export type Tier = 1 | 2 | 3 | 4 | 5;
export type StatId = 'strike' | 'carry' | 'move' | 'place' | 'goldYield' | 'luck' | 'mineSpeed' | 'doubleYield' | 'goldMul';
export type SkillEffect = { stat: StatId; add?: number; mul?: number } | { flag: string };

export interface SkillDef {
  id: string;
  guild: Guild;
  tier: Tier;
  name: string;
  text: string;
  cost: number;
  effect: SkillEffect;
  implemented: boolean;
}

const s = (guild: Guild, tier: Tier, id: string, name: string, text: string, cost: number, effect: SkillEffect = { flag: id }, implemented = false): SkillDef =>
  ({ id, guild, tier, name, text, cost, effect, implemented });

export const SKILLS: SkillDef[] = [
  s('Steinmetze', 1, 'festerGriff', 'Fester Griff', '+50 % Abbautempo', 1, { stat: 'mineSpeed', mul: 1.5 }, true),
  s('Steinmetze', 1, 'doppelteAusbeute', 'Doppelte Ausbeute', '10 % Chance auf doppeltes Material beim Abbau', 1, { stat: 'doubleYield', add: 0.1 }, true),
  s('Steinmetze', 2, 'zweiAufEinmal', 'Zwei auf einmal', '2 Steine pro Setzvorgang', 2),
  s('Steinmetze', 2, 'fuellmauerwerk', 'Füllmauerwerk', 'Bruchstein im Mauerkern zählt doppelt', 2),
  s('Steinmetze', 3, 'meisterquader', 'Meisterquader', 'Timing-Fenster beim Behauen +50 %', 2),
  s('Steinmetze', 3, 'ruhigeHand', 'Ruhige Hand', 'Bruchrisiko bei Schiefer und Glas −50 %', 3),
  s('Steinmetze', 4, 'ganzeReihe', 'Ganze Reihe', '4 Steine pro Setzvorgang', 3),
  s('Steinmetze', 4, 'felsspalter', 'Felsspalter', '5 % Chance, dass ein Schlag den ganzen Felsen spaltet (×5 Material)', 4),
  s('Steinmetze', 5, 'steinmetzGrossmeister', 'Steinmetz-Großmeister', '8 Steine pro Setzvorgang', 5),

  s('Baumeister', 1, 'fleissigeHaende', 'Fleißige Hände', 'Abbauer +30 % Tempo', 1),
  s('Baumeister', 1, 'geruestUndLeitern', 'Gerüst und Leitern', 'Gerüste wachsen mit, hohe Lagen ohne Umweg erreichbar', 1, { flag: 'scaffold' }, true),
  s('Baumeister', 2, 'kraeftigeTraeger', 'Kräftige Träger', 'Träger +2 Tragkraft', 2),
  s('Baumeister', 2, 'bauhuette', 'Bauhütte', '+1 Abbauer- und +1 Träger-Platz', 2),
  s('Baumeister', 3, 'polier', 'Polier', 'Alle Helfer +50 % Tempo', 2),
  s('Baumeister', 3, 'maurerkolonne', 'Maurerkolonne', 'Maurer-Helfer setzen selbst Steine, halb so schnell wie der Spieler', 3),
  s('Baumeister', 3, 'flaschenzug', 'Flaschenzug', 'Hubzeit des Tretradkrans −30 %', 2),
  s('Baumeister', 4, 'zweiterKran', 'Zweiter Kran', 'Ein zweiter Tretradkran mit eigenem Kranknecht, doppelt so viele Hübe', 3),
  s('Baumeister', 4, 'vorarbeiter', 'Vorarbeiter', 'Helfer machen keine Pausen mehr', 4),
  s('Baumeister', 5, 'dombaumeister', 'Dombaumeister', 'Helferplätze verdoppelt', 5),

  s('Zahlmeister', 1, 'feilschen', 'Feilschen', 'Werte-Upgrades −10 %', 1, { flag: 'upgradeDiscount10' }, true),
  s('Zahlmeister', 1, 'trinkgeld', 'Trinkgeld', '+20 % Gold pro Stein', 1, { stat: 'goldMul', mul: 1.2 }, true),
  s('Zahlmeister', 2, 'abschnittspraemie', 'Abschnittsprämie', 'Bonusgold bei jedem fertigen Abschnitt', 2),
  s('Zahlmeister', 2, 'fairerLohn', 'Fairer Lohn', 'Helfer und Helfer-Upgrades −25 %', 2),
  s('Zahlmeister', 3, 'zunftrabatt', 'Zunftrabatt', 'Werkzeugstufen −25 %', 2),
  s('Zahlmeister', 3, 'marktstand', 'Marktstand', 'Überschüssiges Material verkaufen', 3),
  s('Zahlmeister', 4, 'koeniglicherAuftrag', 'Königlicher Auftrag', 'Tägliche Aufträge mit hohem Lohn', 3),
  s('Zahlmeister', 4, 'schatzkammer', 'Schatzkammer', 'Vergoldung braucht 30 % weniger Gold', 4),
  s('Zahlmeister', 5, 'koeniglicherSchatzmeister', 'Königlicher Schatzmeister', 'Alle Goldeinnahmen ×1,5', 5),

  s('Fuhrwesen', 1, 'starkerRuecken', 'Starker Rücken', 'Tragkraft +2', 1, { stat: 'carry', add: 2 }, true),
  s('Fuhrwesen', 1, 'leichterSchritt', 'Leichter Schritt', 'Lauftempo +15 %, auch beladen', 1, { stat: 'move', mul: 1.15 }, true),
  s('Fuhrwesen', 2, 'kraxe', 'Kraxe', 'Rückentrage: Tragkraft +3', 2),
  s('Fuhrwesen', 2, 'trampelpfade', 'Trampelpfade', 'Auf ausgetretenen Wegen +30 % Tempo', 2),
  s('Fuhrwesen', 3, 'schubkarre', 'Schubkarre', 'Tragkraft ×2, nur auf Wegen', 2),
  s('Fuhrwesen', 3, 'zwischenlager', 'Zwischenlager', 'Haufen an Abbauorten und Werkstätten fassen das Dreifache (30 → 90 Trageinheiten)', 3),
  s('Fuhrwesen', 4, 'ochsenkarren', 'Ochsenkarren', 'Fährt 20 Trageinheiten auf festen Wegen', 3),
  s('Fuhrwesen', 4, 'flusskahn', 'Flusskahn', 'Schneller Transport von Erzmine und Schieferbruch', 4),
  s('Fuhrwesen', 5, 'herrDerStrassen', 'Herr der Straßen', 'Schnellreise zwischen Abbauorten und Bauplatz', 5),
];

// Building number from which a tier can be learnt (concept: tier II from building 4, III from 7, IV from 10, V from 11).
export const TIER_FROM_BUILDING: Record<Tier, number> = { 1: 1, 2: 4, 3: 7, 4: 10, 5: 11 };

export const skillById = (id: string): SkillDef | undefined => SKILLS.find((x) => x.id === id);

// Whether a skill may be learnt now (not whether it is affordable or already owned).
export function skillOpen(id: string, owned: readonly string[], building: number): boolean {
  const sk = skillById(id);
  if (!sk || building < TIER_FROM_BUILDING[sk.tier]) return false;
  if (sk.tier === 1) return true;
  return owned.some((o) => {
    const x = skillById(o);
    return !!x && x.guild === sk.guild && x.tier === sk.tier - 1;
  });
}
