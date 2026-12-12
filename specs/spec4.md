# Spec 4 – Epic 3: Statistik und Bot-Schwierigkeiten

## Meta

- **Nummer:** 4
- **Erstellt:** 2026-12-12
- **Status:** Antworten eingearbeitet, Frontier leer
- **Quelle:** `project-tres/specs/spec1.md` (Q2: Epic 3 nach Epic 2 entscheiden) und `project-tres/specs/spec3.md`

## Ausgangslage

Epic 1 (Spielkern) und Epic 2 (Bots, Tres-Ruf, Accessibility) sind umgesetzt und reviewt. Epic 3 war im
Plan bewusst offen. Die Planung über `/plan-custom-epic` hat Zielbild, Kenntnisstand und Ressourcen
geklärt.

### Ausgangslage der Teilnehmerin / des Teilnehmers

- **Stack:** Angular 22, TypeScript, SCSS, Vitest; kein Backend in Epic 1/2.
- **Kenntnisstand:** Frontend-Schwerpunkt mit Angular/TypeScript/SCSS; Quereinsteiger, sicher genug für
  Services, Signals und Unit-Tests.
- **Ressourcen:** kein Server, kein Backend-as-a-Service, kein Konto und keine Kosten für Epic 3 nötig –
  alles läuft im Browser über `localStorage`.
- **Zeitrahmen:** offen, Qualität vor Tempo.
- **Gewählte Optionen:** eine Bot-Heuristik mit Schwierigkeitsparameter; Statistik als Ergebnis-Historie
  mit Auswertung; eigener Statistik-Bereich statt Anzeige im Start-Screen.
- **Ausdrücklich nicht in Epic 3:** Multiplayer (wird ggf. Epic 4), Sound und Politur (ggf. Epic 5).

## Design-Tree dieser Runde

### Q1 – Bot-Stufen

**Frage:** Was unterscheidet Leicht, Normal und Stark?

**Empfohlen:** Leicht spielt zufällig unter den legalen Karten und wählt eine zufällige Wild-Farbe;
Normal nutzt die bestehende Heuristik; Stark spielt zuerst Zahlen, spart Wild-Karten, setzt Skip/Draw
bevorzugt gegen die nächste Person mit wenigen Karten und wählt die Farbe nach der stärksten eigenen
Farbe. Alle Stufen stapeln bei offener Strafe und rufen automatisch „Tres!“.

**Antwort:** Ja.

**Folge:** `chooseBotCard`/`chooseBotColor` erhalten einen Schwierigkeitsparameter. Kein Blick in fremde
Hände; nur öffentliche Kartenzahlen dürfen die Wahl beeinflussen.

### Q2 – Einstellungen merken

**Frage:** Sollen Bot-Anzahl und Schwierigkeit gespeichert werden?

**Empfohlen:** Ja, zuletzt gewählte Werte in `localStorage` merken (eigener Schlüssel, getrennt von der
Statistik). Erster Start: 2 Bots, Normal. Ohne Speicherbarkeit bleibt der Standard.

**Antwort:** Ja.

**Folge:** Ein Settings-Schlüssel `tres.settings.v1` speichert `{ botCount, difficulty }`.

### Q3 – Welche Runden zählen

**Frage:** Welche Partien gehen in die Statistik ein?

**Empfohlen:** Jede zu Ende gespielte Runde, Sieg wie Niederlage, mit Datum, Bot-Anzahl, Schwierigkeit
und Ergebnis. Abbrechen über „Einstellungen ändern“ zählt nicht. „Neue Runde“ ist eine neue Partie.

**Antwort:** Ja.

**Folge:** Der Eintrag entsteht genau einmal, wenn ein Gewinner feststeht.

### Q4 – Kennzahlen

**Frage:** Welche Statistik wird angezeigt?

**Empfohlen:** Partien, Siege, Niederlagen, Siegquote, aktuelle und beste Siegesserie, Aufschlüsselung pro
Schwierigkeit sowie die letzten 10 Runden. Dazu ein Reset-Button mit Sicherheitsabfrage. Keine Diagramme.

**Antwort:** Ja.

**Folge:** Die Werte werden aus der Historie berechnet, nicht als separate Zähler gespeichert.

### Q5 – Robustheit der Speicherung

**Frage:** Wie wird mit Speicherproblemen umgegangen?

**Empfohlen:** Versionierter Schlüssel `tres.stats.v1`, maximal 50 Runden, ungültige Daten werden ignoriert
und leer ersetzt. Ohne `localStorage` bleibt das Spiel voll spielbar; nur Statistik und gemerkte
Einstellungen entfallen, ohne Fehlermeldung.

**Antwort:** Ja.

**Folge:** Ein kleiner `StatsService` kapselt Lesen, Schreiben und Auswerten; die Spiellogik bleibt
unberührt.

### Q6 – Anzeige

**Frage:** Wo erscheinen Statistik und Schwierigkeitsauswahl?

**Empfohlen:** Start-Screen erhält einen „Statistik“-Button, der einen eigenen Statistik-Bereich öffnet
(mit Zurück und Zurücksetzen). Die Bot-Auswahl bekommt eine Schwierigkeitsauswahl Leicht/Normal/Stark.
Der Endscreen zeigt eine Ergebniszeile wie „Sieg gegen 2 Bots auf Normal“.

**Antwort:** Ja.

**Folge:** Der Statistik-Bereich ist ein Overlay im Stil der Regelansicht, keine eigene Route. Zurücksetzen
betrifft nur die Statistik, nicht die gemerkten Einstellungen.

## Beschlüsse

1. Drei Bot-Stufen mit einer parametrisierten Heuristik; alle stapeln und rufen automatisch „Tres!“.
2. Bot-Anzahl und Schwierigkeit werden in `tres.settings.v1` gemerkt (Standard 2/Normal).
3. Nur abgeschlossene Runden werden erfasst, einmal pro Runde, mit Datum, Bot-Anzahl, Schwierigkeit und
   Ergebnis; Abbrüche zählen nicht.
4. Statistik zeigt Partien, Siege, Niederlagen, Quote, aktuelle/beste Serie, Werte pro Schwierigkeit und
   die letzten 10 Runden; Reset mit Sicherheitsabfrage.
5. `localStorage`-Daten sind versioniert, auf 50 Runden begrenzt und werden bei Fehlern verworfen; ohne
   Speicher bleibt das Spiel nutzbar.
6. Eigener Statistik-Bereich vom Start-Screen; Schwierigkeitsauswahl neben der Bot-Auswahl; Ergebniszeile
   am Rundenende.
7. Multiplayer bleibt Epic 4, Politur/Sound Epic 5.

## Frontier / Nächste Runde

Leer. Alle Entscheidungen für Epic 3 sind getroffen; offen bleiben nur Implementierungsdetails, die
während der Umsetzung als ADR festgehalten werden.

## Änderungsprotokoll

| Spec | Inhalt | Status |
| ---- | ------ | ------ |
| 1 | Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo | Antworten eingearbeitet |
| 2 | Angular-Aufbau, Einstieg, Layout, Gestaltung, Startspieler | Antworten eingearbeitet |
| 3 | Testumfang, Reload, UI-Bibliothek, Sound/Animationen | Antworten eingearbeitet, Frontier leer |
| 4 | Epic 3: Bot-Stufen, Statistik, Speicherung, Anzeige | Antworten eingearbeitet, Frontier leer |
