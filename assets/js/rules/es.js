/* Pazuru — rules text: Español. Structure and loading: see assets/js/rules.js. */
PazuruRules.add('es', {
  name: 'Español',
  labels: { how: 'Cómo jugar', tips: 'Estrategias', controls: 'Controles', ok: 'Entendido', close: 'Cerrar' },
  games: {

    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Puzle de desigualdades',
      how: [
        'Cada <b>fila</b> y cada <b>columna</b> contiene cada número del 1 al N exactamente una vez.',
        'Los signos <code>&lt;</code> y <code>&gt;</code> entre casillas <b>deben</b> cumplirse: la punta señala al número menor.',
        'Los números sobre fondo oscuro son pistas iniciales y no se pueden cambiar.',
        'Las infracciones se marcan en rojo al instante; cada puzle tiene una única solución.'
      ],
      tips: [
        ['Valores extremos', 'La casilla en la punta de un signo nunca puede ser <b>N</b>; la del lado abierto nunca puede ser <b>1</b>.'],
        ['Cadenas de desigualdades', 'En una cadena <code>A &gt; B &gt; C &gt; D</code> en una cuadrícula de 5×5, A es al menos 4 y D como mucho 2. Cuanto más larga la cadena, más fijos quedan sus extremos.'],
        ['Eliminación cruzada', 'Reduce las opciones de una casilla quitando los números ya usados en su fila y su columna.']
      ],
      controls: [
        'Toca una casilla y elige un número en el teclado de abajo · <b>⌫</b> borra',
        '<b>✏️</b> modo notas: escribe candidatos pequeños en la casilla',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🗑️</b> reiniciar el tablero',
        'En el ordenador también funciona el teclado: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Sumas cruzadas',
      how: [
        'En las casillas blancas solo van los dígitos <b>1–9</b>.',
        'En una casilla dividida en diagonal, el número de <b>arriba a la derecha</b> es la suma del tramo hacia la derecha; el de <b>abajo a la izquierda</b>, la suma del tramo hacia abajo.',
        'El <b>mismo dígito no puede repetirse</b> dentro de un tramo.',
        'Una pista se pone roja si se supera su suma o el tramo se completa mal.'
      ],
      tips: [
        ['Sumas únicas', 'En 2 casillas 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9); en 3 casillas 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). Empieza por ahí.'],
        ['Intersecciones', 'Cada casilla blanca pertenece a un tramo horizontal y a uno vertical; su dígito debe estar en las posibilidades comunes de ambos.'],
        ['Suma restante', 'Resta del objetivo los dígitos ya colocados y busca la suma restante para las casillas que quedan.']
      ],
      controls: [
        'Toca una casilla blanca y elige un dígito en el teclado · <b>⌫</b> borra',
        '<b>✏️</b> modo notas: escribe los dígitos posibles en pequeño',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🗑️</b> reiniciar el tablero',
        'En el ordenador también funciona el teclado: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Cuadrícula aritmética (Calcudoku)',
      how: [
        'Cada <b>fila</b> y <b>columna</b> contiene cada número del 1 al N exactamente una vez.',
        'Los números de cada <b>jaula</b> (con borde grueso) deben dar el resultado usando la operación indicada en su esquina.',
        'En una jaula de una sola casilla, el número indicado va directamente en ella.',
        'Un número puede <b>repetirse en una jaula siempre que las copias estén en filas y columnas distintas</b>.',
        'La resta y la división solo aparecen en jaulas de 2 casillas; el orden no importa.'
      ],
      tips: [
        ['Jaulas de una sola opción', 'Los factores primos fijan una jaula: en 6×6 un <code>35×</code> de 2 casillas solo puede ser (5, 7). Las jaulas de división siempre tienen 2 casillas.'],
        ['Regla de la suma por fila', 'La suma de 1 a N es fija: 10 en 4×4, 15 en 5×5, 21 en 6×6, 28 en 7×7. Si conoces los totales de las jaulas de una fila, la casilla que sobra sale restando.'],
        ['Eliminación cruzada', 'Cruzar los conjuntos posibles de una jaula con los números aún libres en su fila y columna suele dejar un solo valor.']
      ],
      controls: [
        'Toca una casilla y elige un número en el teclado de abajo · <b>⌫</b> borra',
        '<b>✏️</b> modo notas: escribe en pequeño los candidatos de la jaula',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🗑️</b> reiniciar el tablero',
        'En el ordenador también funciona el teclado: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Puzle de lazo',
      how: [
        'Une los puntos para trazar <b>un único lazo cerrado</b>.',
        'El lazo no puede cruzarse ni ramificarse, y no puede haber un segundo lazo aparte.',
        'Un número en una casilla indica <b>cuántos de los cuatro lados de ese cuadrado</b> forman parte del lazo.',
        'Las casillas sin número pueden tener cualquier cantidad de lados.',
        'Los números cumplidos se atenúan; los incumplidos se ponen rojos.'
      ],
      tips: [
        ['Regla del punto', 'Cada punto tiene <b>0</b> o <b>2</b> líneas. Una línea es un extremo suelto y tres una bifurcación: ambas cosas están prohibidas.'],
        ['La pista 0', 'Los cuatro lados de un <b>0</b> están vacíos. Márcalos con ✕ enseguida; eso reduce mucho las opciones de los números vecinos.'],
        ['Dos 3 adyacentes', 'El lado compartido entre dos <b>3</b> vecinos siempre es línea, y también los lados exteriores paralelos.'],
        ['Dos 3 en diagonal', 'Si dos <b>3</b> se tocan por una esquina, los lados de esquina que miran hacia fuera siempre son líneas.'],
        ['Cerrar demasiado pronto', 'Antes de cerrar el lazo, comprueba que no queden fuera líneas ni números sin completar: debe haber <i>un</i> lazo.']
      ],
      controls: [
        '<b>Toca</b> entre dos puntos: vacío → línea → ✕ → vacío',
        'El botón <b>↻/↺</b> invierte el sentido: los toques recorren el ciclo al revés',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🧹</b> borra las marcas ✕',
        'En el ordenador, el clic derecho también recorre el ciclo al revés · <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshacer'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Islas y mar',
      how: [
        'Cada isla contiene exactamente <b>un número</b>, y su tamaño es igual a ese número.',
        'Islas distintas <b>no pueden tocarse</b> en horizontal ni en vertical; entre ellas debe haber mar.',
        'Todas las casillas de mar deben formar <b>una sola zona conectada</b>.',
        'El mar nunca puede formar un <b>bloque de 2×2</b>.',
        'Toda casilla sin pintar cuenta como isla: basta con pintar bien el mar para ganar.'
      ],
      tips: [
        ['La regla del «1»', 'Una isla con un <b>1</b> es una sola casilla; sus cuatro vecinas son mar.'],
        ['Fronteras entre islas', 'Si dos números están juntos o solo los separa una casilla, esa casilla es mar; si no, las islas se unirían.'],
        ['Nada de 2×2', 'Si tres casillas de un área de 2×2 son mar, la cuarta tiene que ser isla.'],
        ['Mantén el mar abierto', 'Ningún trozo de mar puede quedar encerrado por islas y aislado del mar principal.'],
        ['Casillas inalcanzables', 'Las casillas a las que ningún número puede llegar con su tamaño siempre son mar.']
      ],
      controls: [
        '<b>Toca</b> una casilla: vacía → mar → marca de isla → vacía',
        'El botón <b>↻/↺</b> invierte el sentido: los toques recorren el ciclo al revés',
        'Arrastra sin levantar el dedo para pintar varias casillas',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🧹</b> borra las marcas de isla',
        'En el ordenador, el clic derecho también recorre el ciclo al revés · <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshacer'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Puentes',
      how: [
        'El número de una isla es el <b>total de puentes</b> que salen de ella.',
        'Los puentes solo van en <b>horizontal o vertical</b>; como mucho <b>dos</b> puentes unen un par de islas.',
        'Los puentes no pueden cruzarse ni pasar por encima de otra isla.',
        'Todas las islas deben formar <b>una sola red conectada</b>.',
        'Una isla se pone verde cuando se cumple su número y roja cuando se supera.'
      ],
      tips: [
        ['Capacidad', 'Una isla puede tender puentes en hasta 4 direcciones, 2 por dirección. Un <b>8</b> tiende 2 en cada dirección; un <b>7</b>, al menos 1 en cada dirección.'],
        ['Bordes y esquinas', 'Un <b>4</b> que solo puede mirar en dos direcciones necesita 2 puentes en ambas; un <b>3</b> en el mismo sitio necesita al menos 1 en ambas.'],
        ['La trampa del «1»', 'Unir dos <b>1</b> vecinos aísla esa pareja de la red: si hay más islas, ese puente es imposible.'],
        ['Dividir la red', 'Descarta cualquier opción que cierre un grupo antes de tiempo y deje otras islas fuera; al final la red debe ser una sola pieza.']
      ],
      controls: [
        '<b>Toca</b> entre dos islas: sin puente → simple → doble → ninguno',
        'El botón <b>↻/↺</b> invierte el sentido: los toques recorren el ciclo al revés',
        '<b>↶</b> deshacer · <b>↷</b> rehacer · <b>🗑️</b> reiniciar el tablero',
        'En el ordenador, el clic derecho también recorre el ciclo al revés · <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshacer'
      ]
    }
  }
});
