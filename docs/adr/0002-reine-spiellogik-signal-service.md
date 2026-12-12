# 0002 - Reine Spiellogik mit Signal-Service

## Status

Akzeptiert

## Kontext

Die Architektur-Regel des Plans verlangt, dass die Spiellogik (gültige Züge, Effekte, Stapeln, Ruf,
Rundenende) in einer eigenen Datei ohne DOM- und Angular-Abhängigkeit liegt und als reine Funktionen
beziehungsweise State-Machine arbeitet (State rein, neuer State raus). Gleichzeitig braucht die
Oberfläche einen reaktiven Spielzustand.

Optionen waren: Zustand direkt in der Komponente, ein Signal-Service mit reiner Logik darunter, oder
eine State-Bibliothek wie NgRx.

## Entscheidung

Drei Schichten:

1. `game/cards.ts` - Kartentypen, Deck-Erzeugung, Mischen (Zufallsquelle injizierbar).
2. `game/game-logic.ts` - reine Reducer-Funktionen (`createGame`, `playCard`, `drawCard`,
   `takePenalty`, `endTurn`), die einen neuen `GameState` zurückgeben. Keine Angular- oder DOM-Imports.
3. `game/game.service.ts` - Angular-Service mit einem `signal<GameState>`, ruft die Reducer auf und
   stellt abgeleitete Signale für die Oberfläche bereit.

Die Komponente enthält ausschließlich Darstellung und Event-Weiterleitung. Kein NgRx: Der Zustand ist
klein, ein Reducer plus Signal reicht (YAGNI).

## Konsequenzen

- Positiv: Die komplette Regel-Logik ist ohne Browser per Vitest testbar.
- Positiv: Die UI kann später (Epic 3) durch eine andere Darstellung oder einen Server ersetzt werden,
  ohne die Regeln zu duplizieren.
- Negativ: Etwas mehr Dateien als ein Ein-Datei-Ansatz.
- Neutral: Der Service bleibt die einzige Stelle, die Zustand hält.
