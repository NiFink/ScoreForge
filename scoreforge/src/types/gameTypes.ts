export type Player = {
  id: string;
  name: string;
  color: string;
  claimedBy?: string | null;
  // Eingeloggtes Konto, das diesen Platz beansprucht hat (siehe
  // api/games/[gameId]/claim). Ermöglicht es, beendete Spiele auch beitretenden
  // Mitspielern (nicht nur dem Ersteller) in ihrer Konto-Historie anzuzeigen.
  claimedByUserId?: string | null;
};

export type DeviceMode = "single" | "multi";
export type WriteMode = "host" | "all";
export type GameType =
  | "wizard"
  | "doomlings"
  | "binokel"
  | "universal"
  | "kniffel"
  | "maexle"
  | "imposter"
  | "whoAmI"
  | "wordle"
  | "olympics"
  | "gaigel"
  | "phase10";

export type BaseGameState = {
  gameType?: GameType;
  deviceMode: DeviceMode;
  writeMode: WriteMode;
  playerCount: number;
  players: Player[];
  // Nicht-autoritativer Hinweis auf das erstellende Gerät. Die Host-Berechtigung
  // wird NICHT hierüber geprüft (die Spalte ist öffentlich lesbar), sondern
  // serverseitig über das gehashte Host-Geheimnis - siehe lib/games/hostAuth.
  hostId: string;
  phase: string;
  lobbyName?: string;
  // Startpunkte-Ausgleich für nachträglich hinzugefügte Spieler
  // (wird bei der Gesamtwertung aufaddiert)
  scoreAdjustments?: Record<string, number>;
  // Pausiert: Lobby wird 30 statt 2 Tage aufbewahrt, damit man später
  // weiterspielen kann, ohne dass sie zwischenzeitlich gelöscht wird.
  paused?: boolean;
  // Gesetzt, wenn dieses Spiel als Disziplin zu einem Olympia-Spiel gehört
  // (siehe OlympicsState). Das Olympia-Spiel liest das Ergebnis später aus.
  olympics?: OlympicsLink;
};

// Rückverweis eines Disziplin-Spiels auf sein Olympia-Spiel.
export type OlympicsLink = {
  gameId: string;
  disciplineIndex: number;
};

export type GameRecord<S extends BaseGameState = BaseGameState> = {
  id: string;
  code: string;
  state: S;
  created_at?: string;
  expires_at?: string;
};

export type LobbySummary = {
  id: string;
  name: string | null;
  gameType: GameType;
  phase: string;
  playerCount: number;
  claimedCount: number;
  createdAt: string;
  // isMine/code kommen NICHT von der API (der PIN darf nicht über die
  // öffentliche Liste leaken), sondern werden clientseitig aus dem lokalen
  // Host-Store ergänzt (lib/games/hostSession) - siehe join/page.tsx.
  isMine: boolean;
  code: string | null;
};

// Spiele-Übersicht im Konto-Bereich (geräteübergreifend, per user_id).
export type AccountGameSummary = {
  id: string;
  gameType: GameType;
  phase: string;
  lobbyName: string | null;
  playerCount: number;
  createdAt: string;
  // Inhaltlich abgeschlossen (alle Kategorien/Runden gespielt) - Basis für
  // die Statistiken im Konto-Bereich, siehe lib/stats/gameStats.
  finished: boolean;
  // Höchste erreichte Punktzahl, nur gesetzt wenn finished true ist.
  topScore: number | null;
};

// Dauerhafter Historien-Eintrag eines beendeten Spiels (nur für Konten).
// Überlebt den Ablauf des eigentlichen Spiels (siehe game_results-Tabelle).
export type GameHistoryEntry = {
  id: string;
  gameType: GameType;
  lobbyName: string | null;
  // Anzeigename des Gewinners (bei Gleichstand verbunden); null = unentschieden.
  winner: string | null;
  players: string[];
  finishedAt: string;
};

// --- Doomlings ---

export type DoomlingsScores = {
  numbers: number;
  cross: number;
  sickle: number;
  worldsEnd: number;
  // Nur befüllt, wenn das Addon "The Meaning of Life" aktiv ist.
  secretGoals?: number;
};

export type DoomlingsPhase =
  | "lobby"
  | "playing"
  | "scoring"
  | "revealing"
  | "finished";

