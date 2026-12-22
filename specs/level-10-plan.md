# Projekt-Spec – Level 10 für Max’ Games

## 1. Idee und Zielbild

Alle sammeln gleichzeitig für ihr eigenes Level. Wer eine passende Kombination auslegt,
darf seine übrigen Karten auch bei anderen unterbringen und damit die Runde beenden.
Wer noch sammelt, steht vor der Entscheidung, eine hilfreiche offene Karte zu nehmen
oder verdeckt nach einem Joker zu suchen. Der Fortschritt zählt über mehrere Runden.

Die Startseite bietet zwei direkte Einstiege mit Kartenfächern und Spielerzahl.
Tres behält seine Regeln, Statistik und Einladungen. Level 10 bekommt einen eigenen
Kartensatz, eine eigene Aufgabenfolge und eine eigene Wertung. Beides läuft ohne Konto.

## 2. Aufbau

- Solo spielt eine Person gegen 1–3 Bots. Voreingestellt sind zwei Bots.
- Online spielen 2–6 Menschen in einem privaten Raum.
- 116 Karten bilden das Deck. Die Zahlen 1–13 kommen je zweimal in vier Farben vor.
  Dazu kommen acht Sterne und vier Pausen.
- Jede Person bekommt zehn Handkarten. Eine Zahl beginnt die offene Ablage.
  Der Rest bleibt verdeckt. Das Startrecht wandert jede Runde einen Sitz weiter.
- Der Tisch zeigt pro Person Name, Level, Erfüllung, Handkartenzahl und bisherige Minuspunkte.
  Nur die eigenen Handkarten und ausgelegte Gruppen sind offen sichtbar.

## 3. Die zehn Aufgaben

Ein **Satz** besteht aus gleichen Zahlen. Eine **Folge** besteht aus lückenlos aufsteigenden
Zahlen ohne Wiederholung und ohne Sprung von 13 auf 1. Die Farben sind in beiden Fällen frei.
Bei einer **Farbgruppe** müssen alle Symbole übereinstimmen, die Zahlen sind beliebig.

| Level | Aufgabe | Beispiel |
| --- | --- | --- |
| 1 | Paar und Dreierfolge | 7, 7 und 2–4 |
| 2 | Fünf einer Farbe | fünf Kreise |
| 3 | Drilling und Paar | drei Neunen und zwei Vieren |
| 4 | Viererfolge und Dreierfolge | 1–4 und 9–11 |
| 5 | Vier einer Farbe und Drilling | vier Rauten und drei Achten |
| 6 | Vierling und Dreierfolge | vier Fünfen und 11–13 |
| 7 | Achterfolge | 4–11 |
| 8 | Fünf einer Farbe und Drilling | fünf Dreiecke und drei Zweien |
| 9 | Zwei Vierlinge | vier Sechsen und vier Zehnen |
| 10 | Fünferfolge und vier einer Farbe | 5–9 und vier goldene Sterne |

Beide Teilgruppen müssen im selben Zug vollständig ausliegen. Jede physische Karte zählt
genau einmal. Zwei Gruppen dürfen gleiche Zahlen verwenden, wenn genügend Karten vorhanden sind.
Pro Runde kann jede Person höchstens ein Level schaffen.

## 4. Ein Zug am Beispiel

1. **Ziehen.** Nimm genau eine Karte vom verdeckten Stapel oder die oberste offene Karte.
   Ist der Stapel leer, wird die Ablage bis auf ihre oberste Karte neu gemischt.
2. **Auslegen.** Auf Level 1 kannst du etwa zwei Siebenen und die Zahlen 2, 3, 4 markieren.
   „Vorschlag“ markiert eine mögliche Lösung. Erst „Auslegen“ legt die Karten auf den Tisch.
   Sind mehrere Aufteilungen möglich, nutzt das Spiel die erste gültige Aufteilung.
3. **Anlegen.** Ab jetzt darfst du in deinem Zug beliebig oft einzelne Karten an eigene
   oder fremde Gruppen legen. Wähle zum Beispiel eine 5 und dann die Folge 2–4.
   Die Folge darf an beiden Enden wachsen.
4. **Abwerfen.** Markiere eine Handkarte und wirf sie ab. Die nächste Person ist dran.
   Ist deine Hand schon beim Anlegen leer, endet die Runde sofort.

## 5. Sonderkarten und Grenzfälle

- Ein violetter Joker ersetzt eine fehlende Karte. Jede Gruppe braucht mindestens eine Zahl.
  In Folgen füllen Joker zuerst Lücken, dann Plätze links, dann rechts. Beim späteren Anlegen
  eines Jokers hat das rechte Ende Vorrang. Ausgelegte Joker bleiben fest.
