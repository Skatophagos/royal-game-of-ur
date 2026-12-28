# The Royal Game of Ur

![The game board from Ur, twenty inlaid squares, in the middle of a game](royal-game-of-ur-card.png)

A playable Royal Game of Ur (Game of Twenty Squares) with the evidence beside it: the board from the Royal Cemetery at Ur, the cuneiform tablet that preserves some of the rules, and a list of what has to be assumed before anyone can play.

Online: <https://koprophagos.neocities.org/royal-game-of-ur>

The page is in English (default), German and Chinese.

Deutsch und 中文 stehen am Ende dieser Datei.

## What is in it

- **Two games.** *Board from Ur*: seven pieces and four tetrahedral dice on the third-millennium board (BM 120834). *Game of the tablet*: five birds, a sheep and an ox knucklebone, and counters, after Irving Finkel's reconstruction (2007) from the tablet BM 33333B of 177 BCE.
- **Three ways to play.** Against the computer (three strengths), two people at one screen, or online in rooms with a pairing code and an optional password.
- **A lesson for beginners.** Each game is taught by playing a short one, one action at a time.
- **The tablet.** Photographs, transliteration, a new translation into three languages, notes on where the editions differ, and eight open questions.
- **Assumptions you can change.** The tablet covers how the pieces enter and what the rosettes bring. It is silent on the route, captures and winning. Fourteen such points can be switched, each labelled with who proposed it, and played through. Online, both players see what a room has changed before the first move, and the guest has to agree.

## Using it

`index.html` is the whole page in one file (1.2 MB). Open it in a browser, send it to somebody, or put it on any web space under any name. Playing against the computer or at one screen needs no network.

**Online play** has no server of its own. The two browsers connect directly (WebRTC); the public [PeerJS](https://peerjs.com) server introduces them, and the first visitor's browser keeps the list of rooms for the others. Four things follow:

- Every copy of the page, wherever it is hosted, shares one lobby.
- The two players' browsers can see each other's network address.
- A browser that may not connect to others (behind some VPNs, company networks or strict privacy settings) cannot play online. The page checks this first and says so.
- The password keeps strangers out of a room. It does not protect anything secret, so use a throwaway word. Nothing stops somebody who edits the code from cheating.

A host that forbids outgoing connections (a strict `connect-src` policy) switches online play off and leaves the rest working.

## Sources and licences

| Part | Source | Licence |
|---|---|---|
| Program, drawings, lesson, translations and notes | this repository | MIT |
| Photographs of the tablet (`img/`, cropped) | © The Trustees of the British Museum, [W_Rm-III-6-b](https://www.britishmuseum.org/collection/object/W_Rm-III-6-b) | CC BY-NC-SA 4.0 |
| Transliteration of the reverse (`REV` in `src/tablet.js`) | adapted from the electronic Babylonian Library, [BM.33333.B](https://www.ebl.badw.de/library/BM.33333.B): Peterson, revised by Jiménez and López-Kuczmik, March 2026 | CC BY-NC-SA 4.0 |
| PeerJS 1.5.5 | [peerjs.com](https://peerjs.com) | MIT |
| Alegreya Sans, Gentium Book Plus (`fonts/`, the extended Latin files cut down to the characters used) | Huerta Tipográfica; SIL International | SIL Open Font License 1.1 |

Because of the second and third rows, **the page as a whole may not be used commercially**.

The reconstruction is Finkel's: I. L. Finkel, "On the Rules for the Royal Game of Ur", in I. L. Finkel (ed.), *Ancient Board Games in Perspective* (London: British Museum Press, 2007), 16–32. The other sources are listed on the page.

The transliteration comes from published editions (the back from eBL, the front from Finkel 2007, p. 27) and was not checked against the clay. The translations were written by Claude, an AI model made by Anthropic, along with the program, and no Assyriologist has checked them. Corrections are welcome as issues.

## Working on it

```
npm install          # PeerJS and the two typefaces
npm test             # both lessons, and all 514 combinations of assumptions, played through
npm run build        # writes index.html
npm run simulate     # the figures quoted under "How much is luck"
```

| File | What it is |
|---|---|
| `src/engine.js` | the rules, the assumptions (`OPTS`) and the computer player; no interface code |
| `src/tablet.js` | readings, translations and notes for BM 33333B |
| `src/i18n.js` | all other text in three languages, the open questions, the list of sources |
| `src/tutor.js` | the two lessons, as scripts for the engine |
| `src/net.js` | lobby and rooms |
| `src/ui.js`, `src/index.html` | the page |
| `build.js` | puts everything into `index.html` |
| `tools/fonts.py`, `tools/card.py` | the embedded fonts and the preview image |
| `tools/learn.js`, `tools/simulate.js` | how the computer player was trained, and the statistics |

---

## Deutsch

Das Königliche Spiel von Ur zum Spielen, mit den Quellen daneben: das Brett aus dem Königsfriedhof von Ur, die Keilschrifttafel BM 33333B (177 v. Chr.) mit einem Teil der Regeln in Umschrift und Übersetzung, und eine Liste dessen, was man annehmen muss, um überhaupt spielen zu können. Vierzehn solcher Annahmen lassen sich umstellen und durchspielen. Gespielt wird gegen den Computer, zu zweit an einem Bildschirm oder online in Räumen mit Code. Eine Anleitung führt Schritt für Schritt durch je eine kurze Partie.

`index.html` enthält alles in einer Datei. Die Fotos (British Museum) und die Umschrift (nach eBL) stehen unter CC BY-NC-SA 4.0, daher darf die Seite als Ganzes nicht kommerziell genutzt werden. Die Übersetzungen stammen von Claude, einem KI-Modell, und wurden nicht assyriologisch geprüft.

## 中文

可以玩的乌尔王族棋，证据就摆在旁边：乌尔王陵出土的棋盘，记有部分规则的楔形文字泥板 BM 33333B（公元前177年，附转写和翻译），以及要玩起来必须先假设的那些地方。其中十四条假设可以自己改，改完就能按它下一盘。可以跟电脑下、两人同机下，也可以联机开房间下（有配对码，密码可选）。教程会带着完全没接触过的人一步一步下完一小盘。

全部内容都在 `index.html` 这一个文件里。大英博物馆的照片和依据 eBL 的转写采用 CC BY-NC-SA 4.0，所以整个页面不能商用。译文由人工智能模型 Claude 写成，没有经过亚述学者审校。