export type DoomlingsState = BaseGameState & {
  gameType: "doomlings";
  addons: string[];
  phase: DoomlingsPhase;
  scoringStep: number;
  scores: Record<string, DoomlingsScores>;
  // Zähl-Reihenfolge bei der Endwertung (analog zum Startspieler bei Wizard).
  scoringStartPlayerIndex?: number;
  scoringStartPlayerChosen?: boolean;
  // Mehrgeräte-Modus: wer hat seine Werte bereits bestätigt.
  readyPlayers?: Record<string, boolean>;
  // Enthüllungs-Fortschritt: wie viele Plätze schon aufgedeckt sind.
  revealIndex?: number;
  // Geheime Wertung: jeder sieht nur seine eigenen Punkte (der Host sieht
  // alle, weil er für Mitspieler ohne Handy einträgt). Auf einem gemeinsamen
  // Gerät wird stattdessen reihum per Popup eingetragen. Fehlt bei Altspielen
  // -> als false behandeln, damit sich deren Ablauf nicht ändert.
  secretScoring?: boolean;
};

// --- Binokel ---

// "durch" = 1000 (alle Stiche angesagt), "aufgelegt" = 1500 (Karten offen)
export type BinokelSpecial = 1000 | 1500;

export type BinokelRound = {
  bidderPartyId: string | null;
  bid: number | null;
  melds: Record<string, number | null>;
  tricks: Record<string, number | null>;
  // Sonderspiel des Ersteigerers: alle Stiche für +1000/+1500, sonst -1000/-1500.
  // Andere melden nicht und bekommen keine Stichpunkte.
  special?: BinokelSpecial | null;
  // Ob der Ersteigerer alle Stiche gemacht hat (nur bei special relevant).
  specialMade?: boolean | null;
  // Spielmacher gibt schon beim Melden ab: er bekommt -Gebot, die anderen
  // behalten ihre Meldung und erhalten zusätzlich +40 Punkte.
  conceded?: boolean | null;
};

export type BinokelState = BaseGameState & {
  gameType: "binokel";
  targetScore: number;
  phase: "lobby" | "playing";
  rounds: BinokelRound[];
};

export type BinokelParty = {
  id: string;
  name: string;
  color: string;
  memberIds: string[];
};

// --- Gaigel (schwäbisches Kartenspiel, gezählt mit Strichen) ---
//
// Pro Runde wird nur eingetragen, wer gewonnen hat: alle anderen bekommen
// einen Strich (I). Wer in der Runde keinen einzigen Stich gemacht hat,
// bekommt stattdessen einen "Gigackel" (V, zählt 2 Striche). Bei 4 Spielern optional in Teams (1+3 gegen
// 2+4, wie bei Binokel) - dann zählen Striche pro Team.

// "fewest" = wer am Ende die wenigsten Striche hat, gewinnt.
// "putzen" = nach der Hinrunde folgt die Rückrunde: jeder Sieg streicht einen
//            eigenen Strich weg - wer zuerst keine Striche mehr hat, gewinnt.
export type GaigelMode = "fewest" | "putzen";

export type GaigelRound = {
  winnerPartyId: string;
  // Parteien, die in dieser Runde keinen einzigen Stich gemacht haben.
  gigackelPartyIds: string[];
  // Runde der Rückrunde (nur Modus "putzen"): der Sieger putzt einen Strich
  // weg, die anderen bekommen keinen. Wird beim Anlegen festgehalten, damit
  // sich die Wertung beim späteren Bearbeiten nicht verschiebt.
  cleanup?: boolean;
};

export type GaigelState = BaseGameState & {
  gameType: "gaigel";
  phase: "lobby" | "playing" | "finished";
  mode: GaigelMode;
  // Nur bei genau 4 Spielern möglich.
  teams: boolean;
  // "fewest": Gesamtzahl Runden (null = offen, Host beendet von Hand).
  // "putzen": Runden der Hinrunde, danach startet automatisch die Rückrunde.
  roundLimit: number | null;
  // "putzen": Host hat die Rückrunde vorzeitig von Hand gestartet.
  cleanupStarted?: boolean;
  rounds: GaigelRound[];
};

// --- Phase 10 (Rommé-Variante von Mattel) ---
//
// Pro Hand wird festgehalten, wer rausgegangen ist, wer seine Phase gelegt
// hat und wie viele Strafpunkte jeder noch auf der Hand hatte (1-9 = 5,
// 10-12 = 10, Aussetzer = 15, Joker = 25). Die aktuelle Phase eines Spielers
// wird daraus abgeleitet, nicht gespeichert - so bleibt Bearbeiten konsistent.

