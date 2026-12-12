# 0006 - Gemeinsame Spiellogik und Server-Vermittlung für Mehrspieler

## Status

Akzeptiert

## Kontext

Epic 4 braucht einen Vermittler für den Spielzustand zwischen Geräten. Der Plan verbietet duplizierte
Regel-Logik in UI, Client oder Server. Zur Wahl standen ein Django/DRF-Backend (bekannter Stack, aber
Regeln müssten in Python nachgebaut werden), ein Node-Server mit der bestehenden TypeScript-Logik und
eine serverlose WebRTC-Host-Client-Variante (Host kennt alle Hände). Ressourcen: nur statisches Hosting,
kein bezahlter Dienst; Render Free und GitHub Pages sind verfügbar.

## Entscheidung

1. Die reinen Spiellogik-Dateien liegen unter `shared/game/` und werden von Angular **und** dem Server
   importiert. Es gibt keine zweite Regel-Implementierung.
2. Der Server ist ein schlanker Node-HTTP-Server ohne Framework. Er hält Räume im Speicher, führt alle
   Züge aus und liefert jeder Person einen **personalisierten** Zustand: eigene Hand, öffentliche
   Kartenzahlen und Tischlage, nie fremde Hände.
3. Transport ist HTTP-Polling im Sekundentakt. Für ein rundenbasiertes Spiel reicht das und spart
   Verbindungs-, Reconnect- und Fehlerbehandlung eines WebSocket-Stacks.
4. Räume leben 30 Minuten nach der letzten Aktion. Nach 60 Sekunden ohne Lebenszeichen übernimmt ein Bot
   den Platz; ein gültiges Token gibt ihn zurück. Es gibt keine Datenbank und keine Konten.
5. Der Tres-Aufruf wird im Spielzustand personenbezogen (`tresWindowPlayer`) modelliert. Die 2-Sekunden-
   Frist taktet der Server; eine Handlung schließt das Fenster und löst die Strafe aus.
6. Zeitsteuerung (Bot-Züge, Tres-Fenster, Übernahme) existiert als schlanker Adapter im Server und im
   Solo-Service. Die Regeln selbst bleiben ausschließlich in `shared/game/`.

## Konsequenzen

- Positiv: Eine Regelquelle, identische Tests für Solo und Mehrspieler.
- Positiv: Keine fremden Hände verlassen den Server; der Host-Client-Nachteil entfällt.
- Positiv: Kostenloser Betrieb ohne Kreditkarte (Render Free) und ohne Datenbank.
- Negativ: Polling bringt bis zu eine Sekunde Verzögerung.
- Negativ: In-Memory-Räume überleben keinen Server-Neustart; Render schläft nach 15 Minuten Leerlauf ein.
- Negativ: Zwei kleine Orchestrierungs-Adapter (Server/Solo) müssen bei Timing-Änderungen zusammen
  gepflegt werden. Die Regeln sind davon nicht betroffen.
- Neutral: Ein späterer Wechsel auf WebSockets oder eine Datenbank betrifft nur den Server-Adapter.
