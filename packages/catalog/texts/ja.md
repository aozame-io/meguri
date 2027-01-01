## diagrams-diagrameditor

図を描くエディターです。図形を線でつないだ図を 1 ページか複数のページに描き、`.drawio` ファイルとして開いたり保存したりできます。

- `@najimu/ui` とは別のパッケージ `meguri` に入っている
- 選んだ図形の横に出る矢印から別の図形までドラッグすると、線でつながる。矢印を押すと、つながった図形が増える
- 図形をダブルクリックすると文字を書ける。キーボードでもすべて操作できる。Enter で最初の図形、Tab で次の図形を選び、矢印キーで動かす
- エディターが知らないものも、保存したファイルにそのまま残る
- `label` に何の図かを書き、高さは `className` で決める

## diagrams-diagrameditor--empty

新しい図です。一覧の図形を押すと真ん中に置かれます。マウスなら置きたい場所までドラッグできます。

## diagrams-design--on-its-side

横向きのスマホは高さが足りないので、上のバーを短くし、書式は図の下ではなく横に開きます。

## diagrams-diagrameditor--finding

Ctrl+F で、どのページの文字も探せます。鉛筆のボタンで、見つけた文字を置き換えられます。隅の全体図には、ページのどこが見えているかが出ます。

## diagrams-files--one-bar

図の名前とアプリのボタンをエディターのバーに、アプリの項目を「ファイル」メニューに入れた例です。デザインの道具のように、上のバーが 1 段で済みます。

## diagrams-diagrameditor--exploring

「つながりをたどる」を押すと、1 つの図形と、線でつながった図形だけが出ます。ほかの図形を押すとそこへ進み、プラスのボタンでさらに先まで見られます。

## diagrams-diagrameditor--presenting

「ファイル」メニューの「ページを発表する」で、ページを 1 枚ずつ画面いっぱいに見せられます。矢印キーでめくります。

## diagrams-slides

`DiagramEditor` で作るスライドです。決まった大きさのページを、左の一覧で足したり並べ替えたりします。

## diagrams-slides--charts

グラフは、数字の表を持つ図形です。表には、表計算ソフトのセルを貼り付けられます。

## diagrams-slides--coming-up

図形を 1 つずつ順番に出せます。パネルの「順番に出す」で、出かたと、何回目に押したときに出るかを決めます。

## diagrams-slides--first-slides

「ファイル」メニューの「スライドを作る」で下書きの文章を書くか、白紙のスライドから始めます。プラスのボタンで型を選ぶと、文字を入れる場所のあるスライドが増えます。

## diagrams-slides--shown-page

スライドに、同じ図の別のページを載せられます。元のページを直すと、スライドの絵も変わります。

## diagrams-slides--slide-show

バーの「発表」で始めます。発表中は、スライドが画面いっぱいに出ます。クリックか矢印キーで次へ進み、ボタンはポインターを止めると消えます。

## diagrams-slides--themes

テーマを選ぶと、すべてのスライドの色とフォントがそろいます。色はスタイルにもなり、あとから足す図形にも付きます。

## diagrams-slides--write-a-talk

発表の全体を文章で書けます。--- で区切ったところが 1 枚ずつスライドになります。はじめから入っている下書きは、みんなで決めごとをするための流れです。

## diagrams-reading--finding-comments

コメントは、言葉や書いた人から探せます。書いた人は文を直せ、印はドラッグした場所に移ります。

## diagrams-reading--pointing-for-an-ai

Ctrl+Shift+C で、選んだ所をファイルの id と一緒にコピーし、AI のチャットに貼れます。「コメント」からは、未解決のものをまとめてコピーできます。

## diagrams-reading--link-actions

リンクで、タグの付いたものを出したり隠したりできます。`readOnly` では見ている人の画面だけが変わり、図はそのままです。

## diagrams-reading--finding-actions

Ctrl+K で、ボタンやメニューの項目を名前の一部から探せます。Enter を押すと、その操作をします。

## diagrams-reading--link-steps

リンク 1 つで、いくつもの動作を順に起こせます。この図では、注文の流れを順に目立たせます。動作は書式のパネルで足したり直したりできます。

## diagrams-diagrameditor--large-as-text

Ctrl+Shift+Y か右クリックのメニューで、図形を中の文字に合わせた大きさにします。

## diagrams-diagrameditor--texts-on-lines

1 本の線に、文字をいくつも付けられます。線の名前のほかに、両端や途中にも書けます。

## diagrams-files--picture-with-settings

「ファイル」メニューの「書き出す（PNG、SVG、HTML など）…」では、大きさ、余白、背景を選び、できあがりを見てからダウンロードできます。

## diagrams-files--svg-for-every-screen

SVG を、見る人の画面に合わせて明るくも暗くもなる形で書き出せます。窓には両方のできあがりが並び、コードをコピーすることもできます。あまり使わない設定は、たたんであります。

## diagrams-files--screens-as-code

画面は「HTML/CSS/JS」で書き出せます。押すと次の画面へ進む Web ページになり、開発者がそのまま続きを書けます。書き出す前に、窓の中で動きを試せます。

## diagrams-files--as-xml

「ファイル」メニューの「XML で編集…」では、すべてのページを `.drawio` ファイルと同じ形で見て、書き換えられます。変更は 1 回の操作として反映されます。