// "classic" = wer zuerst alle Phasen schafft, gewinnt (offizielle Regel).
// "fixedHands" = offizielle Variante: so viele Hände wie Phasen, alle rücken
//                jede Hand eine Phase weiter, niedrigste Punkte gewinnen.
export type Phase10Mode = "classic" | "fixedHands";

// Kartenanzahl auf der Hand, aus der der Schnellrechner die Punkte bildet.
export type Phase10CardCounts = {
  low: number; // 1-9   -> je 5
  high: number; // 10-12 -> je 10
  skip: number; // Aussetzer -> je 15
  wild: number; // Joker -> je 25
};

export type Phase10Round = {
  // Wer zuerst alle Karten losgeworden ist (bekommt 0 Punkte).
  wentOutId: string;
  // playerId -> hat in dieser Hand seine Phase ausgelegt.
  completed: Record<string, boolean>;
  // playerId -> Strafpunkte dieser Hand.
  points: Record<string, number>;
  // Optional: per Schnellrechner gezählte Karten (zum späteren Bearbeiten).
  cards?: Record<string, Phase10CardCounts>;
};

export type Phase10State = BaseGameState & {
  gameType: "phase10";
  phase: "lobby" | "playing" | "finished";
  mode: Phase10Mode;
  // Offizielle Variante: nur die geraden Phasen 2, 4, 6, 8, 10.
  evenOnly: boolean;
  // Index (in players) des Gebers der ersten Hand; wandert danach nach links.
  startDealerIndex: number;
  rounds: Phase10Round[];
};

// --- Universal (freies Punkteboard für beliebige Spiele) ---

// "target" = bis Zielpunktzahl, "rounds" = feste Rundenzahl, "none" = offen
export type UniversalEndCondition = "target" | "rounds" | "none";

// Wer gewinnt: "highest" = meiste Punkte (Standard), "lowest" = wenigste Punkte
export type UniversalScoreDirection = "highest" | "lowest";

// Punkte pro Spieler in einer Runde (null = noch nicht eingetragen)
export type UniversalRound = Record<string, number | null>;

export type UniversalState = BaseGameState & {
  gameType: "universal";
  phase: "lobby" | "playing" | "finished";
  endCondition: UniversalEndCondition;
  // Nur bei endCondition "target" bzw. "rounds" gesetzt
  targetScore?: number;
  maxRounds?: number;
  // Ranglisten-Richtung; fehlt bei Altspielen -> als "highest" behandeln.
  scoreDirection?: UniversalScoreDirection;
  rounds: UniversalRound[];
};

// --- Kniffel (deutsche Yahtzee-Variante) ---

export type KniffelCategory =
  | "ones"
  | "twos"
  | "threes"
  | "fours"
  | "fives"
  | "sixes"
  | "threeOfAKind"
  | "fourOfAKind"
  | "fullHouse"
  | "smallStraight"
  | "largeStraight"
  | "yahtzee"
  | "chance";

// null = noch nicht eingetragen, 0 = bewusst gestrichen (kein Wert erzielt)
export type KniffelScores = Record<KniffelCategory, number | null>;

export type KniffelState = BaseGameState & {
  gameType: "kniffel";
  phase: "lobby" | "playing" | "finished";
  scores: Record<string, KniffelScores>; // playerId -> Kategorie-Werte
  yahtzeeBonus: Record<string, number>; // playerId -> Anzahl zusätzlicher Kniffel (je +50)
  // Startspieler-Auswahl (analog zu Wizard) + wer aktuell am Zug ist - rein
  // organisatorisch, hat keinen Einfluss auf die Punkte.
  startPlayerIndex?: number;
  startPlayerChosen?: boolean;
  currentPlayerIndex?: number;
};

// --- Mäxle (Meiern/Mexicali - Bluff-Würfelspiel mit 2 Würfeln) ---
//
// ScoreForge simuliert das Würfeln/Bluffen nicht - das passiert am Tisch.
// Die App ist hier nur der Lebenszähler: wer eine Runde verliert, verliert
// ein Leben; wessen Leben aufgebraucht sind, scheidet aus.

// "lastStanding" = spielt bis nur noch einer übrig ist, "firstElimination" =
// endet, sobald der erste Spieler ausscheidet.
export type MaexleEndCondition = "lastStanding" | "firstElimination";

export type MaexleState = BaseGameState & {
  gameType: "maexle";
  phase: "lobby" | "playing" | "finished";
  // Startleben pro Spieler, bei der Einrichtung festgelegt (max. 12).
  livesTotal: number;
  // playerId -> verbleibende Leben (0 = ausgeschieden).
  lives: Record<string, number>;
  endCondition: MaexleEndCondition;
};

