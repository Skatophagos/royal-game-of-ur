/* Two lessons, each one a short scripted game on the real board. Every step asks for one thing:
     next   read, then press Next            roll   throw (v = what the dice will show)
     move   move the piece `only`            ox     throw the ox bone (yes = its answer)
     watch  the opponent's turn plays itself (opp: v = throw, ox = the ox bone's answer, i = piece)
   The positions are not written down. They are played out with the engine from the first move,
   so each step starts where the one before ended; `cut` jumps to a new position.
   Text: [before, after] in English, German, Chinese. A step without "after" moves on by itself. */
const LESSON = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  function after(s, st) {
    if (st.want === 'roll') { const n = E.rolled(s, st.v); return st.pass ? E.pass(n) : n; }
    if (st.want === 'ox') return E.oxed(s, st.yes) || E.pass(s);
    if (st.want === 'move') return E.play(s, E.moves(s, s.d).find(m => m.i === st.only))[0];
    if (st.want !== 'watch') return s;
    let n = E.rolled(s, st.opp.v);
    if (st.opp.ox !== undefined) { const y = E.oxed(n, st.opp.ox); if (!y) return E.pass(n); n = y; }
    return E.play(n, E.moves(n, n.d).find(m => m.i === st.opp.i))[0];
  }
  const build = (g, steps) => { let s = E.start(g, 0); return steps.map(st => { if (st.cut) s = { ...E.start(g, 0), ...st.cut }; const o = { ...st, s }; s = after(s, st); return o; }); };
  const yours = ['Your turn again. Throw.', 'Sie sind wieder dran. Würfeln Sie.', '又轮到你了。掷骰。'].map(t => [t]);
  const theirs = ['Your opponent’s turn.', 'Die Gegenseite ist dran.', '轮到对手。'];
  const opp = (...after) => theirs.map((t, i) => [t, after[i]]);
  return {
    ur: build('ur', [
      { want: 'next', glow: 1, x: [
        ['This is a race. You have seven light pieces, your opponent seven dark ones, and all of them are waiting beside the board. Whoever takes all seven of their pieces along the whole route and off the board first wins.'],
        ['Das Spiel ist ein Wettlauf. Sie haben sieben helle Steine, die Gegenseite sieben dunkle, und alle warten noch neben dem Brett. Es gewinnt, wer zuerst alle sieben Steine über die ganze Strecke und vom Brett gebracht hat.'],
        ['这种棋比的是谁先走完。你有 7 枚浅色棋子，对手有 7 枚深色棋子，现在都在棋盘外面等着。谁先让自己的 7 枚全部走完全程、离开棋盘，谁就赢。']] },
      { want: 'next', walk: 1, x: [
        ['Every piece takes the same route: follow the white arrows from square 1 to square 14, and one more step takes it off the board. The numbers on the squares show the order. Watch the pale piece with the yellow rim: it is walking the route for you.'],
        ['Jeder Stein läuft denselben Weg: den weißen Pfeilen nach von Feld 1 bis Feld 14, und ein Schritt weiter führt vom Brett. Die Zahlen auf den Feldern zeigen die Reihenfolge. Achten Sie auf den blassen Stein mit gelbem Rand: Er läuft die Strecke einmal vor.'],
        ['每枚棋子走的都是同一条路：跟着白色箭头，从第 1 格走到第 14 格，再多走一步就离开棋盘。格子上的数字就是这条路的顺序。看那枚带黄边的浅色棋子，它正在走一遍给你看。']] },
      { want: 'next', own: [1, 2, 3, 4, 13, 14], both: [5, 12], x: [
        ['The blue squares (1 to 4, 13 and 14) are used by your pieces only. The red middle row (5 to 12) is used by both sides. Your opponent has squares of their own on the other side of the board.'],
        ['Die blauen Felder (1 bis 4, 13 und 14) betreten nur Ihre Steine. Die rote Mittelreihe (5 bis 12) benutzen beide Seiten. Die Gegenseite hat ihre eigenen Felder auf der anderen Seite des Bretts.'],
        ['蓝色的格子（1 到 4，还有 13 和 14）只有你的棋子会走。红色的中间一排（5 到 12）双方的棋子都要走。对手在棋盘的另一侧，也有它自己的格子。']] },
      { want: 'roll', v: 2, x: [
        ['Every turn starts with a throw of the dice. Press the red Throw button.', 'These dice have no numbers. Count the dice whose top corner is white: here that is two of the four, so you threw a 2. A throw is worth 0 at the least and 4 at the most.'],
        ['Jeder Zug beginnt mit einem Wurf. Drücken Sie den roten Knopf „Würfeln“.', 'Diese Würfel tragen keine Zahlen. Gezählt werden die Würfel, deren obere Ecke weiß ist: hier zwei von vier, also haben Sie eine 2. Ein Wurf bringt mindestens 0 und höchstens 4.'],
        ['每一轮都先掷骰子。按红色的“掷骰”按钮。', '这种骰子上没有数字。数一数有几枚的顶角是白色的：现在是 2 枚，所以你掷出了 2。最少 0 点，最多 4 点。']] },
      { want: 'move', only: 0, x: [
        ['The number you throw is the number of squares a piece moves forward. So you never choose where a piece lands. You only choose which piece moves. With a 2, a new piece comes on and goes two squares: square 1, then square 2. The dashed circle marks where it will stop. Tap the piece with the yellow ring.', 'It went two squares and stopped on square 2. Six more pieces are still waiting. That ends your turn.'],
        ['Die gewürfelte Zahl sagt, wie viele Felder ein Stein vorrückt. Wo er landet, entscheiden Sie also nie selbst. Sie wählen nur, welcher Stein zieht. Mit einer 2 kommt ein neuer Stein aufs Brett und geht zwei Felder: Feld 1, dann Feld 2. Der gestrichelte Kreis zeigt, wo er stehen bleibt. Tippen Sie den Stein mit dem gelben Ring an.', 'Er ist zwei Felder gegangen und steht auf Feld 2. Sechs Steine warten noch. Damit ist Ihr Zug zu Ende.'],
        ['掷出几点，棋子就向前走几格。所以落在哪里不用你决定，你只需要选走哪一枚。现在是 2 点，一枚新棋子从棋盘外进来，走 2 格：第 1 格，第 2 格。虚线圆圈标出了它会停下的位置。点一下带黄圈的棋子。', '它走了 2 格，停在第 2 格。还有 6 枚在棋盘外等着。你这一轮结束了。']] },
      { want: 'watch', opp: { v: 3, i: 0 }, x: [
        ['Now it is your opponent’s turn. They do just what you did: throw, then move one piece. Simply watch.', 'Your opponent threw a 3, and a dark piece went three squares on their own side. The two of you cannot meet yet.'],
        ['Jetzt ist die Gegenseite an der Reihe. Sie macht dasselbe wie Sie: würfeln, dann einen Stein ziehen. Schauen Sie einfach zu.', 'Die Gegenseite hat eine 3 geworfen, und ein dunkler Stein ist drei Felder auf seiner eigenen Seite vorgerückt. Noch können sich die Steine nicht begegnen.'],
        ['现在轮到对手。它做的事和你一样：先掷骰，再走一枚棋子。你看着就好。', '对手掷出 3，一枚深色棋子在它自己那一侧走了 3 格。你们各走各的，暂时碰不到。']] },
      { want: 'roll', v: 2, x: yours },
      { want: 'move', only: 0, x: [
        ['A 2 again. Your piece on the board goes two squares and will stop on square 4, on a flower. Tap it.', 'A square with a flower is called a rosette. Landing on a rosette gives you another throw at once.'],
        ['Wieder eine 2. Ihr Stein auf dem Brett geht zwei Felder und bleibt auf Feld 4 stehen, auf einer Blüte. Tippen Sie ihn an.', 'Ein Feld mit Blüte heißt Rosette. Wer auf einer Rosette landet, darf sofort noch einmal würfeln.'],
        ['又是 2 点。棋盘上那枚往前走 2 格，会停在第 4 格，那里画着一朵花。点它。', '画着花的格子叫花位。落在花位上，马上可以再掷一次。']] },
      { want: 'roll', v: 1, x: [['This is your extra throw. Throw.'], ['Das ist Ihr Extrawurf. Würfeln Sie.'], ['这是奖励的一掷。掷骰。']] },
      { want: 'move', only: 1, x: [
        ['A 1. This time there are two ways to use it: move the piece on the board one square, or bring on a new piece. Only one piece moves per turn, and the choice is yours. Let us bring on a new one: tap the ringed piece beside the board.', 'Now you have two pieces on the board.'],
        ['Eine 1. Diesmal gibt es zwei Möglichkeiten: den Stein auf dem Brett ein Feld vorrücken oder einen neuen Stein einsetzen. Pro Zug bewegt sich nur ein Stein, und Sie haben die Wahl. Setzen wir einen neuen ein: Tippen Sie den Stein mit Ring neben dem Brett an.', 'Jetzt stehen zwei Ihrer Steine auf dem Brett.'],
        ['1 点。这次有两种用法：让棋盘上那枚前进 1 格，或者让一枚新棋子入场。每一轮只能走一枚，走哪枚由你选。这次我们让新棋子入场：点棋盘外带黄圈的那枚。', '现在你有两枚棋子在棋盘上了。']] },
      { want: 'watch', opp: { v: 4, i: 0 }, x: opp(
        'Your opponent threw a 4. Their piece turned into the middle row and stopped on square 7. Both sides use this row, so it now stands on your route.',
        'Die Gegenseite hat eine 4 geworfen. Ihr Stein ist in die Mittelreihe eingebogen und steht auf Feld 7. Diese Reihe benutzen beide, er steht jetzt also auf Ihrem Weg.',
        '对手掷出 4，它的棋子拐进中间一排，停在第 7 格。这一排是双方共用的，所以它现在站在你的路上。') },
      { want: 'roll', v: 3, x: yours },
      { want: 'move', only: 0, x: [
        ['A 3. Your piece on square 4 goes three squares and lands exactly on the dark piece. The red circle means that this move captures it. Tap your piece.', 'The dark piece is captured: it goes back beside the board and has to start again. Careful, your opponent can do the same to you. It can only happen in the middle row.'],
        ['Eine 3. Ihr Stein auf Feld 4 geht drei Felder und landet genau auf dem dunklen Stein. Der rote Kreis bedeutet: Dieser Zug schlägt ihn. Tippen Sie Ihren Stein an.', 'Der dunkle Stein ist geschlagen: Er kommt zurück neben das Brett und muss von vorn beginnen. Vorsicht, die Gegenseite kann dasselbe mit Ihren Steinen tun. Das geht nur in der Mittelreihe.'],
        ['3 点。你在第 4 格的棋子走 3 格，正好落在那枚深色棋子上。红色圆圈的意思是：走过去就能吃掉它。点你的棋子。', '深色棋子被吃掉了：它回到棋盘外，要从头再走。小心，对手也能这样吃你。吃子只会发生在中间一排。']] },
      { want: 'watch', opp: { v: 2, i: 0 }, x: opp(
        'Your opponent threw a 2 and brought a piece back on.',
        'Die Gegenseite hat eine 2 geworfen und einen Stein wieder eingesetzt.',
        '对手掷出 2，让一枚深色棋子重新入场。') },
      { want: 'roll', v: 1, x: yours },
      { want: 'move', only: 0, x: [
        ['A 1. One more square takes your front piece onto the rosette in the middle. Tap it.', 'The second gift of a rosette: a piece standing on one cannot be captured. This middle rosette is the best square on the board. And you get another throw.'],
        ['Eine 1. Ein Feld weiter steht Ihr vorderer Stein auf der Rosette in der Mitte. Tippen Sie ihn an.', 'Der zweite Vorteil einer Rosette: Ein Stein, der dort steht, kann nicht geschlagen werden. Die mittlere Rosette ist das beste Feld des Bretts. Und Sie dürfen noch einmal würfeln.'],
        ['1 点。你最前面那枚再走 1 格，就是中间的花位。点它。', '花位的第二个好处：站在花位上的棋子不会被吃。中间这个花位是全盘最好的位置。而且，你又可以再掷一次。']] },
      { want: 'roll', v: 0, pass: 1, x: [
        ['Take your extra throw.', 'No die shows a white top corner: a 0. Nothing can move on a 0, so the turn is over. Luck is part of the game.'],
        ['Nehmen Sie Ihren Extrawurf.', 'Kein Würfel zeigt oben eine weiße Ecke: eine 0. Mit einer 0 kann nichts ziehen, der Zug ist vorbei. Glück gehört zum Spiel.'],
        ['掷奖励的这一次。', '没有一枚骰子的顶角是白色的：0 点。0 点什么也走不了，这一轮就过去了。运气也是游戏的一部分。']] },
      { want: 'watch', opp: { v: 4, i: 0 }, x: opp(
        'Your opponent threw a 4 and went to square 6, two squares behind your front piece. Your piece stands on a rosette, so it cannot be captured.',
        'Die Gegenseite hat eine 4 geworfen und steht nun auf Feld 6, zwei Felder hinter Ihrem vorderen Stein. Der steht auf einer Rosette und kann nicht geschlagen werden.',
        '对手掷出 4，走到第 6 格，就在你最前面那枚的后面 2 格。你的棋子站在花位上，它吃不了。') },
      { want: 'roll', v: 4, x: yours },
      { want: 'move', only: 0, x: [
        ['A 4, the highest throw. Take your front piece four squares, to square 12.', 'It has left the rosette, but the dark piece is six squares behind. A throw is 4 at most, so it cannot reach you this turn.'],
        ['Eine 4, der höchste Wurf. Ziehen Sie Ihren vorderen Stein vier Felder vor, auf Feld 12.', 'Er hat die Rosette verlassen, aber der dunkle Stein steht sechs Felder dahinter. Mehr als 4 gibt ein Wurf nicht her, er kommt in diesem Zug also nicht heran.'],
        ['4 点，最大的点数。让最前面那枚走 4 格，到第 12 格。', '它离开了花位，不过那枚深色棋子在它后面 6 格。一次最多走 4 格，这一轮够不着你。']] },
      { want: 'watch', opp: { v: 3, i: 0 }, x: opp(
        'Your opponent threw a 3 and is now on square 9, only three squares behind you.',
        'Die Gegenseite hat eine 3 geworfen und steht auf Feld 9, nur noch drei Felder hinter Ihnen.',
        '对手掷出 3，追到第 9 格，离你只有 3 格了。') },
      { want: 'roll', v: 3, x: yours },
      { want: 'move', only: 0, x: [
        ['A 3. Count from square 12: 13, 14, and one more step leaves the board. To leave, the number must be exact, never more. Yours is exactly 3. Tap the piece and take it home.', 'Your first piece is home! With a higher number it could not have moved. With a lower one it would simply have moved closer.'],
        ['Eine 3. Zählen Sie ab Feld 12: 13, 14, und der nächste Schritt führt vom Brett. Zum Hinausziehen muss die Zahl genau passen, mehr geht nicht. Ihre 3 passt genau. Tippen Sie den Stein an und bringen Sie ihn ins Ziel.', 'Ihr erster Stein ist im Ziel! Mit einer höheren Zahl hätte er nicht ziehen dürfen. Mit einer niedrigeren wäre er einfach näher herangerückt.'],
        ['3 点。从第 12 格数起：13，14，再一步就出了棋盘。离开棋盘，点数必须刚刚好，不能多。你正好是 3。点它，送它回家。', '第一枚棋子到家了！点数要是多了，它就不能走；要是少了，就先往前挪几格。']] },
      { want: 'end', x: [
        ['You now know every rule. Throw, then choose one piece to move. A rosette gives another throw and keeps a piece safe. Pieces can be captured in the middle row. Leaving the board takes the exact number. One more: if any piece can move, you must move. The first to bring all seven home wins.'],
        ['Jetzt kennen Sie alle Regeln. Würfeln, dann einen Stein wählen. Eine Rosette bringt einen Extrawurf und schützt den Stein. In der Mittelreihe kann geschlagen werden. Hinaus geht es nur mit der genauen Zahl. Und noch eine: Wer ziehen kann, muss ziehen. Es gewinnt, wer zuerst alle sieben Steine im Ziel hat.'],
        ['全部规则你都学会了。先掷骰，再选一枚棋子走。花位能让你再掷一次，还能保护棋子。中间一排可以吃子。离开棋盘要点数刚好。还有一条：只要有棋子能走，就必须走。先让 7 枚全部到家的人赢。']] }
    ]),
    bm: build('bm', [
      { want: 'next', glow: 1, x: [
        ['This is the game written on the tablet, as Irving Finkel reconstructs it. It is a race too, with stakes added. You have five different birds, and so has your opponent. Whoever takes all five along the route and off the board first wins the race. If you have not done the lesson on the Ur board yet, start there.'],
        ['Das ist das Spiel, das auf der Tafel steht, in der Rekonstruktion von Irving Finkel. Auch es ist ein Wettlauf, aber mit Einsätzen. Sie haben fünf verschiedene Vögel, die Gegenseite ebenso. Das Rennen gewinnt, wer zuerst alle fünf über die Strecke und vom Brett bringt. Falls Sie die Lektion zum Brett aus Ur noch nicht kennen, beginnen Sie besser dort.'],
        ['这是泥板上记的玩法，按 Irving Finkel 的复原。同样是比谁先走完，只是多了赌注。你有 5 只不同的鸟，对手也有 5 只。谁先让 5 只鸟全部走完全程、离开棋盘，谁就赢。如果还没学过乌尔棋盘，建议先学那一课。']] },
      { want: 'next', walk: 1, own: [1, 2, 3, 4], both: [5, 16], x: [
        ['The route: follow the white arrows to square 16, and one more step leaves the board. The blue squares are yours alone, the long red row is shared. The rosettes are squares 4, 8, 12 and 16. In this reconstruction no bird ever steps on squares 1 to 3, and nobody knows why.'],
        ['Der Weg: den weißen Pfeilen nach bis Feld 16, ein Schritt weiter führt vom Brett. Die blauen Felder gehören Ihnen allein, die lange rote Reihe benutzen beide. Rosetten sind die Felder 4, 8, 12 und 16. Die Felder 1 bis 3 betritt in dieser Rekonstruktion kein Vogel, und niemand weiß, warum.'],
        ['路线：跟着白色箭头走到第 16 格，再多走一步就离开棋盘。蓝色的格子只有你走，红色的一长排双方共用。花位在第 4、8、12、16 格。在这个复原里，第 1 到 3 格没有鸟会踩到，原因至今没人知道。']] },
      { want: 'next', glow: 1, x: [
        ['The red number on each bird is the throw it needs to come on: Swallow 2, Storm-bird 5, Raven 6, Rooster 7, Eagle 10. The birds come on one by one in that order. The three numbers in a row are counters: 15 for you, 15 for your opponent, and 20 in the pool.'],
        ['Die rote Zahl an jedem Vogel ist der Wurf, den er zum Einsetzen braucht: Schwalbe 2, Sturmvogel 5, Rabe 6, Hahn 7, Adler 10. Die Vögel kommen einer nach dem anderen in dieser Reihenfolge ins Spiel. Die drei Zahlen nebeneinander sind Marken: 15 für Sie, 15 für die Gegenseite und 20 im Topf.'],
        ['每只鸟身上的红色数字，是它入场要掷出的点数：燕子 2，风暴鸟 5，渡鸦 6，公鸡 7，鹰 10。鸟要按这个次序一只一只入场。并排的三个数字是筹码：你 15 枚，对手 15 枚，公池里 20 枚。']] },
      { want: 'roll', v: 2, x: [
        ['The dice are two knucklebones. The small one, from a sheep, is thrown first and gives 1 to 4. Press Throw.'],
        ['Gewürfelt wird mit zwei Knöchelchen. Zuerst kommt das kleine, vom Schaf. Es gibt 1 bis 4. Drücken Sie „Würfeln“.'],
        ['骰子是两块骨头。先掷小的那块，羊骨，它给出 1 到 4。按“掷骰”。']] },
      { want: 'move', only: 0, x: [
        ['The sheep bone shows 2, just what the Swallow needs to come on. Tap the Swallow.', 'The Swallow goes straight to square 4, a rosette. In this game, landing on a rosette pays you counters from the pool. The Swallow is worth 3, so you now have 18.'],
        ['Der Schafknochen zeigt 2, genau die Zahl, mit der die Schwalbe ins Spiel kommt. Tippen Sie die Schwalbe an.', 'Die Schwalbe kommt direkt auf Feld 4, eine Rosette. In diesem Spiel bringt eine Rosette Marken aus dem Topf. Die Schwalbe ist 3 wert, Sie haben jetzt also 18.'],
        ['羊骨是 2，正好是燕子入场的点数。点一下燕子。', '燕子直接落在第 4 格，那是一个花位。在这种玩法里，落在花位上能从公池拿筹码。燕子值 3 枚，所以你现在有 18 枚。']] },
      { want: 'watch', opp: { v: 2, i: 0 }, x: opp(
        'Your opponent also threw a 2. Their Swallow came on and took 3 counters as well.',
        'Auch die Gegenseite hat eine 2 geworfen. Ihre Schwalbe ist im Spiel und hat ebenfalls 3 Marken bekommen.',
        '对手也掷出 2，它的燕子也入场了，同样拿了 3 枚。') },
      { want: 'roll', v: 1, x: [['Your turn. Throw the sheep bone.'], ['Sie sind dran. Werfen Sie den Schafknochen.'], ['轮到你。掷羊骨。']] },
      { want: 'ox', yes: true, x: [
        ['The sheep bone shows 1. You could move the Swallow one square. Or you can gamble and throw the big bone, from an ox. It answers only yes or no. Yes: 1 becomes 5, 2 becomes 6, 3 becomes 7, 4 becomes 10. No: the turn is lost. You need a 5 to bring on the Storm-bird, so take the gamble: press “Throw the ox bone”.'],
        ['Der Schafknochen zeigt 1. Sie könnten die Schwalbe ein Feld vorrücken. Oder Sie wagen etwas und werfen den großen Knochen, vom Rind. Er antwortet nur mit Ja oder Nein. Ja: Aus 1 wird 5, aus 2 wird 6, aus 3 wird 7, aus 4 wird 10. Nein: Der Zug ist verloren. Für den Sturmvogel brauchen Sie eine 5, also wagen Sie es: Drücken Sie „Rinderknochen werfen“.'],
        ['羊骨是 1。你可以让燕子走 1 格，也可以赌一把，再掷大的那块，牛骨。牛骨只回答“是”或“否”。“是”：1 变 5，2 变 6，3 变 7，4 变 10。“否”：这一轮作废。风暴鸟入场需要 5，所以赌一次：按“掷牛骨”。']] },
      { want: 'move', only: 1, x: [
        ['The ox bone says yes! Your 1 is now a 5, the Storm-bird’s number. Tap the Storm-bird.', 'The Storm-bird comes on at square 5, the square with its own number. The Raven, the Rooster and the Eagle do the same on squares 6, 7 and 10.'],
        ['Der Rinderknochen sagt Ja! Aus Ihrer 1 ist eine 5 geworden, die Zahl des Sturmvogels. Tippen Sie den Sturmvogel an.', 'Der Sturmvogel kommt auf Feld 5 ins Spiel, das Feld mit seiner Zahl. Rabe, Hahn und Adler tun dasselbe auf den Feldern 6, 7 und 10.'],
        ['牛骨说“是”！1 变成了 5，正是风暴鸟的点数。点风暴鸟。', '风暴鸟落在第 5 格，和它的点数同号。渡鸦、公鸡、鹰也一样，分别从第 6、7、10 格入场。']] },
      { want: 'watch', opp: { v: 1, ox: false }, x: opp(
        'Your opponent threw a 1 and gambled on the ox bone too. It said no, and their turn was lost. So think before you throw the ox bone: the sheep bone’s number may be good enough.',
        'Die Gegenseite hat eine 1 geworfen und es ebenfalls mit dem Rinderknochen versucht. Er sagte Nein, und der Zug war verloren. Überlegen Sie also vor dem Rinderknochen, ob die Zahl des Schafknochens nicht schon reicht.',
        '对手掷出 1，也去赌牛骨。牛骨说“否”，它这一轮什么也没走成。所以掷牛骨之前要想清楚：羊骨的点数是不是已经够用。') },
      { want: 'roll', v: 3, x: [['Your turn. Throw the sheep bone.'], ['Sie sind dran. Werfen Sie den Schafknochen.'], ['轮到你。掷羊骨。']] },
      { want: 'move', only: 1, x: [
        ['A 3, and no need to gamble. The Storm-bird goes three squares from square 5 and lands on the rosette on square 8. Tap the Storm-bird.', 'More counters. The Storm-bird, the Raven and the Rooster are worth 4 each, the Swallow 3, the Eagle 5. As on the Ur board, a bird on a rosette cannot be knocked off.'],
        ['Eine 3, und diesmal brauchen Sie nichts zu wagen. Der Sturmvogel geht von Feld 5 drei Felder und landet auf der Rosette auf Feld 8. Tippen Sie ihn an.', 'Wieder Marken. Sturmvogel, Rabe und Hahn sind je 4 wert, die Schwalbe 3, der Adler 5. Wie auf dem Brett aus Ur kann ein Vogel auf einer Rosette nicht geschlagen werden.'],
        ['3 点，这次不用赌。风暴鸟从第 5 格走 3 格，正好落在第 8 格的花位上。点风暴鸟。', '又拿到筹码了。风暴鸟、渡鸦、公鸡各值 4 枚，燕子 3 枚，鹰 5 枚。和乌尔棋盘一样，站在花位上的鸟不会被打下。']] },
      { want: 'watch', opp: { v: 3, i: 0 }, x: opp(
        'Your opponent threw a 3, and their Swallow went to square 7, into the shared row.',
        'Die Gegenseite hat eine 3 geworfen, und ihre Schwalbe steht nun auf Feld 7, in der gemeinsamen Reihe.',
        '对手掷出 3，它的燕子走到第 7 格，进了双方共用的那一排。') },
      { want: 'roll', v: 3, x: [['Your turn. Throw the sheep bone.'], ['Sie sind dran. Werfen Sie den Schafknochen.'], ['轮到你。掷羊骨。']] },
      { want: 'move', only: 0, x: [
        ['A 3 again. Your Swallow on square 4 goes three squares and lands exactly on the dark Swallow. The red circle shows that you can knock it off. Tap your Swallow.', 'The dark Swallow is knocked off and lies beside the board again. It needs another 2 to come back.'],
        ['Wieder eine 3. Ihre Schwalbe auf Feld 4 geht drei Felder und landet genau auf der dunklen Schwalbe. Der rote Kreis zeigt, dass Sie sie schlagen können. Tippen Sie Ihre Schwalbe an.', 'Die dunkle Schwalbe ist geschlagen und liegt wieder neben dem Brett. Sie braucht erneut eine 2, um zurückzukommen.'],
        ['又是 3。你的燕子在第 4 格，走 3 格正好落在对手的燕子上。红色圆圈表示可以把它打下去。点你的燕子。', '对手的燕子被打下，回到了棋盘外。它要再掷出 2 才能回来。']] },
      { want: 'watch', opp: { v: 2, i: 0 }, x: opp(
        'Your opponent was lucky and threw a 2 at once. Their Swallow is back and took 3 more counters from the pool.',
        'Die Gegenseite hatte Glück und warf sofort eine 2. Ihre Schwalbe ist zurück und hat noch einmal 3 Marken aus dem Topf genommen.',
        '对手运气不错，马上掷出 2。它的燕子回来了，又从公池拿了 3 枚。') },
      { want: 'roll', v: 2, x: [['Your turn. Throw the sheep bone.'], ['Sie sind dran. Werfen Sie den Schafknochen.'], ['轮到你。掷羊骨。']] },
      { want: 'move', only: 0, x: [
        ['A 2. Now for the other side of the rosettes: a bird that passes over a rosette without stopping on it pays its own value into the pool. Your Swallow is on square 7, and two squares take it over the rosette on square 8. Do it this once to see what happens: tap the Swallow.', 'You paid 3 counters into the pool. The tablet calls this “hunger for the pack”. Avoid it when you can. Moving the Storm-bird instead would have cost nothing.'],
        ['Eine 2. Nun zur Kehrseite der Rosetten: Ein Vogel, der über eine Rosette hinwegzieht, ohne darauf stehen zu bleiben, zahlt seinen eigenen Wert in den Topf. Ihre Schwalbe steht auf Feld 7, zwei Felder führen sie über die Rosette auf Feld 8. Probieren Sie es dieses eine Mal aus: Tippen Sie die Schwalbe an.', 'Sie haben 3 Marken in den Topf gezahlt. Die Tafel nennt das „Hunger für die Meute“. Vermeiden Sie es, wo es geht. Mit dem Sturmvogel hätte der Zug nichts gekostet.'],
        ['2 点。现在看看花位的另一面：鸟如果越过花位却没有停在上面，就要向公池交出和它身价相同的筹码。你的燕子在第 7 格，走 2 格会越过第 8 格的花位。为了看看后果，这次故意这样走：点燕子。', '你向公池交了 3 枚。泥板上把这叫作“众伙伴挨饿”，平时要尽量避免。这一轮如果走风暴鸟，就一枚也不用交。']] },
      { want: 'roll', v: 1, cut: { p: [[16, 12, 10, 0, 0], [9, 5, 0, 0, 0]], e: [3, 2], c: [24, 19], pool: 7 }, x: [
        ['Let us skip ahead a few turns. Your Swallow has reached square 16, the last rosette. Leaving the board takes the exact number, as on the Ur board: from square 16 that is a 1. Throw the sheep bone.'],
        ['Springen wir ein paar Züge weiter. Ihre Schwalbe steht auf Feld 16, der letzten Rosette. Hinaus geht es wie auf dem Brett aus Ur nur mit der genauen Zahl: Von Feld 16 ist das eine 1. Werfen Sie den Schafknochen.'],
        ['快进到几轮以后。你的燕子已经走到第 16 格，最后一个花位。和乌尔棋盘一样，离开棋盘要点数刚好：从第 16 格出去只需要 1。掷羊骨。']] },
      { want: 'move', only: 0, x: [
        ['A 1, just right. Tap the Swallow and take it home.', 'The Swallow is home. The side that brings all five birds home wins the race. The winner takes what is left in the pool and collects a fine for every bird the other side still has on the board.'],
        ['Eine 1, genau richtig. Tippen Sie die Schwalbe an und bringen Sie sie ins Ziel.', 'Die Schwalbe ist im Ziel. Das Rennen gewinnt, wer alle fünf Vögel im Ziel hat. Der Sieger bekommt den Rest des Topfes und dazu eine Buße für jeden Vogel, den die Gegenseite noch auf dem Brett hat.'],
        ['正好是 1。点燕子，送它回家。', '燕子到家了。先让 5 只鸟全部到家的一方获胜。赢家拿走公池里剩下的筹码，还能就对方每只留在棋盘上的鸟收一笔罚金。']] },
      { want: 'end', x: [
        ['You now know the game of the tablet. The sheep bone gives the number, and the ox bone is a gamble. Rosettes pay, and passing over them costs. If you can move, you must. In a real game the middle row carries the Roman numerals I to XII. They number the twelve signs on the front of the tablet, and when a bird stops on one, the list of moves shows the phrase written for that square.'],
        ['Jetzt kennen Sie das Spiel der Tafel. Der Schafknochen gibt die Zahl, der Rinderknochen ist ein Wagnis. Rosetten bringen Marken, das Überspringen kostet. Wer ziehen kann, muss ziehen. In einer richtigen Partie trägt die Mittelreihe die römischen Zahlen I bis XII. Sie zählen die zwölf Zeichen auf der Vorderseite der Tafel, und bleibt ein Vogel auf einem stehen, zeigt die Zugliste den Spruch zu diesem Feld.'],
        ['泥板玩法你已经会了。羊骨给点数，牛骨可以赌。花位给筹码，越过要交。能走就必须走。正式下棋时，中间一排标的是罗马数字 I 到 XII，那是泥板正面十二个星座的编号。鸟停在哪一格，走子记录里就会出现写给那一格的短语。']] }
    ])
  };
})();
if (typeof module !== 'undefined') module.exports = LESSON;