## diagrams-diagrameditor--tags

タグは、いくつかのものに共通で付ける名前です。書式パネルから、同じタグの付いたものをまとめて選んだり、隠したり、また出したりできます。

## diagrams-diagrameditor--containers

コンテナーには図形を入れられます。図形をドラッグして出し入れでき、コンテナーを動かすと中の図形も一緒に動きます。見出しにある印を押すと折りたためます。

## diagrams-diagrameditor--own-shapes

「マイ図形」にはよく使うものを登録できます。ページで選んでプラスのボタンを押すと登録でき、どのページにも置けます。

## diagrams-diagrameditor--sequence-diagram

「図形を探す」では、すべての種類の図形から名前で探せます。ライフラインにつないだ線の端は、離した高さに固定されます。

## diagrams-diagrameditor--around-shapes

新しく引く線は、間にある図形をよけて通ります。図形を線の上に動かすと、線は別の道を通ります。

## diagrams-diagrameditor--from-text

Mermaid や SQL のテキストを、編集できる図形と線にします。「ファイル」メニューの「テキストから図を作る」で貼り付けます。

## diagrams-diagrameditor--right-click

右クリック、長押し、メニューキーで、そこにあるものにできることが出ます。見た目だけをコピーして、ほかの図形に貼り付けることもできます。

## diagrams-diagrameditor--change-of-shape

右クリックのメニューか書式パネルの「形を変える」で、図形を別の形にできます。場所、文字、つながった線、色はそのまま残ります。

## diagrams-diagrameditor--letters-of-text

文字の入力中に横に出るボタンで、選んだ文字だけを太字にしたり、大きくしたり、赤くしたりできます。ほかの文字は変わりません。

## diagrams-diagrameditor--crossings

線が交差するところで、片方の線がもう片方を飛び越えます。書式パネルの「線の交差」で、弧、すき間、山形などから選べます。

## diagrams-diagrameditor--edited-by-text

テキストから作った図は、あとからテキストで直せます。書式パネルの「テキストを編集」を押すと、図の横にテキストが出ます。

## diagrams-diagrameditor--tables

1回押すと表を選び、もう1回押すとセルを選びます。Tab で次のセルに続けて書け、最後のセルでは行が増えます。

## diagrams-diagrameditor--templates

「ファイル」メニューの「ひな形から作る」に、描き始めるための図が並びます。

## diagrams-diagrameditor--links-and-data

図形の文字の中の名前に、データが入ります。`readOnly` を付けた図では、図形をクリックするとリンクが開きます。

## diagrams-diagrameditor--formulas

文字の中の数式を MathJax で描きます。MathJax は、数式のあるページを最初に開いたときに読み込みます。書き方は draw.io と同じです。

## diagrams-diagrameditor--style-rules

ページのルールで、データに合わせて図形と線の色を変えます。この例では、止まっているサービスを赤くし、ほかのサービスを負荷に合わせた色にしています。

## diagrams-diagrameditor--office-network

オフィスの機器と、機器をつなぐケーブルです。ほかの機器は、図形の一覧の「ネットワーク」にあります。

## diagrams-diagrameditor--bpmn-process

BPMN で描いた業務の流れです。右のパネルで、選んだイベント・タスク・ゲートウェイの記号を変えられます。

## diagrams-diagrameditor--auto-layout

自動レイアウトのフレームは、中身に合わせて大きさが変わります。ボタンの文字を長くすると、周りも一緒に場所を空けます。

## diagrams-diagrameditor--wrapping

入りきらないカードは次の行に折り返します。どの行も端まで埋まり、カードは決めた幅より狭くなりません。

## diagrams-diagrameditor--held-to-sides

画面の大きさを変えると、ボタンは下に付いたまま、入力欄は伸び、「Close」は右に付いたままになります。

## diagrams-diagrameditor--components

部品を直すと、そのコピーも一緒に変わります。ここでの商品名のように、コピーごとに変えた所はそのまま残ります。売り切れのボタンのように、コピーを別の種類に切り替えることもできます。

## diagrams-diagrameditor--contents

ページの中身の一覧です。ここから選ぶ、隠す、ロックすることができ、行をドラッグすると順番が変わります。

## diagrams-reading--finding-in-contents

図形が多いページの一覧を、名前で絞り込みます。見つかったものの入れ物は残ります。

## diagrams-diagrameditor--variant-properties

部品の種類は、いくつかの項目で分けられます。ここではボタンの「状態」と「大きさ」です。コピーを選ぶと、項目ごとに選べます。

## diagrams-diagrameditor--reactions

「画面を試す」では、部品が動きます。スイッチは押すと切り替わり、ボタンはマウスを乗せると色が濃くなります。

## diagrams-diagrameditor--kits

`kits` を渡すと、ほかの図の部品とスタイルを使えます。新しい版があるときに「更新」を押すと、すべてのコピーが新しくなります。

## diagrams-design--catalog-components

`catalogs` を渡すと、デザインシステムの本物のコンポーネントが図形と一緒に並びます。図の中でもアプリと同じものが表示され、パネルで props を変えたり、コードをコピーしたりできます。

## diagrams-design--assets