// --- Party-Wortlisten (gemeinsam für Imposter & Wer bin ich) ---

export type PartyWordCategoryKey =
  | "animals"
  | "jobs"
  | "food"
  | "places"
  | "famous";

export type PartyCategorySelection = PartyWordCategoryKey | "random";

// --- Imposter (Spyfall-artiges Bluffspiel) ---
//
// Alle außer dem/den Imposter(n) sehen dasselbe Geheimwort und beschreiben
// es am Tisch, ohne es zu verraten - der Imposter kennt es nicht und muss
// mitraten/bluffen. Reihum wird das Handy herumgereicht: jeder deckt privat
// seine eigene Rolle auf (siehe ImposterRevealModal).

export type ImposterState = BaseGameState & {
  gameType: "imposter";
  phase: "lobby" | "playing" | "finished";
  categoryKey: PartyCategorySelection;
  imposterCount: number;
  round: number;
  word: string;
  imposterIds: string[];
  // playerId -> hat seine Rolle für die aktuelle Runde schon privat gesehen.
  revealedIds: string[];
  crewWins: number;
  imposterWins: number;
};

// --- Wer bin ich? ---
//
// Jeder Spieler bekommt eine geheime Identität zugewiesen, die nur die
// ANDEREN sehen dürfen (nicht die eigene) - erraten wird per Ja/Nein-Fragen
// am Tisch. Reihum wird das Handy herumgereicht, siehe WhoAmIRevealModal.

// "category" = Wörter kommen aus der eingebauten Liste, "custom" = Spieler
// schreiben sich reihum gegenseitig eine Identität (siehe authoredIds unten).
export type WhoAmIWordMode = "category" | "custom";

export type WhoAmIState = BaseGameState & {
  gameType: "whoAmI";
  // "authoring" nur bei wordMode "custom": Phase, in der die Identitäten
  // erst reihum geschrieben werden, bevor geraten werden kann.
  phase: "lobby" | "authoring" | "playing";
  categoryKey: PartyCategorySelection;
  wordMode: WhoAmIWordMode;
  round: number;
  // playerId -> zugewiesenes Wort/Identität. Bei wordMode "custom" von den
  // Mitspielern geschrieben statt zufällig gezogen.
  words: Record<string, string>;
  // playerId -> hat das Brett für die aktuelle Runde schon privat gesehen.
  revealedIds: string[];
  // Nur wordMode "custom": playerId des Schreibers -> hat seinen Eintrag
  // schon abgegeben (Spieler i schreibt für Spieler i+1 in der players-Liste).
  authoredIds?: string[];
  // Mehrgeräte-Modus: erzwingt für alle den manuellen Bestätigen-Ablauf,
  // auch auf dem eigenen (verbundenen) Gerät - z.B. wenn das Handy nicht als
  // wirklich privat gilt. Ohne diese Option sieht jeder mit eigenem Gerät
  // sein Brett automatisch, ohne extra zu bestätigen.
  everyoneActsAsHost?: boolean;
  // Reihenfolge, in der Spieler ihre Identität richtig erraten haben
  // (Basis für die Rangliste am Rundenende).
  guessedOrder: string[];
  // Host hat die Runde manuell beendet, auch wenn noch nicht alle erraten
  // haben (siehe "Runde beenden"-Button).
  roundEnded?: boolean;
};

// --- Olympische Spiele (Turnier aus mehreren Disziplinen) ---
//
// Ein Olympia-Spiel ist eine Klammer um mehrere echte ScoreForge-Spiele: der
// Host legt vorher die Disziplinen und ihre Reihenfolge fest. Pro Disziplin
// wird ein eigenes Spiel angelegt (derselbe Spielerkreis, Rückverweis über
// BaseGameState.olympics), gespielt und danach das Ergebnis zurückgeholt. Aus
// den Platzierungen gibt es Olympia-Punkte; am Ende steht die Siegerehrung.

// Spielarten, die als Disziplin gewertet werden können. "custom" = ein Spiel
// ohne ScoreForge-Rechner: die Platzierung wird von Hand eingetragen.
export type OlympicsDisciplineType =
  | "wizard"
  | "doomlings"
  | "universal"
  | "kniffel"
  | "maexle"
  | "custom";

