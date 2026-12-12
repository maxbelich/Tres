# 0005 - Statistik-Historie und Bot-Schwierigkeit

## Status

Akzeptiert

## Kontext

Epic 3 ergänzt eine Rundenstatistik und drei Bot-Schwierigkeiten, ohne Backend. Die Statistik muss
fehlertolerant speichern (privater Modus, voller Speicher, kaputte Daten) und darf die Spiellogik nicht
verändern. Für die Schwierigkeiten waren drei Wege offen: eine parametrisierte Heuristik, drei getrennte
Strategien oder reine Wahrscheinlichkeitsänderungen.

## Entscheidung

1. **Bot-Schwierigkeit:** Ein `BotDifficulty`-Parameter (`easy | normal | strong`) steuert dieselbe
   Heuristik in `game/bot.ts`. Alle Stufen stapeln bei offener Strafe und rufen automatisch „Tres!“.
   Leicht wählt zufällig; Normal nutzt die bisherige Logik; Stark spielt zuerst Zahlen, spart Wild-Karten
   und setzt Skip/Draw bevorzugt bei wenigen Karten der nächsten Person ein.
2. **Statistik:** `game/stats.ts` speichert eine versionierte Historie der letzten 50 Runden
   (`tres.stats.v1`) und berechnet alle Kennzahlen daraus (`summarize`). Es gibt keine separaten Zähler.
3. **Einstellungen:** Bot-Anzahl und Schwierigkeit liegen getrennt unter `tres.settings.v1` und bleiben
   bei einem Statistik-Reset erhalten.
4. **Fehlertoleranz:** Lesen und Schreiben sind gekapselt und mit `try/catch` abgesichert. Ungültige
   Daten werden verworfen; ohne `localStorage` bleibt das Spiel voll nutzbar, nur Statistik und gemerkte
   Einstellungen entfallen.
5. **Erfassung:** `GameService` erfasst ein Ergebnis genau einmal beim Übergang zu einem Gewinner
   (`applyState`), mit den Einstellungen, mit denen die Runde gestartet wurde. Abbrüche erzeugen keinen
   Eintrag.
6. **Anzeige:** Ein eigener `StatsDialogComponent` liest den reaktiven `StatsService`; das Start-Screen
   zeigt die Schwierigkeitsauswahl, der Endscreen eine Ergebniszeile.

## Konsequenzen

- Positiv: Die Statistik ist ohne Backend und ohne Änderung der reinen Spiellogik möglich.
- Positiv: Neue Kennzahlen lassen sich aus der Historie ableiten, ohne das Speicherformat zu ändern.
- Negativ: Die Historie ist auf 50 Runden begrenzt. Dadurch bezieht sich auch die „beste Serie" nur auf
  diese 50 Runden; die Oberfläche weist darauf hin.
- Negativ: Statistik und Einstellungen gelten nur pro Browser/Gerät. Löschen der Seitendaten entfernt sie.
- Neutral: Ein späterer Multiplayer-Modus (Epic 4) müsste Ergebnisse serverseitig erfassen.