「アセット」では、Soroe や Storybook で作ったほかのカタログを開けます。Web の URL からでも、パソコンにあるフォルダーや ZIP からでもかまいません。`onCatalogFiles` を渡すと、アプリがそのファイルを受け取って保存します。この見本では、何を選んでもカタログは見つかりません。

## diagrams-diagrameditor--drawn-with-the-pen

ツールバーの「ペン」で描いた形です。形をダブルクリックすると点が出て、動かしたり、足したり、なめらかにしたりできます。

## diagrams-diagrameditor--one-shape-of-several

選んだ図形から 1 つの図形を作ります。くっつける、切り抜く、重なりだけ残す、重なりを切り抜く、の 4 つがあります。元になった図形は、あとからでも動かせます。

## diagrams-diagrameditor--styles

名前の付いた色と文字です。何も選んでいないときにパネルで直すと、使っている図形がすべて変わります。

## diagrams-diagrameditor--pictures-in-frames

同じ画像の 4 通りの見せ方です。全体を入れる、枠いっぱいに広げる、一部を切り抜く、丸くする。画像をダブルクリックすると、ハンドルで切り抜けます。パネルの「明るさと色」では、写真の色を変えられます。

## diagrams-shapes--picture-of-html

HTML の見た目を、画像にして図に入れます。元の HTML も控えてあるので、あとから直して描き直せます。

## diagrams-diagrameditor--line-and-letter-spacing

行の間を広げた文章と、文字の間を広げたり詰めたりした見出しです。書式のパネルの「行間」と「字間」で変えられます。

## diagrams-diagrameditor--corners-and-shadows

角の丸みをピクセルで決めた図形と、色・位置・ぼかしを決めた影です。丸みは、図形の大きさを変えても同じです。

## diagrams-diagrameditor--hand-drawn-and-flow

手で描いたような図形と、破線・点・輪が動いて流れの向きを示す線です。動きはボタンで止められます。

## diagrams-reading--back-to-the-drawing

図がすべて画面の外に出ているあいだは、図のある所へ戻るボタンが出ます。

## diagrams-reading--one-scenario

`scenario` を渡すと、画面をたどる 1 つの道筋が目立ちます。その道筋が通らない所は薄く描かれます。

## diagrams-diagrameditor--screen-flow

`*.flow.json` のファイルです。`screens` を渡すと図形の中にアプリの本物の画面が出ます。`screenList` を渡すと、どの画面を出すかをパネルで選べます。「画面を試す」を押すと、線の順に画面を進めます。

## diagrams-diagrameditor--comments

`author` に名前を渡すと、図の気になる場所にコメントを付けたり、返信したり、解決にしたりできます。コメントは図のファイルに保存されます。

## diagrams-diagrameditor--dark-paper

ダークテーマでは紙も暗くなり、どの色も白い紙の上とほぼ同じくらい見分けられる色に変わります。`paper="white"` を渡すと、白い紙のままになります。

## diagrams-reading--measures-and-css

読むための図です。選んだものの大きさと CSS がパネルに出ます。Alt を押しながらほかの図形を指すと、間の長さが出ます。

## diagrams-reading--since-an-earlier-state

`earlier` に前の状態を渡すと、そのあとに追加、削除、変更したものがパネルに並び、図の上でも囲まれます。

## diagrams-reading--changed-tables

AI がデータベースのどこを変えたかを確かめます。テーブルごとに 1 件にまとまり、追加した列、削除した列、変えた列の前と今が並びます。

## diagrams-reading--putting-one-change-back

変更ごとに「戻す」ボタンがあります。押したものだけが戻り、ほかの変更はそのまま残ります。

## diagrams-reading--changed-text

AI が Markdown のファイルで変えた所が、文章の中のその場所に、前の文と今の文で並びます。1 つずつ元に戻せます。

## diagrams-reading--notes-to-build

作る人のための図です。角の印は、その画面を作ってよいことを表します。注記と、図形の間の長さが図の上に残ります。

## diagrams-reading--reading-a-note

注記のある図形には角に印が付き、押すと読めます。一覧の「このページの図形」には、もう使っている図形が並びます。

## diagrams-reading--read-only

`readOnly` を付けると、図を動かす、拡大・縮小する、ダウンロードすることはでき、変更はできません。

## diagrams-design

アプリの画面をデザインするときの `DiagramEditor` です。

## diagrams-design--column-guides

12 列のガイドを敷いたフレームです。中の図形を動かしたり、辺を引っ張ったりすると、列にそろいます。画像や印刷には入りません。

## diagrams-seeing

図の見え方を変えたり、直したほうがよい所を見つけたりするときの `DiagramEditor` です。

## diagrams-seeing--nearly-a-style

スタイルとほとんど同じ色が一覧に出ます。押すと、そのスタイルを使うようになります。

## diagrams-seeing--fonts-from-the-web

ほかのサイトのフォントを使った図です。読み込むとそのサイトに接続するので、エディターはサイトの名前を見せて、先に聞きます。

## diagrams-seeing--font-with-some-letters

リンクで届いた図のフォントには、図にあった字だけが入っています。入っていない字は、書式のパネルに出ます。

## diagrams-seeing--another-font

一覧に無いフォントを名前で選びます。この端末のもの、Google Fonts、Web のアドレスにあるものを使えます。

## diagrams-seeing--hard-to-read

読みにくい文字が一覧に出ます。そのうち 1 つの色を、読めるところまで濃くします。

