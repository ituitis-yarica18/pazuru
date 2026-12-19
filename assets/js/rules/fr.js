/* Pazuru — rules text: Français. Structure and loading: see assets/js/rules.js. */
PazuruRules.add('fr', {
  name: 'Français',
  labels: { how: 'Comment jouer', tips: 'Stratégies', controls: 'Commandes', ok: 'Compris', close: 'Fermer' },
  games: {

    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Puzzle d’inégalités',
      how: [
        'Chaque <b>ligne</b> et chaque <b>colonne</b> contient chaque nombre de 1 à N exactement une fois.',
        'Les signes <code>&lt;</code> et <code>&gt;</code> entre les cases <b>doivent</b> être respectés : la pointe est tournée vers le plus petit nombre.',
        'Les nombres sur fond sombre sont des indices de départ et ne peuvent pas être modifiés.',
        'Les erreurs sont aussitôt signalées en rouge ; chaque grille a une seule solution.'
      ],
      tips: [
        ['Valeurs extrêmes', 'La case du côté de la pointe d’un signe ne peut jamais valoir <b>N</b> ; celle du côté ouvert ne peut jamais valoir <b>1</b>.'],
        ['Chaînes d’inégalités', 'Dans une chaîne <code>A &gt; B &gt; C &gt; D</code> sur une grille 5×5, A vaut au moins 4 et D au plus 2. Plus la chaîne est longue, plus ses extrémités sont contraintes.'],
        ['Élimination croisée', 'Réduis les possibilités d’une case en retirant les nombres déjà présents dans sa ligne et sa colonne.']
      ],
      controls: [
        'Touche une case, puis choisis un nombre sur le pavé ci-dessous · <b>⌫</b> efface',
        '<b>✏️</b> mode notes : écrit de petits candidats dans la case',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🗑️</b> recommencer la grille',
        'Sur ordinateur, le clavier marche aussi : touches numériques, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Sommes croisées',
      how: [
        'Seuls les chiffres <b>1–9</b> vont dans les cases blanches.',
        'Dans une case coupée en diagonale, le nombre <b>en haut à droite</b> est la somme du segment vers la droite ; le nombre <b>en bas à gauche</b> est la somme du segment vers le bas.',
        'Un <b>même chiffre ne peut pas apparaître deux fois</b> dans un segment.',
        'Un indice devient rouge quand sa somme est dépassée ou que le segment est mal complété.'
      ],
      tips: [
        ['Sommes uniques', 'Sur 2 cases 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9) ; sur 3 cases 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). C’est par là qu’il faut commencer.'],
        ['Intersections', 'Chaque case blanche appartient à un segment horizontal et à un vertical ; son chiffre doit se trouver dans les possibilités communes aux deux.'],
        ['Somme restante', 'Soustrais de l’objectif les chiffres déjà placés, puis cherche la somme restante pour le nombre de cases restantes.']
      ],
      controls: [
        'Touche une case blanche, puis choisis un chiffre sur le pavé · <b>⌫</b> efface',
        '<b>✏️</b> mode notes : écrit en petit les chiffres possibles',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🗑️</b> recommencer la grille',
        'Sur ordinateur, le clavier marche aussi : touches numériques, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Grille arithmétique (Calcudoku)',
      how: [
        'Chaque <b>ligne</b> et <b>colonne</b> contient chaque nombre de 1 à N exactement une fois.',
        'Les nombres de chaque <b>cage</b> (entourée en gras) doivent donner le résultat avec l’opération indiquée dans son coin.',
        'Dans une cage d’une seule case, le nombre indiqué va directement dans cette case.',
        'Un nombre peut <b>se répéter dans une cage tant que les copies sont sur des lignes et colonnes différentes</b>.',
        'La soustraction et la division n’apparaissent que dans des cages de 2 cases ; l’ordre n’a pas d’importance.'
      ],
      tips: [
        ['Cages à option unique', 'Les facteurs premiers verrouillent une cage : en 6×6, un <code>35×</code> de 2 cases ne peut être que (5, 7). Les cages de division ont toujours 2 cases.'],
        ['Somme des lignes', 'La somme de 1 à N est fixe : 10 en 4×4, 15 en 5×5, 21 en 6×6, 28 en 7×7. Si tu connais les totaux des cages d’une ligne, la case restante se déduit par soustraction.'],
        ['Élimination croisée', 'Croiser les ensembles possibles d’une cage avec les nombres encore libres dans sa ligne et sa colonne laisse souvent une seule valeur.']
      ],
      controls: [
        'Touche une case, puis choisis un nombre sur le pavé ci-dessous · <b>⌫</b> efface',
        '<b>✏️</b> mode notes : écrit en petit les candidats de la cage',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🗑️</b> recommencer la grille',
        'Sur ordinateur, le clavier marche aussi : touches numériques, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Puzzle de boucle',
      how: [
        'Relie les points pour tracer <b>une seule boucle fermée</b>.',
        'La boucle ne peut ni se croiser ni se ramifier, et il ne peut pas y avoir de seconde boucle séparée.',
        'Un nombre dans une case indique <b>combien des quatre côtés de ce carré</b> font partie de la boucle.',
        'Les cases sans nombre peuvent avoir n’importe quel nombre de côtés.',
        'Les nombres satisfaits s’estompent ; ceux qui ne sont pas respectés deviennent rouges.'
      ],
      tips: [
        ['Règle des points', 'Chaque point a soit <b>0</b>, soit <b>2</b> traits. Un trait signifie une extrémité libre, trois une bifurcation — les deux sont interdits.'],
        ['L’indice 0', 'Les quatre côtés d’un <b>0</b> sont vides. Marque-les tout de suite d’un ✕ ; cela réduit beaucoup les options des nombres voisins.'],
        ['Deux 3 adjacents', 'Le côté commun entre deux <b>3</b> voisins est toujours un trait, tout comme les côtés extérieurs parallèles.'],
        ['Deux 3 en diagonale', 'Pour deux <b>3</b> qui se touchent par un coin, les côtés de coin tournés vers l’extérieur sont toujours des traits.'],
        ['Fermer trop tôt', 'Avant de fermer la boucle, vérifie qu’aucun trait ni nombre incomplet ne reste à l’extérieur — il ne doit y avoir qu’<i>une</i> boucle.']
      ],
      controls: [
        '<b>Touche</b> entre deux points : vide → trait → ✕ → vide',
        'Le bouton <b>↻/↺</b> inverse le sens : les touches parcourent le cycle à l’envers',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🧹</b> efface les marques ✕',
        'Sur ordinateur, le clic droit parcourt aussi le cycle à l’envers · <kbd>Ctrl</kbd>+<kbd>Z</kbd> annuler'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Îles et mer',
      how: [
        'Chaque île contient exactement <b>un nombre</b>, et sa taille est égale à ce nombre.',
        'Deux îles différentes <b>ne peuvent pas se toucher</b> horizontalement ou verticalement ; il doit y avoir de la mer entre elles.',
        'Toutes les cases de mer doivent former <b>une seule zone connectée</b>.',
        'La mer ne doit jamais former de <b>bloc 2×2</b>.',
        'Toute case non coloriée compte comme île — il suffit de bien colorier la mer pour gagner.'
      ],
      tips: [
        ['La règle du « 1 »', 'Une île avec un <b>1</b> est une case unique ; ses quatre voisines sont de la mer.'],
        ['Frontières entre îles', 'Si deux nombres sont adjacents ou séparés par une seule case, cette case est de la mer — sinon les îles fusionneraient.'],
        ['Pas de 2×2', 'Si trois cases d’une zone 2×2 sont de la mer, la quatrième doit être une île.'],
        ['Garde la mer ouverte', 'Aucun morceau de mer ne doit être emmuré par des îles et coupé de la mer principale.'],
        ['Cases inaccessibles', 'Les cases qu’aucun nombre ne peut atteindre avec sa taille sont toujours de la mer.']
      ],
      controls: [
        '<b>Touche</b> une case : vide → mer → marque d’île → vide',
        'Le bouton <b>↻/↺</b> inverse le sens : les touches parcourent le cycle à l’envers',
        'Fais glisser sans lever le doigt pour colorier plusieurs cases',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🧹</b> efface les marques d’île',
        'Sur ordinateur, le clic droit parcourt aussi le cycle à l’envers · <kbd>Ctrl</kbd>+<kbd>Z</kbd> annuler'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Ponts',
      how: [
        'Le nombre sur une île est le <b>nombre total de ponts</b> qui en partent.',
        'Les ponts vont uniquement <b>horizontalement ou verticalement</b> ; au plus <b>deux</b> ponts relient une même paire d’îles.',
        'Les ponts ne peuvent ni se croiser ni passer au-dessus d’une autre île.',
        'Toutes les îles doivent former <b>un seul réseau connecté</b>.',
        'Une île devient verte quand son nombre est atteint et rouge quand il est dépassé.'
      ],
      tips: [
        ['Capacité', 'Une île peut lancer des ponts dans jusqu’à 4 directions, 2 par direction. Un <b>8</b> en lance 2 dans chaque direction ; un <b>7</b> au moins 1 dans chaque direction.'],
        ['Bords et coins', 'Un <b>4</b> qui ne peut regarder que dans deux directions a besoin de 2 ponts dans chacune ; un <b>3</b> au même endroit en a besoin d’au moins 1 dans chacune.'],
        ['Le piège du « 1 »', 'Relier deux <b>1</b> voisins isole cette paire du réseau — s’il existe d’autres îles, ce pont est impossible.'],
        ['Couper le réseau', 'Écarte toute option qui ferme un groupe trop tôt en laissant d’autres îles dehors ; le réseau doit finir d’un seul tenant.']
      ],
      controls: [
        '<b>Touche</b> entre deux îles : pas de pont → simple → double → aucun',
        'Le bouton <b>↻/↺</b> inverse le sens : les touches parcourent le cycle à l’envers',
        '<b>↶</b> annuler · <b>↷</b> rétablir · <b>🗑️</b> recommencer la grille',
        'Sur ordinateur, le clic droit parcourt aussi le cycle à l’envers · <kbd>Ctrl</kbd>+<kbd>Z</kbd> annuler'
      ]
    }
  }
});
