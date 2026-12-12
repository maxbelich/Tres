# 0001 - Angular mit Vitest als Stack

## Status

Akzeptiert

## Kontext

Der Plan lässt zwei Stufen zu: TypeScript/Angular mit automatisierten Tests oder reines HTML/CSS/JS
ohne Tests. Die gehärtete Spec (spec1.md, Q1) entscheidet Angular. Für Angular ist Vitest der
Standard-Testrunner der CLI (bestätigt in der aktuellen Angular-CLI-Dokumentation), was die im Plan
geforderte Unit-Test-Abdeckung der Spiellogik ohne Zusatzaufwand ermöglicht.

## Entscheidung

Angular + TypeScript + SCSS, Testrunner Vitest. Die Anwendung liegt vollständig in `project-tres/`.
Keine UI-Bibliothek, keine State-Bibliothek, kein Backend.

## Konsequenzen

- Positiv: typisierte Spiellogik, Pflicht-Tests ohne Zusatz-Setup, gute Grundlage für Epic 3.
- Positiv: Angular-Kenntnisse aus dem Lernstand werden vertieft und sind bewerbungsrelevant.
- Negativ: mehr Grundgerüst als bei reinem HTML/JS; das Projekt braucht eine eigene `package.json`
  und Build-/Testbefehle.
- Neutral: Das Kartendesign wird selbst gestaltet; Angular bringt keine passenden Komponenten mit.