## diagrams-seeing--only-the-drawing

パネルを隠して、図だけを表示します。

## diagrams-seeing--only-outlines

色と効果を外して、図形の輪郭だけを表示します。

## diagrams-seeing--in-pixels

絵に書き出したときの点を、大きくして表示します。

## diagrams-design--rulers-and-guides

2 つの辺のものさしと、そこから引き出すガイド線、行のガイドと升目を敷いたフレームです。動かした図形は、そのどれにもそろいます。

## diagrams-design--several-at-once

選んだカード全部のすき間をそろえ、同じ文字を書き、番号の付いた名前を付けます。

## diagrams-design--scale-with-lines

SVG の画像を図形に変え、線の太さと角の丸みも同じ割合で大きくします。

## diagrams-shapes--repeating

書式のパネルの「くり返し」で、図形をまっすぐ、または輪に並べて何度も描けます。本物は最初の 1 つだけなので、それを直すと全部が変わります。

## diagrams-shapes--drawing-a-screen

フレームの道具です。書式のパネルにスマートフォンなどの大きさが並び、押すと画面が置かれます。画面の中に描いたものは線のない面になり、続けて文字のキーで道具を替えられます。

## diagrams-shapes--painted-connectors

図形をつなぐ線のグラデーションです。矢印にも同じ色がかかります。チョークで描いたような線や、先が細くなる線にもできます。どれも書式のパネルの「線の細かい設定」にあります。

## diagrams-shapes--turned-in-space

書式のパネルの「立体」で、図形を中身ごと奥へ倒したり、横へ向けたり、手前に出したりできます。横に出る小さな玉をドラッグしても回せます。

## diagrams-shapes--line-draws-itself

線は、始まりから終わりへ描かれていくように動かせます。矢印は、伸びていく先に付いて動きます。図形の輪郭も同じように描けます。

## diagrams-shapes--letters-as-shape

書式のパネルの「文字を図形にする」を押すと、文字が図形になり、点を引っ張って形を変えられます。その書体が無い所でも、同じ形に見えます。

## diagrams-shapes--shape-as-pattern

塗りの種類を「ほかの図形」にすると、ページにある別の図形を敷き詰められます。「図の上で選ぶ」を押すと、模様にする図形が押されるのを待ちます。

## diagrams-shapes--words-along-a-line

図形の文字は、その輪郭に沿って並べられます。輪郭のどちら側にも置けます。図形をつなぐ線の文字も、その線に沿わせられます。

## diagrams-design--masks

星の角の数を書式のパネルで増やしてから、画像のマスクにします。画像は星の形の中だけに見えます。

## diagrams-design--grid-of-cards

カードを同じ幅の列に並べ、最初のカードは 2 列にまたがらせます。「New」の印はフレームの中にありますが、並び順からは外れています。値段と後ろの文字は、大きさが違っても同じ線の上に並びます。

## diagrams-design--asking-copies

コピーで変えられるものを決めた部品です。名前、印、絵（これも部品です）を変えられます。コピーを選ぶと、それぞれの欄がパネルに出ます。

## diagrams-design--modes

昼のカードと夜のカードです。色、文章、印はスタイルに従い、2 枚目のカードに付けたモードでは、それぞれ別の値になります。

## diagrams-design--sections

関係のある画面を、セクションで囲んでいます。中の画面はセクションと一緒に動きます。セクションへ引いた線は、タブのように、その中で最後に見た画面へ進みます。

## diagrams-design--prototype

何もないページには、ひな形への入り口が出ます。「アプリの試作」は小さなお店のアプリで、すぐに画面を試せます。自分で作った画面は、ボタンを選び、「押すと進む画面」で行き先を選ぶとつながります。

## diagrams-screens

アプリの画面のつながりを描くときの `DiagramEditor` です。

## diagrams-screens--screens-by-name

画面遷移図は、画面の名前から描き始められます。図形の一覧の「画面」を押して名前を打ち、Tab を押すと、次の画面が線でつながって出ます。線には、することと、かっこの中にどんなときかを書きます。同じ図をそのまま試せます。

## diagrams-design--frame-sizes

1 ページに、大きさの違うフレームを並べています。書式のパネルの「フレームの大きさ」で、A4 や B4、スマホの画面、SNS の画像などを名前で選べます。下のボタンで、縦と横を入れ替えられます。

## diagrams-design--videos

画面の中の動画です。編集中は印の付いた画像で、「画面を試す」では再生されます。動画の手前に置いた図形は、再生中も手前に見えます。

## diagrams-design--timeline

順番に現れる図形です。図の下のタイムラインで、いつ何が変わるかを直せます。「画面を試す」では画面が出たときに動き始め、GIF でも動きます。

## diagrams-design--speed-of-motion

動きの速さの変わり方です。用意されたものから選ぶか、曲線やばねを自分で決めます。

## diagrams-design--worked-out

押したときに変わる値を式で決めます。そのための条件も、式でまとめて書けます。

## diagrams-design--screen-motion

「画面を試す」で、できあがったアプリと同じように画面が動きます。次の画面をふわっと出すか、前の画面を押し出すか、ダイアログのように前の画面に重ねるかを、線ごとに決められます。

## diagrams-design--lines-as-shapes

