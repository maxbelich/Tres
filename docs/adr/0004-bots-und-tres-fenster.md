# 0004 - Bot-Entscheidungen und Tres-Zeitfenster

## Status

Akzeptiert

## Kontext

Epic 2 ergänzt die Bot-Heuristik und den „Tres!"-Ruf. Beides hat eine Zeitkomponente: Bots sollen
plausibel und sichtbar ziehen, und das Ruf-Fenster endet, wenn die nächste Person ihren Zug beginnt.
Würde diese Zeitlogik in der Komponente liegen, wäre sie schlecht testbar und mit der reinen Spiellogik
vermischt.

## Entscheidung

1. Die Kartenwahl der Bots liegt in `game/bot.ts` als reine Funktionen (`chooseBotCard`, `chooseBotColor`)
   und nutzt ausschließlich die eigene Hand sowie den öffentlichen Spielzustand.
2. Der Spielzustand kennt nur das offene Tres-Fenster (`tresWindow`) und die Ruf-Strafe
   (`closeTresWindow`). Wann das Fenster schließt, taktet der `GameService`: Der Bot-Zug startet nach
   1,5 s, das Fenster wird unmittelbar davor geschlossen. Führt eine Skip- oder Reverse-Karte zum
   eigenen Folgezug, startet dort ein eigener Schließ-Timer; jede menschliche Aktion schließt ein noch
   offenes Fenster vorher. Ein vergessener Ruf wird dadurch in der reinen Logik als zwei Strafkarten
   abgewickelt, nicht im UI-Code.
3. Bots rufen automatisch; das Setzen von `lastTresCaller` ist Teil von `playCard` und damit testbar.

## Konsequenzen

- Positiv: Bot-Heuristik und Ruf-Regel sind ohne Browser testbar.
- Positiv: Das UI bleibt frei von Regel- und Zeitlogik; der Service ist die einzige Taktgeber-Schicht.
- Negativ: Das Zeitfenster hängt an einem Timer im Service und nicht an einem expliziten
  „Zugbeginn"-Ereignis. Eine spätere Mehrspieler- oder Server-Umsetzung muss diesen Übergang ersetzen.
