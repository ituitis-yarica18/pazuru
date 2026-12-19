/* Pazuru — rules text: English. Source language for the other translations.
   Structure and loading: see assets/js/rules.js. */
PazuruRules.add('en', {
  name: 'English',
  labels: { how: 'How to play', tips: 'Strategies', controls: 'Controls', ok: 'Got it', close: 'Close' },
  games: {

    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Inequality puzzle',
      how: [
        'Every <b>row</b> and every <b>column</b> contains each number from 1 to N exactly once.',
        'The <code>&lt;</code> and <code>&gt;</code> signs between cells <b>must</b> be obeyed: the pointed end faces the smaller number.',
        'Numbers on a dark background are starting clues and cannot be changed.',
        'Rule violations are marked in red immediately; every puzzle has exactly one solution.'
      ],
      tips: [
        ['Extreme values', 'The cell at the pointed end of a sign can never be <b>N</b>; the cell at the open end can never be <b>1</b>.'],
        ['Inequality chains', 'In a chain <code>A &gt; B &gt; C &gt; D</code> on a 5×5 grid, A is at least 4 and D at most 2. The longer the chain, the more fixed its ends become.'],
        ['Cross elimination', 'Narrow down a cell’s options by removing the numbers already used in its row and column.']
      ],
      controls: [
        'Tap a cell, then pick a number on the keypad below · <b>⌫</b> erases',
        '<b>✏️</b> note mode: writes small candidate notes in the cell',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🗑️</b> restart the board',
        'On desktop the keyboard works too: number keys, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Cross sums',
      how: [
        'Only the digits <b>1–9</b> go into the white cells.',
        'In a diagonally split cell, the <b>top-right</b> number is the sum of the run going right; the <b>bottom-left</b> number is the sum of the run going down.',
        'The <b>same digit cannot appear twice</b> within a run.',
        'A clue turns red when its sum is exceeded or the run is completed incorrectly.'
      ],
      tips: [
        ['Unique sums', 'In 2 cells 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9); in 3 cells 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). These are the places to start.'],
        ['Intersections', 'Every white cell belongs to one across and one down run; its digit must lie in the overlap of both runs’ possibilities.'],
        ['Remaining sum', 'Subtract the digits already placed from the target, then look up the remaining sum for the remaining number of cells.']
      ],
      controls: [
        'Tap a white cell, then pick a digit on the keypad · <b>⌫</b> erases',
        '<b>✏️</b> note mode: writes possible digits small in the cell',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🗑️</b> restart the board',
        'On desktop the keyboard works too: number keys, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Arithmetic grid (Calcudoku)',
      how: [
        'Every <b>row</b> and <b>column</b> contains each number from 1 to N exactly once.',
        'The numbers in each <b>cage</b> (outlined in bold) must produce the target using the operation shown in its corner.',
        'In a single-cell cage, the number shown goes straight into that cell.',
        'A number may <b>repeat within a cage as long as the copies are in different rows and columns</b>.',
        'Subtraction and division only appear in 2-cell cages; order does not matter.'
      ],
      tips: [
        ['Single-option cages', 'Prime factors lock a cage: on 6×6 a 2-cell <code>35×</code> can only be (5, 7). Division cages always have 2 cells.'],
        ['Row-sum rule', 'The sum of 1 to N is fixed: 10 on 4×4, 15 on 5×5, 21 on 6×6, 28 on 7×7. If the cage totals in a row are known, the leftover cell follows by subtraction.'],
        ['Cross elimination', 'Intersecting a cage’s possible sets with the numbers still free in its row and column often leaves a single value.']
      ],
      controls: [
        'Tap a cell, then pick a number on the keypad below · <b>⌫</b> erases',
        '<b>✏️</b> note mode: writes the cage’s candidates small',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🗑️</b> restart the board',
        'On desktop the keyboard works too: number keys, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Fence puzzle',
      how: [
        'Connect the dots to draw <b>a single closed loop</b>.',
        'The loop cannot cross or branch, and there can be no separate second loop.',
        'A number in a cell tells <b>how many of that square’s four sides</b> belong to the loop.',
        'Cells without a number can have any number of sides.',
        'Satisfied numbers fade; violated ones turn red.'
      ],
      tips: [
        ['Dot rule', 'Every dot has either <b>0</b> or <b>2</b> lines. One line means a loose end, three means a branch — both are forbidden.'],
        ['The 0 clue', 'All four sides of a <b>0</b> are empty. Mark them with ✕ right away; that narrows down the neighbouring numbers a lot.'],
        ['Two adjacent 3s', 'The shared side between two neighbouring <b>3</b>s is always a line, and so are the parallel outer sides.'],
        ['Two diagonal 3s', 'For two <b>3</b>s touching at a corner, the outward-facing corner sides are always lines.'],
        ['Closing too early', 'Before closing the loop, check for lines or unfinished numbers left outside — there must be <i>one</i> loop.']
      ],
      controls: [
        '<b>Tap</b> between two dots: empty → line → ✕ → empty',
        'The <b>↻/↺</b> button flips the direction: taps cycle in reverse',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🧹</b> clears the ✕ marks',
        'On desktop, right-click also cycles in reverse · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Islands and sea',
      how: [
        'Each island contains exactly <b>one number</b>, and its size equals that number.',
        'Different islands <b>cannot touch</b> horizontally or vertically; there must be sea between them.',
        'All sea cells must form <b>one connected area</b>.',
        'The sea may never form a <b>2×2 block</b>.',
        'Every unpainted cell counts as island — painting the sea correctly is enough to win.'
      ],
      tips: [
        ['The “1” rule', 'An island with a <b>1</b> is a single cell; all four of its neighbours are sea.'],
        ['Island fences', 'If two numbers are adjacent or have a single cell between them, that cell is sea — otherwise the islands would merge.'],
        ['No 2×2', 'If three cells of a 2×2 area are sea, the fourth must be island.'],
        ['Keep the sea open', 'No piece of sea may be walled off by islands and cut from the main sea.'],
        ['Unreachable cells', 'Cells that no number can reach within its size are always sea.']
      ],
      controls: [
        '<b>Tap</b> a cell: empty → sea → island mark → empty',
        'The <b>↻/↺</b> button flips the direction: taps cycle in reverse',
        'Drag without lifting your finger to paint several cells',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🧹</b> clears the island marks',
        'On desktop, right-click also cycles in reverse · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Bridges',
      how: [
        'The number on an island is the <b>total number of bridges</b> leaving it.',
        'Bridges run only <b>horizontally or vertically</b>; at most <b>two</b> bridges connect a pair of islands.',
        'Bridges cannot cross each other or pass over another island.',
        'All islands must form <b>one connected network</b>.',
        'An island turns green when its number is met and red when it is exceeded.'
      ],
      tips: [
        ['Capacity', 'An island can send bridges in up to 4 directions, 2 per direction. An <b>8</b> sends 2 in every direction; a <b>7</b> sends at least 1 in every direction.'],
        ['Edges and corners', 'A <b>4</b> that can only look two ways needs 2 bridges in both; a <b>3</b> in the same spot needs at least 1 in both.'],
        ['The “1” trap', 'Bridging two adjacent <b>1</b>s cuts that pair off from the network — if other islands exist, that bridge is impossible.'],
        ['Splitting the network', 'Rule out any option that closes off a group early and leaves other islands outside; the network must end up in one piece.']
      ],
      controls: [
        '<b>Tap</b> between two islands: no bridge → single → double → none',
        'The <b>↻/↺</b> button flips the direction: taps cycle in reverse',
        '<b>↶</b> undo · <b>↷</b> redo · <b>🗑️</b> restart the board',
        'On desktop, right-click also cycles in reverse · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo'
      ]
    }
  }
});
