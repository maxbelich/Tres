# Spec 1 – tres: Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo

## Meta

- **Nummer:** 1
- **Erstellt:** 2026-12-12
- **Status:** Antworten eingearbeitet
- **Quelle:** `projektbeschreibung/tres-plan.md` (roher Plan)

## Ausgangslage

Der Plan `tres-plan.md` beschreibt ein browserbasiertes Shedding-Kartenspiel („tres") mit 1–3 Bots, allen
klassischen Sonderkarten inkl. Stapeln, „Tres!"-Ruf, Einzelrunden ohne Persistenz sowie zwei Pflicht-Epics
und einem optionalen Epic 3. Fest vorgegeben sind Spielregeln, Accessibility-Anforderungen, Architektur-
Leitplanken je Stack und der Epic-Zuschnitt. Offen waren: Stack-Wahl, Umgang mit Epic 3, Anzeige der
Spielregeln, Bedienung nach dem Ziehen und das Zeitfenster für den „Tres!"-Ruf.

## Design-Tree dieser Runde

### Q1 – Stack

**Frage:** TypeScript/Angular (mit Vitest) oder reines HTML/CSS/JS nach den einfacheren Regeln?

**Empfohlen:** Angular + TypeScript + Vitest.

**Antwort:** Ja, Angular + TypeScript + Vitest.

**Folge:** Projekt wird eine Angular-Anwendung in `project-tres/`. Spiellogik in eigener, DOM- und
Angular-freier Datei; Unit-Tests sind Pflicht-Akzeptanzkriterium. Angular-CLI-Default-Testrunner ist
laut aktueller CLI-Dokumentation Vitest.

### Q2 – Epic 3: bauen oder nicht, und welche Richtung

**Frage:** Multiplayer, kleineres Eigen-Feature oder weglassen?

**Empfohlen:** Nach Epic 2 entscheiden; Ausgangsidee Bot-Schwierigkeitsstufen + Runden-Statistik in
`localStorage`; Multiplayer nur bei Zeit und Lust, dann mit eigenem kleinen Server.

**Antwort:** Ja.

**Folge:** Epic 1/2 werden so gebaut, dass ein späteres Feature andocken kann. Über Epic 3 wird erst nach
dem Epic-2-Review entschieden; die Detailplanung läuft dann über `/plan-custom-epic`.

### Q3 – Spielregeln im Produkt anzeigen

**Frage:** Regeln gar nicht, Kurzreferenz-Overlay oder zusätzlich Tooltips pro Sonderkarte?

**Empfohlen:** Button „Regeln" öffnet ausklappbares Overlay mit Kurzreferenz; zusätzlich kurze
Tooltips/Hint-Texte pro Sonderkarte; kein Onboarding-Zwang, Spiel startet sofort.

**Antwort:** Ja.

**Folge:** Ein Regel-Overlay (Ziel, Zugablauf, Sonderkarten, Stapeln, Tres-Ruf) und Sonderkarten-Tooltips
gehören zum Pflichtumfang. Das war die einzige ausdrücklich offene Härte-Frage des Plans.

### Q4 – Ziehen ohne passende Karte

**Frage:** Passende gezogene Karte automatisch legen oder Spieler:in entscheiden lassen?

**Empfohlen:** Spieler:in entscheidet; passende Karte wird spielbar markiert, „Zug beenden" erscheint.

**Antwort:** Ja.

**Folge:** Nach dem Ziehen bleibt der Zug offen, bis die Person die Karte legt oder den Zug beendet.

### Q5 – Bot-Tempo und Tres-Zeitfenster

**Frage:** Wie schnell spielen Bots, damit der Tres-Ruf ein faires Zeitfenster hat?

**Empfohlen:** ca. 0,8–1 s Pause pro Bot-Aktion, ca. 1,5 s Pause vor dem nächsten Zugbeginn.

**Antwort:** Ja.

**Folge:** Bot-Züge werden sichtbar getaktet; der Tres-Ruf bleibt bis zum tatsächlichen Zugbeginn der
nächsten Person aktiv.

## Beschlüsse

1. Stack: Angular + TypeScript + Vitest, Anwendung in `project-tres/`.
2. Epic 3: nach Epic 2 entscheiden; bevorzugte Richtung ist ein kleines Feature ohne Backend
   (Bot-Schwierigkeit und/oder `localStorage`-Statistik), Multiplayer nur optional mit eigenem Server.
3. Spielregeln werden im Produkt angezeigt (Overlay + Sonderkarten-Tooltips).
4. Nach dem Ziehen entscheidet die Spieler:in, ob die passende Karte gelegt wird; sonst Zug beenden.
5. Bots spielen mit sichtbarer Verzögerung; Tres-Zeitfenster reicht bis zum nächsten Zugbeginn.

## Frontier / Nächste Runde

Durch Q1 (Angular) sind Detailentscheidungen freigeschaltet:

- Angular-Aufbau: Standalone-Komponente + reine Logik-Datei + State-Service mit Signals; zoneless?
- Einstieg: Start-Screen mit Bot-Anzahl (1–3) oder Auswahl im Spiel?
- Layout: klassische Tischanordnung (Gegner oben, Ablage mittig, eigene Hand unten), responsiv?
- Gestaltungsrichtung der neutralen Karten (Farbpalette, Symbol je Farbe).

Durch Q2 (Epic 3) bleibt offen, aber nicht jetzt entscheidbar: konkrete Feature-Wahl nach Epic 2.

## Änderungsprotokoll

| Spec | Inhalt | Status |
| ---- | ------ | ------ |
| 1 | Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo | Antworten eingearbeitet |
