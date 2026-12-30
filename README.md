# The Royal Game of Ur

![The game board from Ur, twenty inlaid squares, in the middle of a game](royal-game-of-ur-card.png)

A playable Royal Game of Ur (Game of Twenty Squares) with the evidence beside it: the board from the Royal Cemetery at Ur, the cuneiform tablet that preserves some of the rules, and a list of what has to be assumed before anyone can play.

Online: <https://koprophagos.neocities.org/royal-game-of-ur>

For Windows: [`download/Royal-Game-of-Ur-windows.zip`](https://github.com/Skatophagos/royal-game-of-ur/raw/main/download/Royal-Game-of-Ur-windows.zip) (see [below](#the-windows-program))

The page is in English (default), German and Chinese.

Deutsch und 中文 stehen am Ende dieser Datei.

## What is in it

- **Two games.** *Board from Ur*: seven pieces and four tetrahedral dice on the third-millennium board (BM 120834). *Game of the tablet*: five birds, a sheep and an ox knucklebone, and counters, after Irving Finkel's reconstruction (2007) from the tablet BM 33333B of 177 BCE.
- **Three ways to play.** Against the computer, two people at one screen, or online in rooms with a pairing code and an optional password.
- **Nine opponents.** The computer plays as one of nine figures known from tablets: the schoolboy of a Sumerian school poem (for beginners), Šulgi, Šiduri, Ashurbanipal, Hammurabi, Ea-nāṣir, the scribe of the rules tablet, Gilgamesh, and Enki/Ea. Each has a [way of playing](#the-opponents) taken from what the tablets say, a card with those tablets, how they are read and where they are published, a portrait, a name set in the cuneiform of its time, and things to say at the board. What they say was written for this page and is no quotation.
- **A profile, results and seals.** A name for your records, your results against each opponent, and twenty seals to win, ten of them hidden until found. Everything can be saved to one file and read into another browser, where it is added to what is there.
- **A lesson for beginners.** Each game is taught by playing a short one, one action at a time.
- **Game records.** Every finished game is written down and can be replayed, saved as text, passed on as a link and read back in. The [notation](#the-notation) is new and made for these two games. For fun, a record can also be written in cuneiform and drawn as a clay tablet.
- **Background music.** The Hurrian hymn h.6 from Ugarit on a synthesised harp, after any of thirteen published readings, one of them (Dumbrill 2014–2017, maqamised) with its notes bent by commas. It begins when the game is entered from the opening screen, unless the tick there is taken away: with a reading drawn by lot, and then all readings in turn, two seconds of silence between them; or one reading once or round and round, or readings by lot, with tempo and a human touch to set. Seventeen of the other Hurrian pieces from Ugarit can be chosen as well, singly or one after another, as numbered or shuffled: by any scholar's rules, as Hagel's files of 1998 have them, or from the plates of Dumbrill 2005; where the clay is broken the music pauses, plays on, or fills the break with made-up terms, which the panel says. The whole [workbench for the hymn](https://github.com/Skatophagos/Hurrian-6) opens inside the panel, or over the whole screen; its play bar then takes the place of the panel's own and is the same switch, and what is set in the one is set in the other; a reading of one's own made there is kept while others are played. Or your own audio files, which stay in the browser.
- **The tablet.** Photographs, transliteration, a new translation into three languages, notes on where the editions differ, and eight open questions.
- **Assumptions you can change.** The tablet covers how the pieces enter and what the rosettes bring. It is silent on the route, captures and winning. Fourteen such points can be switched, each labelled with who proposed it, and played through. The board from Ur has six [routes](#routes) to choose from. Online, both players see what a room has changed before the first move, and the guest has to agree.

### Routes

| Route | Squares | Proposed by |
|---|---|---|
| `bell` (default) | 14 | Bell 1979; Finkel 2007 |
| `masters` | 16 | Masters, *Online Guide to Traditional Games* |
| `skiriuk` | 23 | Skiriuk (route only) |
| `botermans` | 20 | Botermans et al. 1987, after Bell 1969 and Grunfeld; from Soubeyrand's drawing |
| `murray` | 27, home along one's own edge | Murray 1952: 20–21, as Masters reports it |
| `murray2` | 27, home along the opponent's edge | Murray 1952: 20–21, as in the RoyalUr library |

Murray's book was not at hand, and the later accounts disagree about his last four squares, so both versions are offered. If you can look at the page, please open an issue. On the last four routes pieces come back along the middle row, turned over. These routes, and the dice worth 0, 1, 4 and 5, need version 1.3.0 on both sides of an online game.

### The opponents

| Opponent | How the computer plays as them | From |
|---|---|---|
| The schoolboy | moves whatever comes to hand, every time | Schooldays (Edubba A), CDLI P464238 |
| Šulgi | always moves the piece that is furthest along | the run from Nippur to Ur and back, Šulgi A |
| Šiduri | takes whatever comes to hand almost every second move | her advice to Gilgamesh, VAT 4105 + BM 96974 |
| Ashurbanipal | takes a piece whenever one can be taken | his annals, Rassam Cylinder (RINAP 5/1 no. 11) |
| Hammurabi | takes only while more of his pieces have been taken than he has taken | the stele, §§ 196–200 |
| Ea-nāṣir | goes to a rosette whenever he can | Nanni's complaint, UET 5 81 |
| Itti-Marduk-balāṭu | plays the plain game; the measure for the others | the colophon of BM 33333B |
| Gilgamesh | weighs what the next throw could take from him | the epic, tablet I |
| Enki / Ea | looks two turns ahead | Gilgamesh XI; "Inana and Enki" |

The order is that of strength, measured in games against the scribe (`node test/opponents.js --strength`): over 1500 games each, they won 0, 3, 7, 27, 32, 44, 51, 51 and 64 in a hundred. The three strengths of earlier versions live on as Šiduri, the scribe and Ea, and a game record gives the opponent by name. The names are drawn from the typefaces Assurbanipal, Santakku, SantakkuM and Esagil (fonts created by Sylvie Vanséveren, available on the Hethitologie Portal Mainz) and from Noto Sans Cuneiform; the page carries the drawn names, not the typefaces.

## Using it

`index.html` is the whole page in one file (about 3.4 MB). Open it in a browser, send it to somebody, or put it on any web space under any name. Playing against the computer or at one screen needs no network. Point at a piece, or at a place it can go to, and the two light up together with the way between them. The space bar throws, digits choose a piece, and in a replay the arrow keys go back and forth.

**Online play** has no server of its own. The two browsers connect directly (WebRTC); the public [PeerJS](https://peerjs.com) server introduces them, and the first visitor's browser keeps the list of rooms for the others. Four things follow:

- Every copy of the page, wherever it is hosted, shares one lobby.
- The two players' browsers can see each other's network address.
- A browser that may not connect to others (behind some VPNs, company networks or strict privacy settings) cannot play online. The page checks this first and says so.
- The password keeps strangers out of a room. It does not protect anything secret, so use a throwaway word. Nothing stops somebody who edits the code from cheating.

A host that forbids outgoing connections (a strict `connect-src` policy) switches online play off and leaves the rest working.

### The Windows program

`Royal-Game-of-Ur.exe` shows the same page in a window of its own. Nothing is installed: unpack the zip and start the program. It needs 64-bit Windows 10 or 11 and uses Microsoft's WebView2, which Windows 11 brings along; where that is missing, the program opens the page in the normal browser instead. F11 fills the screen. Settings, results, seals and game records are kept in `%LocalAppData%\RoyalGameOfUr`.

The program is not signed, so Windows may warn before the first start ("Windows protected your PC", then "More info" and "Run anyway"). If you would rather not, `index.html` does the same in any browser. The source is in `windows/`.

## The notation

A record is a plain text file: a few lines about the game, then the turns, Light on the left and Dark on the right.

```
[Game "Royal Game of Ur"]
[Board "Ur"]
[Date "2026.12.28"]
[Light "Ea-nāṣir"]
[Dark "Nanni"]
[Assumptions "default"]
[Result "0-0 *"]

1. 2:0-2                      3:0-3
2. 2:2-4* {Too early?} 1:0-1  1:3-4* 0:-
3. 1:4-5                      1:4x5
0-0 *
```

| Written | Meaning |
|---|---|
| `3:4-7` | throw 3, from house 4 to house 7, counted along that side's own route. On a route that passes a square twice the square has two numbers, so the notation says which way a piece is going |
| `2:0-2` | 0 is the hand: a piece enters |
| `2:2-4*` | the star is a rosette; on the Ur board the extra throw follows in the same cell |
| `3:4x7` | an opposing piece is knocked off |
| `1:14-off` | the piece leaves the board |
| `3:-` | throw 3, but nothing can move (own piece in the way, or the opponent holds the rosette); a throw of 0 is always `0:-` |
| `1:SIM8-9` | game of the tablet: the birds go by the signs that write them there: SIM Swallow, UD Storm-bird (U₄.GAL), UGA Raven, DAR Rooster (DAR.LUGAL), TE Eagle (TE₈) |
| `3>7:DAR0-7` | the sheep bone gave 3, the ox bone turned it into 7 |
| `2>0:-` | the ox bone said no, the turn is lost |
| `2+5:DAR0-7` | two dice added, where the assumptions say so |
| `{…}` | a remark, shown in the replay |

The button “Akkadian” writes the same record in cuneiform, throw by throw, for example `𒐈 ○ 𒋫 𒐉 𒂗 𒐌` (3 ○ TA 4 EN 7, *ultu 4 adi 7*) for `3:4-7`, dated in the Seleucid era. It can be saved, copied and opened again like the ordinary form, and “Clay tablet” draws it as a picture. The key on the page says which words come from BM 33333B, which from the astronomers and scribes of the time, and that the notation itself is a joke of ours.

`[Board]` is `Ur` or `Tablet`. `[Assumptions]` lists what differs from the defaults, for example `route=masters, safe=no`. `*` after the result marks an unfinished game. When a record is read in, every throw and move is checked against the rules it was played by, and the page names the first one that does not fit. A link holds the same game (without remarks) in about a hundred characters.

## Sources and licences

| Part | Source | Licence |
|---|---|---|
| Program, drawings, lesson, translations and notes | this repository | MIT |
| Photographs of the tablet (`img/`, cropped) | © The Trustees of the British Museum, [W_Rm-III-6-b](https://www.britishmuseum.org/collection/object/W_Rm-III-6-b) | CC BY-NC-SA 4.0 |
| Transliteration of the reverse (`REV` in `src/tablet.js`) | adapted from the electronic Babylonian Library, [BM.33333.B](https://www.ebl.badw.de/library/BM.33333.B): Peterson, revised by Jiménez and López-Kuczmik, March 2026 | CC BY-NC-SA 4.0 |
| The opponents' names in cuneiform (`src/names.js`, outlines only) | drawn from Assurbanipal, Santakku, SantakkuM and Esagil, fonts created by Sylvie Vanséveren, available on the [Hethitologie Portal Mainz](https://www.hethport.uni-wuerzburg.de/cuneifont/), and from Noto Sans Cuneiform | the typefaces themselves are not included |
| Portraits of the opponents (`img/foes/`) | made by the author of this repository with Google Gemini, from descriptions written for the page; illustrations, not reconstructions | AI-generated |
| Workbench for the Hurrian hymn h.6 (`workbench/`, its engine in `src/hymn.js`, its instruments in `src/strings.js` and the hand that plays them in `src/perform.js`) | [Skatophagos/Hurrian-6](https://github.com/Skatophagos/Hurrian-6), by the same author; the editions and studies it rests on are listed in the workbench | as in that repository |
| PeerJS 1.5.5 | [peerjs.com](https://peerjs.com) | MIT |
| go-webview2, Go (only in the Windows program) | [wailsapp/go-webview2](https://github.com/wailsapp/go-webview2), [go.dev](https://go.dev) | MIT, BSD (`windows/THIRD-PARTY.txt`) |
| Noto Sans Cuneiform (`fonts/`, cut down to the signs used) | The Noto Project Authors | SIL Open Font License 1.1 |
| Oracc Global Sign List (which sign has which value) | Oracc | consulted |
| Alegreya Sans, Gentium Book Plus (`fonts/`, the extended Latin files cut down to the characters used) | Huerta Tipográfica; SIL International | SIL Open Font License 1.1 |

Because of the second and third rows, **the page as a whole may not be used commercially**.

The reconstruction is Finkel's: I. L. Finkel, "On the Rules for the Royal Game of Ur", in I. L. Finkel (ed.), *Ancient Board Games in Perspective* (London: British Museum Press, 2007), 16–32. The other sources are listed on the page.

The transliteration comes from published editions (the back from eBL, the front from Finkel 2007, p. 27) and was not checked against the clay. The translations were written by Claude, an AI model made by Anthropic, along with the program, and no Assyriologist has checked them. Corrections are welcome as issues.

## Working on it

```
npm install          # PeerJS and the typefaces
npm test             # both lessons, all 514 combinations of assumptions played through, their records written and read back, in cuneiform too; the nine opponents' habits; results, seals and the saved file
npm run build        # writes index.html and windows/page.html
npm run simulate     # the figures quoted under "How much is luck"
```

| File | What it is |
|---|---|
| `src/engine.js` | the rules, the assumptions (`OPTS`), the computer player and the habits of the nine opponents (`FOES`); no interface code |
| `src/foes.js`, `src/names.js`, `src/saga.js` | the opponents' cards, lines and seals in three languages; their names in cuneiform as outlines; results, seals and the file that carries them |
| `src/tablet.js` | readings, translations and notes for BM 33333B |
| `src/i18n.js` | all other text in three languages, the open questions, the list of sources |
| `src/record.js` | game records: notation, link code, checking |
| `src/akkad.js`, `src/clay.js` | the records in cuneiform, and the picture of the tablet |
| `src/music.js`, `src/strings.js`, `src/hymn.js`, `workbench/` | background music: the playing; the harp and the lyre, the same file as in the workbench; the engine of the Hurrian hymn h.6; its workbench |
| `src/tutor.js` | the two lessons, as scripts for the engine |
| `src/net.js` | lobby and rooms |
| `src/ui.js`, `src/index.html` | the page |
| `build.js` | puts everything into `index.html` |
| `windows/` | the Windows program, a small Go wrapper around the page |
| `tools/fonts.py`, `tools/card.py`, `tools/icon.py` | the embedded fonts, the preview image, the program's icon |
| `tools/portraits.py` | the opponents' portraits, made ready for the page (`img/foes/`) |
| `tools/names.py`, `tools/hymn.js` | the opponents' names as outlines (needs the typefaces, which are not in this repository); `src/hymn.js` from the workbench's sources |
| `tools/learn.js`, `tools/simulate.js` | how the computer player was trained, and the statistics |

---

## Deutsch

Das Königliche Spiel von Ur zum Spielen, mit den Quellen daneben: das Brett aus dem Königsfriedhof von Ur, die Keilschrifttafel BM 33333B (177 v. Chr.) mit einem Teil der Regeln in Umschrift und Übersetzung, und eine Liste dessen, was man annehmen muss, um überhaupt spielen zu können. Vierzehn solcher Annahmen lassen sich umstellen und durchspielen. Gespielt wird gegen den Computer, zu zweit an einem Bildschirm oder online in Räumen mit Code. Der Computer spielt als eine von neun Gestalten, die von Tontafeln bekannt sind (der Schuljunge eines sumerischen Schulgedichts, Šulgi, Šiduri, Assurbanipal, Hammurabi, Ea-nāṣir, der Schreiber der Regeltafel, Gilgamesch, Enki/Ea), jede mit eigener Spielweise, einem Porträt, einer Karte zu ihren Tafeln und einem Namen in der Keilschrift ihrer Zeit; dazu ein Profil mit Ergebnissen und zwanzig Siegeln, das sich als Datei in einen anderen Browser mitnehmen lässt. Eine Anleitung führt Schritt für Schritt durch je eine kurze Partie. Jede beendete Partie wird in einer eigenen Notation mitgeschrieben und lässt sich nachspielen, speichern und weitergeben. Dazu kommen Hintergrundmusik (der hurritische Hymnus h.6 nach dreizehn Lesungen, mit der ganzen Werkbank dazu, oder eigene Audiodateien) und, zum Spaß, die Notation einer Partie in Keilschrift und als Bild einer Tontafel.

`index.html` enthält alles in einer Datei. Für Windows gibt es dieselbe Seite als Programm (`download/`). Die Fotos (British Museum) und die Umschrift (nach eBL) stehen unter CC BY-NC-SA 4.0, daher darf die Seite als Ganzes nicht kommerziell genutzt werden. Die Übersetzungen stammen von Claude, einem KI-Modell, und wurden nicht assyriologisch geprüft.

## 中文

可以玩的乌尔王族棋，证据就摆在旁边：乌尔王陵出土的棋盘，记有部分规则的楔形文字泥板 BM 33333B（公元前177年，附转写和翻译），以及要玩起来必须先假设的那些地方。其中十四条假设可以自己改，改完就能按它下一盘。可以跟电脑下、两人同机下，也可以联机开房间下（有配对码，密码可选）。电脑会扮成泥板上有记载的九位人物之一（学堂诗里总挨打的小学生、舒尔吉、西杜丽、亚述巴尼拔、汉谟拉比、埃阿-纳西尔、抄规则泥板的书吏、吉尔伽美什、恩基／埃阿），各有各的下法，各有一幅立绘和一张讲相关泥板的卡片，名字用各自时代的楔形文字字体写出；另有档案、战绩和二十枚印章，可以存成文件带到别的浏览器里接着玩。教程会带着完全没接触过的人一步一步下完一小盘。每局下完都会自动记成棋谱，可以回放、存成文件，也可以用链接发给别人。另有背景音乐（胡里颂歌 h.6，十三家读法任选，面板里可以打开完整的工作台；也可以放自己的音频文件），棋谱还能写成楔形文字、做成一张泥板图，纯属整活。

全部内容都在 `index.html` 这一个文件里。`download/` 里另有 Windows 程序版，内容相同。大英博物馆的照片和依据 eBL 的转写采用 CC BY-NC-SA 4.0，所以整个页面不能商用。译文由人工智能模型 Claude 写成，没有经过亚述学者审校。
