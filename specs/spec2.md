# Spec 2 – tres: Angular-Aufbau, Einstieg, Layout, Gestaltung, Startspieler

## Meta

- **Nummer:** 2
- **Erstellt:** 2026-12-12
- **Status:** Antworten eingearbeitet
- **Quelle:** `project-tres/specs/spec1.md`

## Ausgangslage

Runde 1 legte Stack (Angular + TypeScript + Vitest), Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten und
Bot-Tempo fest. Damit sind die Angular-Detailentscheidungen und das Spielerlebnis freigeschaltet.

## Design-Tree dieser Runde

### Q6 – Angular-Aufbau / Zustandshaltung

**Frage:** Reine Logik-Funktionen + State-Service mit Signals, Zustand in der Komponente, oder NgRx?
Zusätzlich: zoneless oder zone.js?

**Empfohlen:** `game-logic.ts` (reine Funktionen) + schlanker `GameService` mit Angular-Signal und
zoneless Angular; Komponente rendert nur.

**Antwort:** Ja.

**Folge:** Drei-Schichten-Aufbau: Logik (DOM-/Angular-frei, getestet), Service (hält `signal<GameState>`,
ruft Logik auf), Komponente (Template + Events). Kein NgRx.

### Q7 – Einstieg und Bot-Anzahl

**Frage:** Start-Screen mit Bot-Auswahl, sofort mit Default starten, oder Start-Screen nur beim ersten Mal?

**Empfohlen:** Start-Screen mit „1 / 2 / 3 Bots" und „Spiel starten"; nach dem Sieg „Neue Runde" mit
denselben Einstellungen plus „Einstellungen ändern".

**Antwort:** Ja.

**Folge:** Der Spielbildschirm bleibt frei von Konfiguration; die Bot-Anzahl ist vor jedem Spiel wählbar.

### Q8 – Layout und kleine Bildschirme

**Frage:** Klassische Tischanordnung oder einfacher vertikaler Aufbau? Wie verhält sich die Hand auf dem
Handy?

**Empfohlen:** Klassische Tischanordnung, responsive; eigene Hand auf schmalen Bildschirmen horizontal
scrollbar, Bots als kompakte Chips.

**Antwort:** Ja.

**Folge:** Ein Layout für Desktop und Mobile, nur responsives CSS, kein separater Mobile-Build.

### Q9 – Gestaltungsrichtung der Karten

**Frage:** Ruhig-modern (dunkler Tisch), hell-flat oder bunt-verspielt?

**Empfohlen:** Ruhig-modern: dunkler Hintergrund, helle Karten, vier klar getrennte Farben, pro Farbe ein
eigenes geometrisches Symbol plus Farbkürzel.

**Antwort:** Ja.

**Folge:** Neutrales, eigenständiges Design; Farbe ist nie das einzige Unterscheidungsmerkmal. Feinschliff
im Design-Durchgang von Epic 2.

### Q10 – Startspieler der Runde

**Frage:** Zufällig, immer Mensch, immer erster Bot?

**Empfohlen:** Zufällig, sichtbar angesagt.

**Antwort:** Ja.

**Folge:** Die Startperson wird zufällig ermittelt und über die bestehende `aria-live`-Ansage mitgeteilt.

## Beschlüsse

1. Aufbau: reine Logik-Datei + `GameService` mit Signals, zoneless Angular, keine State-Bibliothek.
2. Start-Screen mit Bot-Anzahl 1–3; „Neue Runde" behält die Einstellungen, „Einstellungen ändern" führt
   zurück zum Start-Screen.
3. Klassische Tischanordnung, responsiv, Hand auf dem Handy horizontal scrollbar.
4. Gestaltung: ruhig-modern, dunkler Tisch, helle Karten, geometrisches Symbol + Kürzel pro Farbe.
5. Startspieler:in wird zufällig bestimmt und angesagt.

## Frontier / Nächste Runde

- Testumfang: nur Logik-Unit-Tests oder zusätzlich Komponenten-Tests? E2E nötig?
- Verhalten bei Reload: Spiel fortsetzen oder neu starten?
- UI-Bibliothek: eigenes SCSS oder Angular Material?
- Extras: Sound und Animationen im Pflichtumfang oder nicht?

## Änderungsprotokoll

| Spec | Inhalt | Status |
| ---- | ------ | ------ |
| 1 | Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo | Antworten eingearbeitet |
| 2 | Angular-Aufbau, Einstieg, Layout, Gestaltung, Startspieler | Antworten eingearbeitet |