- Die Pause überspringt beim Abwerfen den nächsten Sitz. Zu zweit erhält dieselbe Person
  einen weiteren Zug. Eine Pause darf weder aufgenommen noch ausgelegt werden.
- Ein ungültiger Zug verändert den Spielstand nicht. Die Auswahl lässt sich vor der Aktion
  durch erneutes Antippen korrigieren. Die Hand lässt sich nach Zahl oder Farbe sortieren.

## 6. Rundenende und Sieg

Die erste leere Hand beendet die Runde für alle. Jede ausgelegte Aufgabe erhält einen Haken.
Beim nächsten Austeilen steigen alle mit Haken auf, die übrigen wiederholen ihre Aufgabe.
Restkarten zählen ihren aufgedruckten Wert, eine Pause 15 und ein Joker 25 Minuspunkte.
Beispielsweise kosten eine 8 und ein Joker zusammen 33 Punkte.

Sobald mindestens eine Person Level 10 ausgelegt hat, wird die laufende Runde zu Ende gespielt.
Unter allen, die Level 10 geschafft haben, gewinnt die niedrigste kumulierte Punktsumme.
Bei Gleichstand gibt es einen geteilten Sieg. Eine neue Partie setzt Punkte und Level zurück.

## 7. Bot-Verhalten

Die Bots nutzen die eigene Hand und offene Informationen. Eine offene Karte ist attraktiv,
wenn sie die Aufgabe vervollständigt oder direkt angelegt werden kann. Sonst ziehen Bots verdeckt.
Sie legen fertige Aufgaben aus, nutzen freie Plätze am Tisch und behalten bevorzugt Joker,
passende Farben, gleiche oder benachbarte Zahlen. Eine Pause werfen sie bevorzugt ab.

## 8. Gestaltung und Bedienung

Der grüne Filz und die goldenen Aktionen verbinden beide Spiele. Level 10 nutzt cremefarbene
Karten mit schmalem Innenrahmen und großer Serifenzahl zwischen zwei Linien. Rote Rauten,
blaue Kreise, grüne Dreiecke und goldene Sterne machen die Farben auch über Formen erkennbar.
Joker und Pause tragen zusätzlich eine Beschriftung. Die Karten sind als Schaltflächen per
Tastatur erreichbar. Auf schmalen Bildschirmen bricht die Hand in mehrere Reihen um.
Am Tisch bleiben Regeln, Aufgabenliste und aktueller Zug abrufbar.

## 9. Mehrspieler und Betrieb

Die erste Person erstellt einen Raum und teilt den sechsstelligen Code oder die Seitenadresse.
Sie startet die Partie, weitere Runden und die Revanche. Ein Ausstieg in der Lobby gibt den
Sitz frei. Der nächste Sitz übernimmt bei Bedarf die Leitung. Bewusstes Verlassen einer
laufenden Partie schließt nach Bestätigung den Tisch für alle.

Der Browser fragt den Stand alle 1,5 Sekunden ab. Ein privater Sitzschlüssel bleibt im
Sitzungsspeicher des Tabs. Ein Neuladen im selben Tab ermöglicht die Rückkehr. Bei einem
Verbindungsabbruch wartet die Partie auf die Rückkehr, es gibt keinen automatischen Ersatz.
Nach zwei Stunden ohne Anfragen oder bei einem Serverneustart verfällt der Raum.

## 10. Umsetzung und Abnahme

| Epic | Ergebnis | Prüfung |
| --- | --- | --- |
| 1 – Einstieg | Gemeinsame Angular-Startseite auf GitHub Pages | Beide Spiele starten, alte Tres-Links öffnen die Lobby |
| 2 – Regeln | Gemeinsamer TypeScript-Regelkern für Browser und Server | Alle zehn Aufgaben, Jokergrenzen, ungültige Züge und Wertung testen |
| 3 – Solotisch | Bots, Auswahlhilfe, Sortierung und Kartenlayout | Bis zum Finale simulieren und Bedienung am Handy prüfen |
| 4 – Online | Eigene Räume über POST /api/level10 im bestehenden Render-Dienst | Mit zwei getrennten Sitzungen beitreten, ziehen, abwerfen und neu laden |
| 5 – Veröffentlichung | Bestehender Pages-Workflow und Render-Service | Produktionsbuild, Tests, erreichbare Startseite und beide Online-Modi prüfen |

Lokale Befehle und Deployment stehen in [DEPLOY.md](../DEPLOY.md).
