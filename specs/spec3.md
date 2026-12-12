# Spec 3 – tres: Testumfang, Reload, UI-Bibliothek, Sound/Animationen

## Meta

- **Nummer:** 3
- **Erstellt:** 2026-12-12
- **Status:** Antworten eingearbeitet, Frontier leer
- **Quelle:** `project-tres/specs/spec2.md`

## Ausgangslage

Runde 2 legte Angular-Aufbau, Start-Screen, Layout, Gestaltung und Startspieler fest. Offen blieben der
Testumfang, das Verhalten bei einem Reload, die Frage nach einer UI-Bibliothek und der Umgang mit Sound
und Animationen.

## Design-Tree dieser Runde

### Q11 – Testumfang

**Frage:** Nur Logik-Unit-Tests, zusätzlich Komponenten-Tests, oder auch E2E?

**Empfohlen:** Unit-Tests für `game-logic.ts` plus ein kleiner Komponenten-Test für den Tres-Button;
kein E2E; Anzeige manuell im Browser prüfen.

**Antwort:** Ja.

**Folge:** Die Akzeptanzkriterien des Plans (Matching, Sonderkarten, Stapeln, Ruf-Strafe, Nachmischen,
Rundenende) werden per Vitest abgedeckt. Die UI wird zusätzlich manuell durchgespielt.

### Q12 – Reload-Verhalten

**Frage:** Laufende Partie nach Reload fortsetzen oder neu starten?

**Empfohlen:** Start-Screen, keine Persistenz.

**Antwort:** Ja.

**Folge:** Kein `localStorage` in Epic 1/2. Eine spätere Wiederaufnahme wäre ein Epic-3-Kandidat.

### Q13 – UI-Bibliothek

**Frage:** Eigenes SCSS, Angular Material oder andere Bibliothek?

**Empfohlen:** Eigenes SCSS, keine UI-Bibliothek.

**Antwort:** Ja.

**Folge:** Karten, Dialoge und Layout werden selbst gestaltet; keine zusätzliche Abhängigkeit außer
Angular selbst und Vitest.

### Q14 – Sound und Animationen

**Frage:** Sound und/oder animierte Karten, oder ruhige CSS-Übergänge?

**Empfohlen:** Nur dezente CSS-Übergänge; kein Sound im Pflichtumfang.

**Antwort:** Ja.

**Folge:** Keine Audio-Dateien, keine Animationsbibliothek. Sound bleibt Epic-3-Option.

## Beschlüsse

1. Tests: Vitest-Unit-Tests für die Spiellogik, ein Komponenten-Test für den Tres-Button, kein E2E;
   manuelle Browser-Prüfung zusätzlich.
2. Keine Persistenz über einen Reload hinweg; Reload führt zum Start-Screen.
3. Eigenes SCSS, keine UI-Bibliothek.
4. Nur dezente CSS-Übergänge, kein Sound im Pflichtumfang.

## Frontier / Nächste Runde

Leer. Alle Zweige des Design-Baums sind besucht. Offen bleibt bewusst nur die Feature-Wahl für Epic 3
(nach dem Epic-2-Review, über `/plan-custom-epic`).

## Änderungsprotokoll

| Spec | Inhalt | Status |
| ---- | ------ | ------ |
| 1 | Stack, Epic-3-Richtung, Regeln-Anzeige, Zieh-Verhalten, Bot-Tempo | Antworten eingearbeitet |
| 2 | Angular-Aufbau, Einstieg, Layout, Gestaltung, Startspieler | Antworten eingearbeitet |
| 3 | Testumfang, Reload, UI-Bibliothek, Sound/Animationen | Antworten eingearbeitet, Frontier leer |
