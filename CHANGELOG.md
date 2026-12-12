# Changelog – tres

## [2026-12-12] – Handy- & Design-Feinschliff

- Ein-Bildschirm-Layout für Smartphones (`100dvh`): kompakte 1-Zeilen-Topbar mit SVG-Icons, 1-Zeilen-Gegnerleiste und unten angedockte Hand (`position: sticky`) mit Safe-Area-Abstand (`env(safe-area-inset-bottom)`)
- Touch-Ergonomie: spielbare Karten sind auch ohne Hover leicht angehoben, überlappender Kartenfächer bei vielen Karten, `touch-action: manipulation` und Hover-Tooltips nur auf Mausgeräten
- „Tres!“-Banner in Daumen-Nähe direkt über den Aktionen/Handkarten platziert
- Gemeinsame Design-Tokens in `styles.scss` für identische Kartengrößen, Farben und Abstände in Einzel- und Mehrspieler
- Kurze Ablege-Animation auf dem Ablagestapel bei Kartenwechsel (`prefers-reduced-motion`-konform)
- Gemeinsamer nativer `<dialog>` für die Wild-Farbauswahl, `tabular-nums` für ruhige Zahlen sowie `theme-color` & `viewport-fit=cover`

## [2026-12-12] – Punktewertung & Feinschliff

- Punktezähler für Einzel- und Mehrspieler: Zahlenkarten 1:1 (0–9), Sonderkarten (Aussetzen, Drehen, +2) = 20 Punkte, Wild-Karten (Farbe wählen, +4) = 50 Punkte; der Sieger erhält die Punkte aller gegnerischen Restkarten
- Detaillierte Restkarten-Aufschlüsselung und fortlaufender Gesamtpunktestand über mehrere Runden (Einzelspiel & Mehrspieler)
- Handwert-Anzeige („X Karten · Y Pkt.“) und Punktestatistik (Gesamtpunkte, beste Runde, Ø Punkte pro Sieg)
- Mehrspieler-Rematch („Nächste Runde starten“) im selben Raum mit fortlaufendem Punktestand
- Einladungslinks (`?room=CODE`) zum direkten Beitreten sowie Kopier-Buttons für Code und Link mit Live-Feedback
- Wild-Farbwahl im Mehrspieler abbrechbar (`cancel-wild` / Escape); Formular-Bestätigung per Enter
- Render-Kaltstart-Vorabweckruf (`/api/health`) und Kaltstart-Hinweis auch beim Erstellen/Beitreten
- Klickbarer Nachziehstapel, prominente `+X`-Strafanzeige, Aktionsverlauf (`lastAction`), Hand-Sortierung (umschaltbar), Menü-/Regeln-Zugriff im Spiel, optionale Web-Audio-Soundeffekte und natives `<dialog>` für Regeln & Statistik
- Starke Bots werfen nun bevorzugt höhere Zahlenkarten zuerst ab, um gegnerische Punkte zu minimieren

## [2026-12-12] – Epic 4

- Mehrspieler über Raumcode für 2–4 Personen; freie Plätze werden beim Start mit Bots gefüllt
- Gemeinsame Spiellogik für Client und Server unter `shared/game/` (keine doppelten Regeln)
- Node-Server mit personalisierten Zuständen, Polling, Wiedereinstieg per Token und Bot-Übernahme nach Verbindungsverlust
- „Tres!“-Fenster auch im Mehrspieler (2 Sekunden, serverseitig durchgesetzt)
- Lobby mit Raumcode, Deployment-Konfiguration für Render und GitHub Pages

## [2026-12-12] – Design-Polish

- Karten haben überall dieselbe Größe (Hand, Ablage, Nachziehstapel) und springen beim Spielen nicht mehr
- Karteninhalt skaliert passend zur Karte, dadurch einheitliche Proportionen bei jeder Fenstergröße
- Spieltisch, Gegneranzeige, Zug-Anzeige, Aktionsfarbe und Handkarten optisch aufgewertet
- Nicht spielbare Handkarten bleiben gut erkennbar statt stark ausgeblendet
- Dialoge mit weichem, unscharfem Hintergrund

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