// Pro-Disziplin-Einstellungen, wie sie sonst im jeweiligen Solo-Setup
// abgefragt würden (siehe z.B. app/wizard/setup). Nur die Felder, die zum
// jeweiligen discipline.type passen, werden von createDisciplineState
// gelesen; alles andere bleibt ungenutzt. Fehlt ein Feld, gilt derselbe
// Standard wie bisher (siehe createDisciplineState in features/olympics/utils).
export type OlympicsDisciplineSettings = {
  // Wizard
  wizardMode?: "standard" | "anniversary";
  wizardSpecialCards?: string[];
  // Doomlings
  doomlingsAddons?: string[];
  doomlingsSecretScoring?: boolean;
  // Universal
  universalEndCondition?: UniversalEndCondition;
  universalScoreDirection?: UniversalScoreDirection;
  universalTargetScore?: number;
  universalMaxRounds?: number;
  // Mäxle
  maexleLivesTotal?: number;
  maexleEndCondition?: MaexleEndCondition;
};

export type OlympicsDiscipline = {
  id: string;
  type: OlympicsDisciplineType;
  // Freier Anzeigename; bei "custom" der Name des Spiels ("Kicker", "Dart").
  label?: string;
  // Optionale Feineinstellungen für diese Disziplin (siehe DisciplineSettingsModal).
  settings?: OlympicsDisciplineSettings;
  // Angelegtes Disziplin-Spiel (null, solange noch nicht gestartet).
  gameId?: string | null;
  // Ergebnis: playerId -> Platz (1 = Sieger, geteilte Plätze möglich).
  ranks?: Record<string, number> | null;
  // Vergebene Olympia-Punkte, eingefroren beim Übernehmen des Ergebnisses.
  points?: Record<string, number> | null;
  // Rohpunkte aus dem Disziplin-Spiel, rein zur Anzeige (bei "custom" leer).
  scores?: Record<string, number> | null;
  done?: boolean;
};

// "placement" = Platzpunkte (bei n Spielern: n für Platz 1, dann absteigend),
// "olympic" = feste Tabelle 10/8/6/5/4/3/2/1 unabhängig von der Spielerzahl.
export type OlympicsScoringMode = "placement" | "olympic";

export type OlympicsState = BaseGameState & {
  gameType: "olympics";
  phase: "lobby" | "playing" | "finished";
  disciplines: OlympicsDiscipline[];
  // Index der Disziplin, die gerade dran ist.
  currentIndex: number;
  scoringMode: OlympicsScoringMode;
};

// --- Wördle (Wortraten à la Wordle) ---
//
// Ein zufällig gezogenes Wort wird Zeile für Zeile erraten. Nach jedem Versuch
// gibt es Rückmeldung pro Buchstabe: richtige Position / im Wort enthalten /
// nicht enthalten. Im Mehrgeräte-Modus teilen sich alle dasselbe Rätselbrett
// (Koop) und sehen die Versuche live.

// Sprache der zu erratenden Wörter (bestimmt die Wortliste + Tastaturlayout).
export type WordleLanguage = "de" | "en";

// "classic" = Farben (grün = richtig, gelb = enthalten, grau = fehlt).
// "symbols" = Symbole statt Farben, mit sichtbarer Legende (barrierefrei).
// "cryptic" = Symbole statt Farben, aber OHNE Legende - man muss selbst
//             herausfinden, welches Zeichen "richtig am Platz" und welches
//             "im Wort enthalten" bedeutet (die Zuordnung ist verdeckt/gemischt).
export type WordleVariant = "classic" | "symbols" | "cryptic";

// Bewertung eines einzelnen Buchstabens.
export type WordleMark = "correct" | "present" | "absent";

export type WordleState = BaseGameState & {
  gameType: "wordle";
  phase: "playing" | "finished";
  language: WordleLanguage;
  variant: WordleVariant;
  // Länge des zu erratenden Wortes und maximale Anzahl Versuche.
  wordLength: number;
  maxGuesses: number;
  // Das aktuell zu erratende Wort (Großbuchstaben, A-Z).
  solution: string;
  // Bereits abgegebene Rateversuche (Großbuchstaben), einer pro Zeile.
  guesses: string[];
  // Zuordnung Bewertung -> angezeigtes Symbol. Bei "cryptic" zufällig gemischt
  // und ohne Legende, sodass die Bedeutung erst erraten werden muss.
  symbolMap: Record<WordleMark, string>;
  // Zähler über die gesamte Sitzung (mehrere Wörter nacheinander).
  solvedCount: number;
  lostCount: number;
  // Ergebnis des aktuellen Wortes (nur in Phase "finished" gesetzt).
  won?: boolean;
};