書式のパネルで、描いた線から図形を作れます。線は、端の形と破線の 1 本ずつを残したまま、塗りつぶした図形になります。葉は、全部の辺を広げても、少ない点のままです。

## diagrams-design--moving-along

両方の画面にある同じ名前の図形が、次の場所まで動きます。小さいカードが広がって、詳しい画面になります。「画面を試す」では、どちらの画面からも始められ、スマートフォンの枠に入れて見られます。

## diagrams-design--triggers

押すほかにも、動きのきっかけを選べます。ポインターをのせるとメニューが出て、押し続けている間だけ値段が見え、ボタンを引っ張ると注文になります。お礼の画面は、少したつとひとりでに閉じます。

## diagrams-design--remembering

画面を試す間、スタイルの値が変わり、覚えておかれます。押すと数が増え、リボンの文字が出ます。同じボタンでも、カートが空の間は別の画面に進みます。

## diagrams-design--cut-off

画面にするフレームは、端からはみ出した部分を隠せます。続きのあるカードの列や、半分だけ見える丸い形を、できあがった画面と同じ見え方で描けます。

## diagrams-design--scrolling

スクロールするフレームです。「画面を試す」で、ページは縦に、その中のカードの列は横に動きます。フレームの外にある見出しと、中にある丸いボタンは動きません。

## diagrams-design--colors-for-each-theme

ダークテーマ用の色を持つ、色のスタイルです。白い紙では緑、暗い紙では琥珀色になります。カタログのテーマを切り替えると見られます。

## diagrams-design--named-lengths

名前の付いた長さです。カードの間隔と余白、角の丸さが、2 つの長さで決まっています。スタイルの一覧で 1 つ変えると、すべてのカードが変わります。

## diagrams-design--exports

人に渡す画像の設定です。大きさの違う PNG や SVG など、何の画像で書き出すかを図形ごとに決められます。「ファイル」メニューから、すべてを 1 つの ZIP にまとめてダウンロードできます。

## diagrams-design--colors-of-the-selection

図形をいくつか選ぶと、使われている色が書式のパネルに並びます。1 つ変えると、使っている場所がすべて変わります。

## diagrams-design--first-button

はじめてのボタンを作るまでの流れです。一覧の図形を押して続けて文字を打ち、色のコードを打ち込み、その色に名前を付けて、右クリックのメニューで部品にします。

## diagrams-design--first-screens

アプリの画面を描き始めるところです。図形の一覧に、スマホ、タブレット、パソコンの大きさのフレームがあります。複製は横に並び、一覧で押した図形は選んでいる画面の中に入ります。

## diagrams-design--first-dialog

画面からダイアログへ線を引くと、「画面を試す」で、ダイアログが画面に重なって出ます。

## diagrams-reading

`readOnly` を付けた `DiagramEditor` です。図を動かす、拡大する、探す、ダウンロードすることができ、リンクも使えます。

## diagrams-files

`DiagramEditor` の図を、画像、紙、ファイルの文字として扱います。

## diagrams-files--on-paper

「印刷・PDF で保存…」では用紙を選び、図が紙にどう載るかを見られます。1 枚に収めることも、何枚かに分けて貼り合わせることもできます。

## diagrams-files--sheets-and-background

A4 の用紙に区切ったページです。後ろに別のページを敷いています。どちらも、何も選んでいないときの書式のパネルの「用紙と背景」で決めます。印刷すると、この区切りのとおりの紙になります。

## diagrams-files--opening-slowly

何も選んでいないときの書式のパネルにある「ページを開いたときの動き」です。発表でこのページが出ると、並べた動作が順番に進みます。

## diagrams-files--page-groups

図の下のページを、まとまりに分けた例です。ページのメニューから入れられます。名前を押すと、まとまりがたたまれます。

## diagrams-files--from-gliffy

Gliffy のファイルを、図形、色、文字、線ごと開いた図です。開いたあとは、ほかの図と同じように直せます。

## diagrams-files--text-beside

Mermaid のフローチャートを、図とテキストの両方から直せます。テキストを直すと図が変わり、図を直すとテキストも変わります。コメントと順番は元のままです。

## diagrams-files--look-as-text

図形のメニューの「見た目を文字で編集…」では、`.drawio` ファイルに入る形のまま見た目を書き換えます。パネルに欄がない設定も変えられます。

## diagrams-files--components-of-soroe

Soroe の見本のカタログ（公開中のもの）を、URL で開いています。コンポーネントは「アセット」に並び、押すと本物が図に置かれ、パネルで props を変えられます。ネットワークが要るので、試験では使いません。

## diagrams-files--from-drawio

`.drawio` ファイルは、パネルに欄がない見た目も描いたとおりに表示します。クラス図の区切り線、太い矢印、二重線、文字の横の小さな絵などです。

## diagrams-files--from-plant-uml

PlantUML の `.puml` ファイルを開くか、テキストをページに貼り付けると、図形と線になります。アクティビティ図のスイムレーンは横に並びます。

## diagrams-files--from-gantt

Mermaid のガントチャートです。棒を別の日にドラッグすると、その作業を待つ作業も一緒に動き、テキストの日付も変わります。灰色は休みの日です。

## diagrams-files--from-c-4

Mermaid の C4 図です。箱の文字を直したり、箱をほかの境界へドラッグしたりすると、テキストも変わります。箱の 2 行目は、種類と使っている技術です。

