/* Pazuru — rules text: Deutsch. Structure and loading: see assets/js/rules.js. */
PazuruRules.add('de', {
  name: 'Deutsch',
  labels: { how: 'Spielregeln', tips: 'Strategien', controls: 'Steuerung', ok: 'Verstanden', close: 'Schließen' },
  games: {

    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Ungleichungsrätsel',
      how: [
        'Jede <b>Zeile</b> und jede <b>Spalte</b> enthält jede Zahl von 1 bis N genau einmal.',
        'Die Zeichen <code>&lt;</code> und <code>&gt;</code> zwischen Feldern <b>müssen</b> eingehalten werden: Die Spitze zeigt zur kleineren Zahl.',
        'Zahlen auf dunklem Hintergrund sind Startvorgaben und können nicht geändert werden.',
        'Regelverstöße werden sofort rot markiert; jedes Rätsel hat genau eine Lösung.'
      ],
      tips: [
        ['Extremwerte', 'Das Feld an der Spitze eines Zeichens kann nie <b>N</b> sein; das Feld an der offenen Seite nie <b>1</b>.'],
        ['Ungleichungsketten', 'In einer Kette <code>A &gt; B &gt; C &gt; D</code> auf einem 5×5-Gitter ist A mindestens 4 und D höchstens 2. Je länger die Kette, desto festgelegter sind ihre Enden.'],
        ['Kreuzausschluss', 'Grenze die Möglichkeiten eines Feldes ein, indem du die Zahlen streichst, die in seiner Zeile und Spalte schon vorkommen.']
      ],
      controls: [
        'Tippe auf ein Feld und wähle dann eine Zahl auf dem Tastenfeld unten · <b>⌫</b> löscht',
        '<b>✏️</b> Notizmodus: schreibt kleine Kandidaten-Notizen ins Feld',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🗑️</b> Brett neu starten',
        'Am Computer geht auch die Tastatur: Zifferntasten, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Kreuzsummen',
      how: [
        'In die weißen Felder kommen nur die Ziffern <b>1–9</b>.',
        'In einem diagonal geteilten Feld ist die Zahl <b>oben rechts</b> die Summe der Reihe nach rechts, die Zahl <b>unten links</b> die Summe der Reihe nach unten.',
        'Innerhalb einer Reihe darf <b>keine Ziffer doppelt vorkommen</b>.',
        'Eine Vorgabe wird rot, wenn ihre Summe überschritten oder die Reihe falsch ausgefüllt wird.'
      ],
      tips: [
        ['Eindeutige Summen', 'Bei 2 Feldern 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9); bei 3 Feldern 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). Hier fängst du am besten an.'],
        ['Kreuzungen', 'Jedes weiße Feld gehört zu einer waagerechten und einer senkrechten Reihe; seine Ziffer muss in der Schnittmenge beider Möglichkeiten liegen.'],
        ['Restsumme', 'Zieh die bereits gesetzten Ziffern vom Ziel ab und schau dir dann die Restsumme für die verbleibenden Felder an.']
      ],
      controls: [
        'Tippe auf ein weißes Feld und wähle dann eine Ziffer auf dem Tastenfeld · <b>⌫</b> löscht',
        '<b>✏️</b> Notizmodus: schreibt mögliche Ziffern klein ins Feld',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🗑️</b> Brett neu starten',
        'Am Computer geht auch die Tastatur: Zifferntasten, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Rechenrätsel (Calcudoku)',
      how: [
        'Jede <b>Zeile</b> und <b>Spalte</b> enthält jede Zahl von 1 bis N genau einmal.',
        'Die Zahlen in jedem <b>Käfig</b> (fett umrandet) müssen mit der Rechenart in seiner Ecke das Ergebnis ergeben.',
        'In einem Käfig aus einem Feld kommt die angezeigte Zahl direkt in dieses Feld.',
        'Eine Zahl darf sich <b>im Käfig wiederholen, solange die Kopien in verschiedenen Zeilen und Spalten stehen</b>.',
        'Subtraktion und Division gibt es nur in Käfigen aus 2 Feldern; die Reihenfolge spielt keine Rolle.'
      ],
      tips: [
        ['Eindeutige Käfige', 'Primfaktoren legen einen Käfig fest: Auf 6×6 kann ein 2-Felder-<code>35×</code> nur (5, 7) sein. Divisionskäfige haben immer 2 Felder.'],
        ['Zeilensummen-Regel', 'Die Summe von 1 bis N steht fest: 10 bei 4×4, 15 bei 5×5, 21 bei 6×6, 28 bei 7×7. Kennst du die Käfigsummen einer Zeile, ergibt sich das übrige Feld durch Subtraktion.'],
        ['Kreuzausschluss', 'Schneidest du die möglichen Sätze eines Käfigs mit den noch freien Zahlen in Zeile und Spalte, bleibt oft nur ein Wert übrig.']
      ],
      controls: [
        'Tippe auf ein Feld und wähle dann eine Zahl auf dem Tastenfeld unten · <b>⌫</b> löscht',
        '<b>✏️</b> Notizmodus: schreibt die Kandidaten des Käfigs klein',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🗑️</b> Brett neu starten',
        'Am Computer geht auch die Tastatur: Zifferntasten, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Rundweg-Rätsel',
      how: [
        'Verbinde die Punkte zu <b>einer einzigen geschlossenen Schleife</b>.',
        'Die Schleife darf sich nicht kreuzen oder verzweigen, und es darf keine zweite, getrennte Schleife geben.',
        'Eine Zahl in einem Feld gibt an, <b>wie viele der vier Seiten des Quadrats</b> zur Schleife gehören.',
        'Felder ohne Zahl können beliebig viele Seiten haben.',
        'Erfüllte Zahlen werden blass, verletzte werden rot.'
      ],
      tips: [
        ['Punktregel', 'Jeder Punkt hat entweder <b>0</b> oder <b>2</b> Linien. Eine Linie bedeutet ein loses Ende, drei eine Verzweigung — beides ist verboten.'],
        ['Die 0', 'Alle vier Seiten einer <b>0</b> sind leer. Markiere sie sofort mit ✕; das schränkt die Nachbarzahlen stark ein.'],
        ['Zwei benachbarte 3en', 'Die gemeinsame Seite zweier benachbarter <b>3</b>en ist immer eine Linie, ebenso die parallelen Außenseiten.'],
        ['Zwei diagonale 3en', 'Bei zwei <b>3</b>en, die sich an einer Ecke berühren, sind die nach außen zeigenden Eckseiten immer Linien.'],
        ['Zu früh geschlossen', 'Prüfe vor dem Schließen der Schleife, ob Linien oder unerfüllte Zahlen draußen bleiben — es muss <i>eine</i> Schleife sein.']
      ],
      controls: [
        '<b>Tippe</b> zwischen zwei Punkte: leer → Linie → ✕ → leer',
        'Die Taste <b>↻/↺</b> kehrt die Richtung um: Tippen wechselt rückwärts',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🧹</b> entfernt die ✕-Markierungen',
        'Am Computer wechselt auch ein Rechtsklick rückwärts · <kbd>Ctrl</kbd>+<kbd>Z</kbd> rückgängig'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Inseln und Meer',
      how: [
        'Jede Insel enthält genau <b>eine Zahl</b>, und ihre Größe entspricht dieser Zahl.',
        'Verschiedene Inseln <b>dürfen sich nicht</b> waagerecht oder senkrecht <b>berühren</b>; dazwischen muss Meer liegen.',
        'Alle Meerfelder müssen <b>ein zusammenhängendes Gebiet</b> bilden.',
        'Das Meer darf nie einen <b>2×2-Block</b> bilden.',
        'Jedes nicht bemalte Feld zählt als Insel — es reicht, das Meer richtig zu malen.'
      ],
      tips: [
        ['Die „1“-Regel', 'Eine Insel mit einer <b>1</b> ist ein einzelnes Feld; alle vier Nachbarn sind Meer.'],
        ['Inselgrenzen', 'Liegen zwei Zahlen nebeneinander oder ist nur ein Feld dazwischen, ist dieses Feld Meer — sonst würden die Inseln verschmelzen.'],
        ['Kein 2×2', 'Sind drei Felder eines 2×2-Bereichs Meer, muss das vierte Insel sein.'],
        ['Meer offen halten', 'Kein Stück Meer darf von Inseln eingemauert und vom übrigen Meer abgeschnitten werden.'],
        ['Unerreichbare Felder', 'Felder, die keine Zahl mit ihrer Größe erreichen kann, sind immer Meer.']
      ],
      controls: [
        '<b>Tippe</b> auf ein Feld: leer → Meer → Inselmarkierung → leer',
        'Die Taste <b>↻/↺</b> kehrt die Richtung um: Tippen wechselt rückwärts',
        'Zieh, ohne den Finger anzuheben, um mehrere Felder zu malen',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🧹</b> entfernt die Inselmarkierungen',
        'Am Computer wechselt auch ein Rechtsklick rückwärts · <kbd>Ctrl</kbd>+<kbd>Z</kbd> rückgängig'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Brücken',
      how: [
        'Die Zahl auf einer Insel ist die <b>Gesamtzahl der Brücken</b>, die von ihr ausgehen.',
        'Brücken verlaufen nur <b>waagerecht oder senkrecht</b>; zwei Inseln verbinden höchstens <b>zwei</b> Brücken.',
        'Brücken dürfen sich nicht kreuzen und nicht über eine andere Insel führen.',
        'Alle Inseln müssen <b>ein zusammenhängendes Netz</b> bilden.',
        'Eine Insel wird grün, wenn ihre Zahl erreicht ist, und rot, wenn sie überschritten wird.'
      ],
      tips: [
        ['Kapazität', 'Eine Insel kann Brücken in bis zu 4 Richtungen schicken, 2 pro Richtung. Eine <b>8</b> schickt 2 in jede Richtung; eine <b>7</b> mindestens 1 in jede Richtung.'],
        ['Ränder und Ecken', 'Eine <b>4</b>, die nur in zwei Richtungen schauen kann, braucht in beide 2 Brücken; eine <b>3</b> an derselben Stelle mindestens 1 in beide.'],
        ['Die „1“-Falle', 'Verbindest du zwei benachbarte <b>1</b>en, ist das Paar vom Netz abgeschnitten — gibt es weitere Inseln, ist diese Brücke unmöglich.'],
        ['Netz aufteilen', 'Schließe jede Option aus, die eine Gruppe zu früh abschließt und andere Inseln draußen lässt; am Ende muss das Netz aus einem Stück sein.']
      ],
      controls: [
        '<b>Tippe</b> zwischen zwei Inseln: keine Brücke → einfach → doppelt → keine',
        'Die Taste <b>↻/↺</b> kehrt die Richtung um: Tippen wechselt rückwärts',
        '<b>↶</b> rückgängig · <b>↷</b> wiederholen · <b>🗑️</b> Brett neu starten',
        'Am Computer wechselt auch ein Rechtsklick rückwärts · <kbd>Ctrl</kbd>+<kbd>Z</kbd> rückgängig'
      ]
    }
  }
});
