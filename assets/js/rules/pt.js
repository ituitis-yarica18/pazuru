/* Pazuru — rules text: Português. Structure and loading: see assets/js/rules.js. */
PazuruRules.add('pt', {
  name: 'Português',
  labels: { how: 'Como jogar', tips: 'Estratégias', controls: 'Controles', ok: 'Entendi', close: 'Fechar' },
  games: {

    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Quebra-cabeça de desigualdades',
      how: [
        'Cada <b>linha</b> e cada <b>coluna</b> contém cada número de 1 a N exatamente uma vez.',
        'Os sinais <code>&lt;</code> e <code>&gt;</code> entre as casas <b>devem</b> ser respeitados: a ponta aponta para o número menor.',
        'Números com fundo escuro são pistas iniciais e não podem ser alterados.',
        'Erros são marcados em vermelho na hora; cada quebra-cabeça tem exatamente uma solução.'
      ],
      tips: [
        ['Valores extremos', 'A casa na ponta de um sinal nunca pode ser <b>N</b>; a casa do lado aberto nunca pode ser <b>1</b>.'],
        ['Cadeias de desigualdades', 'Em uma cadeia <code>A &gt; B &gt; C &gt; D</code> numa grade 5×5, A é no mínimo 4 e D no máximo 2. Quanto mais longa a cadeia, mais definidas ficam as pontas.'],
        ['Eliminação cruzada', 'Reduza as opções de uma casa tirando os números já usados na linha e na coluna dela.']
      ],
      controls: [
        'Toque numa casa e escolha um número no teclado abaixo · <b>⌫</b> apaga',
        '<b>✏️</b> modo anotação: escreve candidatos pequenos na casa',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🗑️</b> reiniciar o tabuleiro',
        'No computador o teclado também funciona: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Somas cruzadas',
      how: [
        'Só os dígitos <b>1–9</b> vão nas casas brancas.',
        'Numa casa dividida na diagonal, o número <b>de cima à direita</b> é a soma da sequência para a direita; o número <b>de baixo à esquerda</b> é a soma da sequência para baixo.',
        'O <b>mesmo dígito não pode aparecer duas vezes</b> numa sequência.',
        'Uma pista fica vermelha quando a soma é ultrapassada ou a sequência é preenchida errado.'
      ],
      tips: [
        ['Somas únicas', 'Em 2 casas 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9); em 3 casas 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). Comece por aí.'],
        ['Cruzamentos', 'Cada casa branca pertence a uma sequência horizontal e a uma vertical; o dígito dela tem que estar nas possibilidades comuns às duas.'],
        ['Soma restante', 'Subtraia do alvo os dígitos já colocados e veja a soma restante para as casas que faltam.']
      ],
      controls: [
        'Toque numa casa branca e escolha um dígito no teclado · <b>⌫</b> apaga',
        '<b>✏️</b> modo anotação: escreve os dígitos possíveis em tamanho pequeno',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🗑️</b> reiniciar o tabuleiro',
        'No computador o teclado também funciona: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Grade aritmética (Calcudoku)',
      how: [
        'Cada <b>linha</b> e <b>coluna</b> contém cada número de 1 a N exatamente uma vez.',
        'Os números de cada <b>gaiola</b> (contornada em negrito) devem chegar ao resultado usando a operação mostrada no canto.',
        'Numa gaiola de uma casa só, o número mostrado vai direto nessa casa.',
        'Um número pode <b>se repetir na gaiola desde que as cópias estejam em linhas e colunas diferentes</b>.',
        'Subtração e divisão só aparecem em gaiolas de 2 casas; a ordem não importa.'
      ],
      tips: [
        ['Gaiolas de opção única', 'Fatores primos travam uma gaiola: no 6×6 um <code>35×</code> de 2 casas só pode ser (5, 7). Gaiolas de divisão sempre têm 2 casas.'],
        ['Regra da soma da linha', 'A soma de 1 a N é fixa: 10 no 4×4, 15 no 5×5, 21 no 6×6, 28 no 7×7. Se você sabe os totais das gaiolas de uma linha, a casa que sobra sai por subtração.'],
        ['Eliminação cruzada', 'Cruzar os conjuntos possíveis de uma gaiola com os números ainda livres na linha e na coluna muitas vezes deixa um único valor.']
      ],
      controls: [
        'Toque numa casa e escolha um número no teclado abaixo · <b>⌫</b> apaga',
        '<b>✏️</b> modo anotação: escreve pequenos os candidatos da gaiola',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🗑️</b> reiniciar o tabuleiro',
        'No computador o teclado também funciona: teclas numéricas, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Quebra-cabeça de cerca',
      how: [
        'Ligue os pontos para desenhar <b>um único circuito fechado</b>.',
        'O circuito não pode se cruzar nem se ramificar, e não pode haver um segundo circuito separado.',
        'Um número numa casa indica <b>quantos dos quatro lados daquele quadrado</b> fazem parte do circuito.',
        'Casas sem número podem ter qualquer quantidade de lados.',
        'Números satisfeitos ficam apagados; os violados ficam vermelhos.'
      ],
      tips: [
        ['Regra do ponto', 'Cada ponto tem <b>0</b> ou <b>2</b> linhas. Uma linha significa uma ponta solta, três significam uma ramificação — as duas coisas são proibidas.'],
        ['A pista 0', 'Os quatro lados de um <b>0</b> são vazios. Marque-os com ✕ logo de cara; isso reduz muito as opções dos números vizinhos.'],
        ['Dois 3 vizinhos', 'O lado compartilhado entre dois <b>3</b> vizinhos é sempre linha, e os lados externos paralelos também.'],
        ['Dois 3 na diagonal', 'Quando dois <b>3</b> se tocam pela quina, os lados do canto voltados para fora são sempre linhas.'],
        ['Fechar cedo demais', 'Antes de fechar o circuito, veja se não ficaram linhas ou números incompletos do lado de fora — tem que haver <i>um</i> circuito.']
      ],
      controls: [
        '<b>Toque</b> entre dois pontos: vazio → linha → ✕ → vazio',
        'O botão <b>↻/↺</b> inverte o sentido: os toques percorrem o ciclo ao contrário',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🧹</b> limpa as marcas ✕',
        'No computador, o clique direito também percorre ao contrário · <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfazer'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Ilhas e mar',
      how: [
        'Cada ilha contém exatamente <b>um número</b>, e o tamanho dela é igual a esse número.',
        'Ilhas diferentes <b>não podem se tocar</b> na horizontal ou na vertical; tem que haver mar entre elas.',
        'Todas as casas de mar devem formar <b>uma única área conectada</b>.',
        'O mar nunca pode formar um <b>bloco 2×2</b>.',
        'Toda casa não pintada conta como ilha — basta pintar o mar corretamente para vencer.'
      ],
      tips: [
        ['A regra do “1”', 'Uma ilha com <b>1</b> é uma casa só; os quatro vizinhos dela são mar.'],
        ['Divisas entre ilhas', 'Se dois números estão lado a lado ou têm só uma casa entre eles, essa casa é mar — senão as ilhas se juntariam.'],
        ['Nada de 2×2', 'Se três casas de uma área 2×2 são mar, a quarta tem que ser ilha.'],
        ['Mantenha o mar aberto', 'Nenhum pedaço de mar pode ficar cercado por ilhas e separado do mar principal.'],
        ['Casas inalcançáveis', 'Casas que nenhum número consegue alcançar dentro do seu tamanho são sempre mar.']
      ],
      controls: [
        '<b>Toque</b> numa casa: vazia → mar → marca de ilha → vazia',
        'O botão <b>↻/↺</b> inverte o sentido: os toques percorrem o ciclo ao contrário',
        'Arraste sem tirar o dedo para pintar várias casas',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🧹</b> limpa as marcas de ilha',
        'No computador, o clique direito também percorre ao contrário · <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfazer'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Pontes',
      how: [
        'O número numa ilha é o <b>total de pontes</b> que saem dela.',
        'As pontes só vão na <b>horizontal ou vertical</b>; no máximo <b>duas</b> pontes ligam um par de ilhas.',
        'As pontes não podem se cruzar nem passar por cima de outra ilha.',
        'Todas as ilhas devem formar <b>uma única rede conectada</b>.',
        'Uma ilha fica verde quando o número é atingido e vermelha quando é ultrapassado.'
      ],
      tips: [
        ['Capacidade', 'Uma ilha pode mandar pontes em até 4 direções, 2 por direção. Um <b>8</b> manda 2 em todas as direções; um <b>7</b> manda pelo menos 1 em todas.'],
        ['Bordas e cantos', 'Um <b>4</b> que só pode olhar para dois lados precisa de 2 pontes em ambos; um <b>3</b> no mesmo lugar precisa de pelo menos 1 em ambos.'],
        ['A armadilha do “1”', 'Ligar dois <b>1</b> vizinhos isola esse par da rede — se houver outras ilhas, essa ponte é impossível.'],
        ['Dividir a rede', 'Descarte qualquer opção que feche um grupo cedo demais e deixe outras ilhas de fora; no fim a rede tem que ser uma peça só.']
      ],
      controls: [
        '<b>Toque</b> entre duas ilhas: sem ponte → simples → dupla → nenhuma',
        'O botão <b>↻/↺</b> inverte o sentido: os toques percorrem o ciclo ao contrário',
        '<b>↶</b> desfazer · <b>↷</b> refazer · <b>🗑️</b> reiniciar o tabuleiro',
        'No computador, o clique direito também percorre ao contrário · <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfazer'
      ]
    }
  }
});