## diagrams-files--from-charts-and-boards

Mermaid のグラフとボードです。円グラフ、XY チャート、四象限チャート、タイムライン、ユーザージャーニー、カンバンがあります。テキストを直すと図が変わり、図を直すとテキストも変わります。点をドラッグすると数値が変わり、カードをほかの列に動かすとその列のものになります。

## diagrams-files--from-graphs

テキストが置き場所を決める Mermaid の図です。Git グラフ、アーキテクチャ図、ブロック図、要求図、サンキー図があります。文字を直したり、線を引いたり、ブロックをドラッグしたりすると、テキストも変わります。流れの太さは、書いてある数値で決まります。

## diagrams-files--from-parts

何からできているかを見せる Mermaid の図です。パケット、レーダー、ツリーマップ、ファイルのツリー、ベン図、特性要因図、クネビン、ウォードリーマップがあります。レーダーの点やウォードリーマップの部品をドラッグすると、数値が変わります。ツリーマップの大きさは、書いてある数値で決まります。

## diagrams-files--from-systems

だれが何をするかを見せる Mermaid の図です。ユースケース図、スイムレーンの図、エージェントの流れ、C4 の新しい書き方があります。枠から枠へ動かすと、テキストの中でも移ります。

## diagrams-files--from-rules

決まり、できごと、呼び出し、データを見せる Mermaid の図です。イベントモデリング、文法の構文図、ZenUML、YAML があります。できごとの名前と文法の言葉は図の上でも直せます。それ以外はテキストで直します。ZenUML、JSON、YAML は表示だけです。

## diagrams-files--from-markdown

Markdown のファイルは、読む形で表示されます。段落を押すと、その場で書けます。触っていない所は、ファイルの中で 1 文字も変わりません。

## diagrams-files--diagram-in-markdown

Markdown のファイルの中の Mermaid の図は、1 つずつページになります。ページの名前は、すぐ上の見出しです。図を直すと、図のテキストが変わります。

## diagrams-files--unread-in-markdown

読み取れない行がある Mermaid の図は、ファイルに元のまま残ります。どの行を読み取れないかが、図の下に表示されます。テキストを押して直すと、図になります。

## diagrams-files--from-mdx

MDX のファイルも、Markdown と同じように書けます。部品のタグなどのコードは書いた文字のまま表示し、実行しません。

## diagrams-files--from-csv

CSV のファイルは、表計算ソフトと同じキーで直せる表になります。計算、並べ替え、絞り込みもできます。触っていない行は、ファイルの中で 1 文字も変わりません。

## diagrams-files--looks-of-cells

数字を金額やパーセントで表示し、セルに色と罫線を付けられます。選んだ所の角を引くと、続きが入ります。

## diagrams-files--chart-of-table

表の上の「グラフにする」で、隣のページにグラフができます。グラフは表の数字に合わせて変わり、元の表にも戻れます。

## diagrams-files--whole-document

「ファイル」メニューの「文章全体を直す」では、Markdown のファイルの文章を、書いた形と読む形を並べて直せます。`mermaid` のコードブロックを書き足すと、新しいページになります。

## diagrams-lines

`DiagramEditor` の線です。図形とつながる場所と、手で描いた線があります。

## diagrams-lines--connection-points

図形には、線をつなぐ点を自分で決められます。点は図形を選んでいる間に見え、右クリックのメニューで押した場所に足せます。

## diagrams-lines--between-two

一覧の図形を線の上までドラッグすると、線でつながった 2 つの間に入ります。Alt を押しながら一覧の図形を押すと、選んでいる図形とつないで足せます。

## diagrams-lines--by-finger

スマホやタブレットでは、一覧の図形を少し長く押すと持ち上がり、そのまま置きたい所までドラッグできます。一覧が図に重なっているときは、ドラッグのあいだ見えなくなります。

## diagrams-lines--drawn-by-hand

長方形、楕円、テキストの道具は、角から角へドラッグした大きさで描きます。何も選んでいないときは、R、O、T のキーでも道具を選べます。Shift を押すと縦横が同じ長さになり、1 回押すだけなら、いつもの大きさで置きます。

## diagrams-lines--freehand

ツールバーの「フリーハンド」は、ポインターの動いたとおりに描きます。ここでは図形を囲んでいて、囲んだ図形は隠れません。

## diagrams-lines--painting

「フリーハンド」を選んでいる間、書式のパネルで筆に替えられます。ペンを強く押すと太くなります。ペンだけで描き、指では図を動かす設定もあります。

## diagrams-lines--rubbing-out

消しゴムは、通った所を消します。線にはすき間ができ、選んでいる図形は通った所だけ欠けます。太さは書式のパネルで変えられます。

## diagrams-lines--branches

形の点が出ている間は、ペンで描いた線がその形に加わります。線が出会う所の点は、一緒に動きます。

## diagrams-lines--filling-between

「面を塗る」は、線で囲まれた所を塗ります。ここでは円が重なった所を塗っています。色は書式のパネルで選べます。

## diagrams-lines--building-shapes

図形が重なってできる部分をなぞると、1 つの形になります。Alt を押しながらなぞると消えます。

## diagrams-lines--first-flow

何もない図から流れ図を描きます。問いのひし形は文字に合わせて広がり、横に出る矢印を押すと次の手順が足されます。線をダブルクリックすると、そこに答えを書けます。

