# NPC Skin Uploader

Kleines Web-Tool, das ein Minecraft-Skin-PNG direkt aus dem Browser über die
[MineSkin-API](https://mineskin.org) hochlädt und den signierten Texture-Wert für NPC-Konfigurationen
(`npc_config.yml`) zurückgibt. Es braucht keinen eigenen Server.

**Live:** https://gh-hamza.github.io/skin-uploader/

## Funktionen

- PNG per Drag & Drop, Klick oder <kbd>Strg</kbd>+<kbd>V</kbd> einfügen
- Prüft die Größe (64×64 oder altes 64×32-Format)
- Erkennt automatisch Classic (Steve) oder Slim (Alex)
- Vorschau des Skins von vorne
- Optional: Name, öffentlich/privat und eigener MineSkin-API-Key für höhere Rate-Limits
- Gibt `texture`, `signature` und einen fertigen YAML-Ausschnitt mit Kopier-Buttons aus
- Verlauf der letzten 15 Uploads, nur lokal im Browser gespeichert

## Ausgabe

```yaml
    skin:
      texture: "ewogICJ0aW1lc3RhbXAiIDog..."
      signature: "kq3Xr1..."
```

## Lokal starten

Das Tool ist rein statisch. Zum Beispiel so:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Deployment

Jeder Push auf `main` veröffentlicht die Seite über GitHub Actions
(`.github/workflows/pages.yml`) auf GitHub Pages.

## Aufbau

```
index.html          Seite
assets/style.css    Styles
assets/app.js       Upload, Vorschau und Verlauf
assets/favicon.svg  Icon
```

## Datenschutz

Der Skin geht direkt vom Browser an `api.mineskin.org`. API-Key und Verlauf liegen nur im
`localStorage` deines Browsers.
