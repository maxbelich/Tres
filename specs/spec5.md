# Spec 5 – Epic 4: Mehrspieler über Raum-Code

## Meta

- **Nummer:** 5
- **Erstellt:** 2026-12-12
- **Status:** Antworten eingearbeitet, Frontier leer
- **Quelle:** `project-tres/specs/spec4.md`, Plan Abschnitt 7.1

## Ausgangslage

Epic 1–3 sind umgesetzt. Epic 4 ist der Mehrspieler-Modus. `/plan-custom-epic` hat Zielbild,
Kenntnisstand und Ressourcen geklärt. Ergebnis: Node/TypeScript-Server mit der **gemeinsamen**
Spiellogik (keine Duplikate), HTTP-Polling, Räume im Speicher, Hosting über Render Free und GitHub Pages.

### Ausgangslage der Teilnehmerin / des Teilnehmers

- **Stack:** Angular/TypeScript/SCSS, Vitest; Django/DRF-Erfahrung (Kanban-Backend); Supabase-Realtime
  ausprobiert, aber kein nutzbares Projekt.
- **Ressourcen:** statisches Hosting für das Frontend; kein eigener Server, keine VM, kein bezahlter
  Dienst. Render Free (ohne Kreditkarte) und GitHub Pages (öffentliches Repo) sind verfügbar.
- **Zeitrahmen:** offen.
- **Gewählte Option:** Node-Server, der die bestehenden reinen Spiellogik-Dateien wiederverwendet;
  Polling statt WebSockets; Raum-Code, 2–4 Spieler, Bots füllen leere Plätze, keine Konten/Chat/Zuschauer.
- **Nicht in Epic 4:** öffentliche Räume, Konten, Chat, Zuschauer, Mehrspieler-Statistik, Turnierlogik.

## Design-Tree dieser Runde

### Q1 – Raumablauf

**Frage:** Wer erstellt/startet, wie viele Spieler, wann füllen Bots auf?

**Empfohlen:** Ersteller:in gibt Namen und Gesamtzahl (2–4) an, erhält einen 5-stelligen Code; andere
treten mit Code und Namen bei; Start ab mindestens 2 Menschen; leere Plätze werden beim Start mit Bots
gefüllt; nach dem Start kein neuer Beitritt, nur Wiedereinstieg.

**Antwort:** Ja.

**Folge:** Keine öffentliche Lobby, kein Chat, keine Zuschauer.

### Q2 – Wiedereinstieg und Raum-Lebensdauer

**Frage:** Wie kommen Verlorene zurück, wie lange lebt ein Raum?

**Empfohlen:** Geheimes Token im `sessionStorage`, Raumcode in der URL; Reload tritt demselben Platz bei.
Raum endet 30 Minuten nach der letzten Aktion; Server-Neustart beendet alle Räume. Bei Verbindungsverlust
übernimmt nach 60 Sekunden ein Bot; Rückkehr übernimmt den Platz zurück.

**Antwort:** Ja.

**Folge:** Hängende Partien werden vermieden, ohne Konten oder Datenbank.

### Q3 – „Tres!“ mit mehreren Menschen

**Frage:** Wie funktioniert der Ruf bei mehreren echten Spielern?

**Empfohlen:** 2 Sekunden Countdown nach der vorletzten Karte; nur die eigene Person ruft für sich; handelt
die nächste Person vorher oder läuft die Zeit ab, gibt es 2 Strafkarten. Kein Anschwärzen anderer.

**Antwort:** Ja.

**Folge:** Der Server führt das Zeitfenster; die Oberfläche zeigt den Countdown.

### Q4 – Statistik

**Frage:** Zählen Mehrspieler-Runden in die lokale Statistik?

**Empfohlen:** Nein; die Statistik bleibt Einzelspiel gegen Bots. Eine eigene Mehrspieler-Statistik wäre
ein späteres Feature.

**Antwort:** Ja.

**Folge:** Keine Änderung an `StatsService`/Speicherformat in Epic 4.

### Q5 – Bots im Mehrspieler

**Frage:** Welche Schwierigkeit haben die auffüllenden Bots?

**Empfohlen:** Die vom Ersteller gewählte Schwierigkeit gilt für alle Bots im Raum und ist in der Lobby
sichtbar.

**Antwort:** Ja.

**Folge:** Keine zusätzliche Lobby-Einstellung.

## Beschlüsse

1. Raum-Code, 2–4 Spieler, Start ab 2 Menschen, Bots füllen beim Start auf.
2. Token + Raumcode für Wiedereinstieg; Raum 30 Minuten nach letzter Aktion; Bot übernimmt nach 60 Sekunden
   Verbindungsverlust.
3. Tres-Fenster 2 Sekunden, Selbst-Ruf, Server erzwingt die Strafe.
4. Keine Mehrspieler-Statistik in Epic 4.
5. Bots übernehmen die Schwierigkeit des Erstellers.
6. Der Ersteller ist nur Organisator; verlässt er die Lobby, schließt der Raum. In der Lobby darf jeder
   verlassen, im Spiel gibt es keinen Verlassen-Button.
7. Anzeigename 1–16 Zeichen (Buchstaben, Zahlen, Leerzeichen, `-`, `_`), HTML escaped, keine doppelten
   Namen im Raum; Name wird lokal gemerkt.
8. Deployment: GitHub Pages `https://maxbelich.github.io/Tres/` mit `--base-href=/Tres/`; Render-Dienst
   `tres-server` → `https://tres-server.onrender.com`; API-Adresse lokal `http://localhost:3000`,
   produktiv die Render-URL; kein Custom-Domain; Server liegt im selben Repo unter `server/`.
9. Verbindungs-UX: Polling jede Sekunde bei sichtbarem Tab; Offline-Hinweis und Retry; nach 10 Sekunden
   Rückkehr ins Menü (Raum bleibt); automatischer Wiedereintritt über Code + Token; Bot-Übernahme wird
   angezeigt; Server-Neustart → „Raum nicht mehr vorhanden“; Kaltstart-Hinweis „Server startet …“ nach
   2 Sekunden ohne Antwort.

## Frontier / Nächste Runde

Leer. Alle Entscheidungen für Epic 4 sind getroffen; offen bleiben nur Implementierungsdetails
(Raum-API, Zeitgeber, Personalisierung der Zustände), die während der Umsetzung als ADR festgehalten
werden.

## Änderungsprotokoll

| Spec | Inhalt | Status |
| ---- | ------ | ------ |
| 1 | Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo | Antworten eingearbeitet |
| 2 | Angular-Aufbau, Einstieg, Layout, Gestaltung, Startspieler | Antworten eingearbeitet |
| 3 | Testumfang, Reload, UI-Bibliothek, Sound/Animationen | Antworten eingearbeitet, Frontier leer |
| 4 | Epic 3: Bot-Stufen, Statistik, Speicherung, Anzeige | Antworten eingearbeitet, Frontier leer |
| 5 | Epic 4: Raumablauf, Reconnect, Tres, Statistik, Bots, Lobby, Namen, Deployment, Verbindungs-UX | Antworten eingearbeitet, Frontier leer |