## diagrams-lines--kinds-of-lines

線の種類です。二重線、太い矢印、パイプ、縞模様があります。表の間の線のように横へ出てから曲がる線、等角の図に合う傾きの線、図形とすき間を空ける線にもできます。

## diagrams-lines--bundled-lines

「線を束ねる」で、線が 1 本の留め具を並んで通ります。留め具を動かすと、線も付いてきます。先細りの矢印は、始まりが太く、終わりが細くなります。

## diagrams-lines--organization-chart

「線のつながりで並べる」のボタンは、すべての図形をまとめて並べ直します。流れ、木の形、組織図、マインドマップ、輪から選べます。組織図では、いちばん先の人が縦に並びます。

## diagrams-lines--tree-by-keyboard

マウスを使わずに木を伸ばせます。Alt+Enter で選んだ図形の下に、Alt+Shift+Enter で横に、同じ見た目の線でつながった図形を足します。Alt+矢印キーでは、近くの図形へ移れます。

## diagrams-lines--mind-map

何もないページからマインドマップを作ります。Tab で選んだ図形から枝を、Enter で並びの枝を追加します。場所と色は自動で決まり、Ctrl+. で枝をたためます。

## diagrams-shapes

`DiagramEditor` の図形の一覧にある図形です。

## diagrams-shapes--entities-and-signs

実体と属性、関連をつないだ ER 図と、いくつかの記号です。「図形を探す」で、描きたい図に使う図形だけを出せます。

## diagrams-shapes--database-tables

データベースのテーブルです。選ぶと、書式パネルに列の型とキー、参照先が出ます。「ファイル」メニューの「テーブルを書き出す（SQL、Drizzle）…」で、PostgreSQL、MySQL、SQLite 向けに書き出せます。

## diagrams-shapes--tables-as-drizzle

同じテーブルを、Drizzle のスキーマ（TypeScript）にしたものです。「ファイル」メニューの「テーブルを書き出す（SQL、Drizzle）…」で、PostgreSQL、MySQL、SQLite 向けに書き出せます。スキーマをページに貼り付けると、テーブルになります。

## diagrams-shapes--relation-of-tables

テーブルの間の線では、見た目ではなく意味を決めます。どの列がどのテーブルを参照するか、1 件に何件までつながるか、参照先を消したときにどうするかを選べます。線の両端の印は、それに合わせて変わります。

## diagrams-shapes--design-for-dynamo-db

DynamoDB の設計です。「何を読みたいか」（アクセスパターン）から始めます。それぞれのアクセスパターンから、答えられるキーか索引へ線が出ます。テーブル全体を読むしかないもの（Scan）は赤い線です。ここでは索引を足すと、線がつなぎ直されます。「ファイル」メニューの「DynamoDB の設計を書き出す…」で、CloudFormation にできます。

## diagrams-shapes--design-for-mongo-db

MongoDB の設計です。それぞれのアクセスパターンから、答えられる索引へ線が出ます。コレクション全体を読むしかないとき（`COLLSCAN`）は、線が赤くなります。灰色の線は、項目がどのコレクションを参照しているかを表します。ここで索引を 1 つ足すと、線が変わります。

## diagrams-shapes--begin-with-a-text

何も無いページで「ファイル」メニューの「テキストで編集」を選ぶと、テキストを入れて始めるボタンが出ます。入れたテキストは、そのまま図の横に並びます。書きかけの SQL は間違いとして扱いません。どの行で途切れているかを表示し、書き終わるまで図を変えません。

## diagrams-shapes--meaning-of-a-drawing

自由に描いた四角と線を、テーブルとリレーションにします。書式パネルの「テーブルにする」を押すと、四角の 1 行目が名前、2 行目からが列になります。そのあとも自由に動かせます。「自由な図形に戻す」で、元の図形に戻ります。

## diagrams-shapes--er-diagram-of-a-sketch

落書きから作ったテーブルの ER 図を、Mermaid のテキストで横に並べます。「ファイル」メニューの「テキストで編集」にあるボタンで作れます。メモは ER 図に入りません。テキストを直すと図が、図を直すとテキストが変わります。

## diagrams-shapes--sql-of-drawn-tables

手で描いたテーブルにも、SQL を付けられます。「ファイル」メニューの「テキストで編集」を開き、「テーブルを SQL にする」を選びます。あとから足したテーブルも、どこにあっても SQL に入ります。

## diagrams-shapes--tables-and-sql

テーブルの元になった SQL は、図で変えたことに合わせて変わります。書式パネルの「テキストを編集」で、図の横に SQL が出ます。SQL を直すとテーブルも変わり、テーブルの場所はそのまま残ります。

## diagrams-shapes--details-of-the-form

寸法を持つ図形です。1 つ選ぶと小さなひし形が出て、引っぱると形が変わります。書式のパネルの「形の調整」では、同じ寸法を数字で決められます。

## diagrams-shapes--lines-of-cells

下だけに線がある表です。「表」の欄のボタンで、選んだセルの線を引いたり消したりできます。表全体を選んでいるときは、すべてのセルに効きます。

## diagrams-shapes--cloud-services

クラウドとクラスターで動くものを、どの会社のものでもない絵で描いた図です。一覧では、サービスの名前でも見つかります。

