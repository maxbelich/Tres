# 0003 - Platzhalter-Gegner in Epic 1

## Status

Akzeptiert

## Kontext

Epic 1 umfasst den Spielkern und die Regeln, Epic 2 die konfigurierbaren Bots und den „Tres!"-Ruf. Eine
Partie braucht aber von Anfang an eine zweite Spielpartei, sonst lassen sich Skip, Reverse oder Strafen im
Browser nicht prüfen. Gleichzeitig soll Epic 1 keine Bot-Heuristik vorwegnehmen, die in Epic 2 spezifiziert
wird.

## Entscheidung

Die Spiellogik ist von Beginn an für 2–4 Spieler ausgelegt. Die Oberfläche startet in Epic 1 mit genau
zwei Spielparteien: der menschlichen Person und einem Platzhalter-Gegner. Der Platzhalter spielt nach
kurzer Verzögerung die erste legale Karte, stapelt bei offener Strafe, wenn möglich, und zieht sonst oder
nimmt die Strafe auf. Er sieht ausschließlich die eigene Hand.

## Konsequenzen

- Positiv: Das Spiel ist in Epic 1 im Browser vollständig durchspielbar; alle Regeln lassen sich prüfen.
- Positiv: Die Engine ist bereits mehrspielerfähig; Epic 2 muss nur Auswahl und Heuristik ergänzen.
- Negativ: Der Platzhalter spielt nicht taktisch. Das ist bewusst temporär und im Changelog vermerkt.
- Neutral: Start-Screen, Bot-Auswahl und „Tres!"-Ruf bleiben Epic 2.
