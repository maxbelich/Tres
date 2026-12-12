# Changelog – tres

## [2026-12-12] – Epic 3

- Drei Bot-Schwierigkeiten: Leicht, Normal, Stark (Stark spart Wild-Karten und nutzt Skip/Draw gezielt)
- Bot-Anzahl und Schwierigkeit werden im Browser gemerkt
- Statistik-Bereich mit Partien, Siegen, Niederlagen, Siegquote, Serien, Werten pro Schwierigkeit und letzten 10 Runden
- Ergebniszeile am Rundenende; Statistik zurücksetzen mit Sicherheitsabfrage
- Speicherung robust gegen kaputte Daten und nicht verfügbaren `localStorage`

## [2026-12-12] – Epic 2

- 1–3 Bots vor dem Spiel wählbar (Standard: 2)
- Bot-Heuristik: Sonderkarten bevorzugt, eigene Mehrheitsfarbe gehalten, Stapeln (Draw Two vor Wild Draw Four)
- „Tres!"-Ruf für die spielende Person mit 1,5-Sekunden-Fenster; vergessen kostet 2 Strafkarten
- Tres-Fenster schließt auch nach Skip/Reverse korrekt; Handeln ohne Ruf löst die Strafe aus
- Bots rufen automatisch und werden angekündigt
- Accessibility-Durchgang: Fokus in Dialogen, Escape zum Schließen, Live-Ansagen, Tooltips für Sonderkarten
- Regel-Overlay um den Tres-Ruf erweitert
- Sonderkarten-Tooltips und Bot-Auswahl im Start-Screen

## [2026-12-12] – Epic 1

- Spielkern für eine Partie gegen einen Platzhalter-Gegner hinzugefügt
- Kartenverteilung mit 7 Handkarten je Person, Startkarte ist immer eine Zahlkarte
- Karten legen nach Farbe, Zahl oder Symbol; Wild-Karten mit Farbwahl
- Sonderkarten Aussetzen, Drehen, +2, Farbe und Farbe +4 inklusive Stapeln und Strafe aufnehmen
- Ziehen nur ohne passende Karte; passende gezogene Karte kann direkt gelegt werden
- Nachmischen des Ablagestapels, Rundenende und „Neue Runde"
- Spielregeln als Overlay; Karten mit eigenem Symbol und Kürzel je Farbe
- Responsives Tischanordnung für Desktop und Handy, Tastatur-Fokus und Live-Ansage des Zugs

Hinweis: Der Gegner in Epic 1 ist ein einfacher Platzhalter (spielt die erste legale Karte). Die geplante
Bot-Heuristik, 1–3 wählbare Bots und der „Tres!"-Ruf folgen in Epic 2.