## diagrams-shapes--logos-of-aws

AWS の公式のロゴと囲みで描いた構成図です。一覧の「AWS」から置くか、サービスの名前で探します。読み込むのは、初めて開いたときです。

## diagrams-shapes--aws-in-files

draw.io で描いた AWS の構成図です。AWS のアイコンは公式のロゴで出ます。赤にした Lambda と、合うロゴが無い QuickSight は meguri の絵のままです。

## diagrams-shapes--ways-to-write

縦書きの文字です。漢字やかなは立ち、英字とかっこは横に倒れます。行は右から始めるのがふつうで、左からにもできます。アラビア語などは右から左へ書けます。

## diagrams-shapes--arranging-container

線のつながりを見て、中の図形の場所を自分で決めるコンテナーです。大きさも中身に合います。

## diagrams-shapes--numbers-on-shapes

図形と線に、順番を数える番号の札を付けられます。説明の文から「2 の手順」のように指せます。2 つ選んだ図形は、ボタンで場所を入れ替えられます。

## diagrams-shapes--all-forms

図形が取れるすべての形と、BPMN の印です。形を変えると、ここの見た目が変わります。

## diagrams-design--lists

行の前に点や番号を付けられ、点の下にもう一段下げた行も入ります。書式のパネルの「文字」のボタンは、すべての行を箇条書きにします。

## diagrams-design--room-for-text

カードに入りきらない文字です。小さくするか、何行かで切ります。下は、両端をそろえた文字、単語の頭を大文字で見せて波線を引いた文字です。

## diagrams-design--pulled-gradient

グラデーションのハンドルを、図の上に出しています。中心、広がり、色ごとの位置を、引っぱって変えられます。

## diagrams-design--gradients-and-patterns

色の数も角度も自由なグラデーションと、模様です。いくつも重ねられます。最後の図形には、書式のパネルで塗りを足します。

## diagrams-design--pictures-as-paints

図形に重ねた画像です。枠いっぱい、全体、引き伸ばし、横向き、並べたもの、グラデーションの下に敷いたものがあります。

## diagrams-design--seen-through

後ろにあるものをぼかすカード、だんだん強くぼかすカード、ガラスのレンズ、ざらついた縁、3 色の粒です。最後のカードをガラスにします。

## diagrams-design--finer-letters

行の長さをそろえた細い文字、段落の字下げ、太さと色を変えた下線、幅をそろえた数字です。最後のカードを、小さい大文字にします。

## diagrams-design--fonts-of-the-drawing

カードのフォントを替えます。一覧の横のボタンからフォントのファイルを図に入れると、だれが開いても同じ文字になります。

## diagrams-design--painted-lines

線の色に、グラデーションや模様を重ねています。破線、縁の内側と外側の線、辺ごとに太さの違う線にも使えます。

## diagrams-design--lines-by-hand

線を、インク、鉛筆、かすれた筆、チョーク、スプレー、玉で描いたように見せます。場所ごとに太さを変えたり、線をゆらしたりもできます。

## diagrams-design--lines-and-corners

縁の内側や外側に引いた線、1 辺だけの線、丸い点の破線、角ごとに半径を変えた図形です。最後のカードは、書式のパネルで変えます。

## diagrams-design--effects

2 色の影、内側の影、ぼかし、粒、重なると色が混ざる光です。最後のカードは、書式のパネルで変えます。

## diagrams-workflow

`workflow` を付けた `DiagramEditor` です。承認の流れのような、アプリが動かすワークフローを描いてもらうときに使います。

## diagrams-workflow--approval

一覧にはアプリが決めた手順だけが並び、パネルには、選んだ手順についてアプリが知りたいことの欄が出ます。

## diagrams-workflow--mistakes

線でつなげる手順と、まだ直すところを、アプリが決めます。直すところは図の上に印が付き、一覧にも並びます。一覧の行を押すと、その場所へ移ります。

## diagrams-workflow--progress

`DiagramView` は、申請がどこまで進んだかを、エディターなしで見せます。色を見分けにくい人にも分かるよう、状態は手順の中に文字でも書きます。

## diagrams-workflow--pressing

`onPress` を渡すと、手順の 1 つずつがボタンになり、押された手順がアプリに届きます。この例では、その名前を下に書きます。

## diagrams-workflow--form-building

`DiagramCanvas` は、ツールバーもパネルもない、図だけの部品です。この例では、ボタンと右の欄をアプリが用意し、入力欄もアプリの部品で描いています。ボタンは押すか、フォームの中へドラッグします。

## diagrams-workflow--filling-in

`FormFields` は、組み立てた入力欄を、入力する画面に並べます。幅が狭いと、列の数が減ります。

## diagrams-reading--document-of-a-drawing

図の中身から、設計書、決めたことの記録、画面の一覧を Markdown で作れます。図を直してからもう一度作っても、書き足した文章は残ります。

## diagrams-reading--document-in-a-folder

`documentFolder` を渡すと、文書はアプリのフォルダーに保存されます。次に窓を開くとその文書が自動で見つかり、人が書いた文章を残したまま新しくできます。

## diagrams-shapes--soft-colors

新しい図の図形と線に、役割に合わせた薄い色を付けます。何も選んでいないときの書式から、白黒に戻せます。自分で選んだ色は変わりません。
