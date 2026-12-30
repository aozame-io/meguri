/** The descriptions of the props of the editor, in Japanese and Chinese. The key is the English one in the source, on one line. */
type Words = Readonly<Record<string, string>>;

export const PROPS_JA: Words = {
  'What the drawing is, in a few words: the name of the editor for screen readers.':
    '何の図かを短く書きます。スクリーンリーダーが読むエディターの名前になります。',
  'The drawing, as `readDiagram` or `newDiagram` gives it. Another one than the editor passed to `onChange` last is opened anew, without a way back to the one before.':
    '`readDiagram` か `newDiagram` で作った図。エディターが最後に `onChange` へ渡したものと違う図を渡すと、新しく開きます。前の図には元に戻せません。',
  'The `diagram` of now is the one before, changed by somebody else, such as an AI that wrote the file. The page, the zoom and what is chosen stay, and undo takes the change back.':
    'いま渡した `diagram` が、前の図をほかの誰かが変えたものであることを伝えます。AI がファイルを書き換えたときなどに使います。ページ、拡大率、選択はそのままで、変更は元に戻せます。',
  'The row that is chosen first where the page is a table, such as one that was looked for: from 0, the names of the columns count too.':
    'ページが表のときに、最初に選ぶ行。探した行を開くときなどに使います。0 から数え、列の名前の行も 1 行に数えます。',
  'The drawing to begin with, when the editor keeps it itself.':
    '最初の図。図をエディター自身が持つときに使います。',
  'An edit was made: once for each step that can be undone, not while something is dragged.':
    '編集したときに呼ばれます。元に戻せる操作 1 つにつき 1 回で、ドラッグしている途中には呼ばれません。',
  "Ctrl+S or ⌘S on the drawing, and “Save” in the menu. Left out, there is no such item, and the key is the browser's.":
    '図の上での Ctrl+S か ⌘S と、メニューの「保存」で呼ばれます。省くとメニューに「保存」は出ず、キーはブラウザーの動作のままです。',
  '“Open” in the menu, when the app has a way of its own to choose a file. Left out, a file from the device is opened.':
    'メニューの「開く」で呼ばれます。アプリの方法でファイルを選ぶときに使います。省くと端末のファイルを開きます。',
  "The shapes of the reader's own below the list of shapes, when the app keeps them.":
    '図形の一覧の下に出す、利用者が自分で登録した図形。アプリが保存するときに使います。',
  "The reader's own shapes to begin with, when the editor keeps them itself.":
    '利用者が自分で登録した図形の初期値。エディター自身が持つときに使います。',
  'A shape was kept, or taken out of them.': '図形が登録されたか、削除されたときに呼ばれます。',
  'Kits of the app: drawings whose components and styles can be used in this one. Those that are used are kept in the file; when the app gives another version, the reader is offered an update. Keep the `id` of a kit the same in all versions.':
    'アプリの部品集。部品とスタイルをこの図でも使えるようにする図です。使ったものはファイルに残ります。別の版を渡すと、使う人に更新のボタンが出ます。`id` はどの版でも同じにしてください。',
  'Pictures that somebody else drew, such as the logos of a cloud, with frames that go around them and drawings to begin with. They stand below the shapes, and “Find a shape” finds them. Each set is read when the reader first opens it or looks for something.':
    'ほかの人が描いた絵の集まり。クラウドのロゴと、その囲みと、よくある構成などです。図形の一覧の下に並び、「図形を探す」でも見つかります。使う人が初めて開くか、何かを探したときに読み込みます。',
  'What the app does with the file besides, such as “New” or “Save as”: more items for the File menu, after “Open” and “Save”.':
    '「ファイル」メニューに足すアプリの項目。「新規」や「名前を付けて保存」などで、「開く」と「保存」のあとに並びます。',
  'Parts of the app at the start of the bar, such as the name of the drawing, so that there is only one bar above it. On a phone they have a line of their own.':
    'バーの始めに置くアプリの部品。図の名前などを入れると、図の上のバーが 1 段で済みます。スマホでは別の段になります。',
  'Parts of the app at the end of the bar, such as a button that shares the drawing.':
    'バーの終わりに置くアプリの部品。図を共有するボタンなどに使います。',
  'The kinds that are open in the list of shapes to begin with, as `onOpenShapesChange` told them. `general` when it is left out.':
    '図形の一覧で、はじめに開いておく分類。`onOpenShapesChange` が渡した名前で指定します。省略すると `general` だけが開きます。',
  'A kind was opened or closed in the list of shapes: the names of all that are open now, for an app that keeps them.':
    '図形の一覧で、分類が開いたか閉じたときに呼ばれます。いま開いているすべての名前を渡すので、アプリで保存しておけます。',
  'Whether the shapes and lines of a new drawing begin in soft colors instead of black and white. A drawing that has shapes goes on as it is, and one from a `.drawio` file stays black and white. The panel of the page has a switch for it.':
    '新しい図の図形と線に、白黒ではなく薄い色を付けて始めるかどうか。図形が入っている図は今の色のまま続き、`.drawio` から開いた図は白黒のままです。ページの書式で切り替えられます。',
  'That switch was pressed, for an app that keeps the choice for the next drawing.':
    'その切り替えが押されたときに呼ばれます。次の図のために、アプリで選択を保存しておけます。',
  'Catalogs of components that the app has opened with `openCatalog`, such as the one of its own design system. Their parts are listed with the shapes, are shown in the drawing as they really are, and take other props in the panel.':
    'アプリが `openCatalog` で開いたコンポーネントのカタログ。自分たちのデザインシステムのカタログなどを渡します。コンポーネントが図形と一緒に並び、図の中に本物が表示され、パネルで props を変えられます。',
  'Addresses of more catalogs, which the reader opens and closes, when the app keeps them. With this or `defaultCatalogUrls` there is a field for an address; left out, only the `catalogs` of the app are there. The code of a catalog runs in a closed frame.':
    '利用者が開いたり閉じたりするカタログの URL。アプリが保存するときに使います。これか `defaultCatalogUrls` を渡すと、URL の欄が出ます。どちらも省くと、使えるのはアプリの `catalogs` だけです。カタログのコードは、切り離された枠の中で動きます。',
  'Addresses of the catalogs to begin with, when the editor keeps them itself: `[]` for none yet.':
    '利用者が開くカタログの URL の初期値。エディター自身が持つときに使います。はじめに何も開かないなら `[]` を渡します。',
  'The reader chose a folder or a ZIP archive with a catalog on this computer. The app opens it with `copyOf` and `openCopy`, keeps it, and passes it in `catalogs`. It gives back what went wrong. Left out, there are no buttons for that.':
    '利用者が、パソコンにあるカタログのフォルダーか ZIP を選んだときに呼ばれます。アプリは `copyOf` と `openCopy` で開いて保存し、`catalogs` で渡します。うまくいかなかったときは、その理由を返します。省くと、そのボタンは出ません。',
  'The reader no longer wants a catalog that came from this computer.':
    '利用者が、パソコンから取り込んだカタログを外したときに呼ばれます。',
  'The reader opened a catalog, or closed one.':
    '利用者がカタログを開いたか、閉じたときに呼ばれます。',
  'Workflows of the app, such as an approval: the list has only its steps in place of the shapes, and the panel what the app asks of the chosen one. `workflowOf` reads the drawing as data.':
    'アプリのワークフロー（承認の流れなど）。図形の一覧にはアプリの手順だけが並び、パネルには、選んだ手順についてアプリが知りたいことの欄が出ます。図は `workflowOf` でデータとして読めます。',
  'What draws the formulas in the texts: `mathjax` from `meguri/math`. It is loaded with the first page that has formulas. Left out, they stay as they are written.':
    '文字の中の数式を描くもの。`meguri/math` の `mathjax` を渡します。数式のあるページを最初に開いたときに読み込みます。省くと、数式は書いたままの文字で出ます。',
  'Real screens in the drawing: makes what a shape shows whose data has a `screen`, such as an `<iframe>` of that page. A double click or Enter lets the reader use it, and a press beside it ends that. The name comes from the file: look it up in a list of your own.':
    '図の中に本物の画面を出します。データに `screen` がある図形について、そのページの `<iframe>` など、見せるものを作って返します。ダブルクリックか Enter で画面の中を操作でき、画面の外を押すと終わります。名前はファイルから来るので、アプリが持つ一覧と照らし合わせてください。',
  'The screens to choose from, for a field in the panel: the names that `screens` knows. Left out, the name of a screen is written into the data of the shape.':
    'パネルの「画面」の欄で選べる画面の一覧。`name` は `screens` に渡る名前です。省くと、画面の名前は図形のデータに書きます。',
  'The folder that documents of the drawing are saved in, and renewed in later without choosing them. Left out, they are downloads.':
    '図から作った文書を保存するフォルダー。次からは文書を選び直さずに、そこで新しくできます。省くとダウンロードになります。',
  'The name of the files that are downloaded, without the end such as `.drawio`.':
    'ダウンロードするファイルの名前。`.drawio` のような拡張子は付けません。',
  'What the drawing is on in the dark theme: `theme` for dark paper and colors that suit it, `white` for white paper and the colors of the file.':
    'ダークテーマで図を描く紙。`theme` は暗い紙に合う色で、`white` は白い紙にファイルの色のまま描きます。',
  'To look at: it can be moved, zoomed and downloaded, not changed.':
    '表示だけにします。図を動かす、拡大・縮小する、ダウンロードすることはでき、変更はできません。',
  'The id of one of the `scenarios` of a flow, which stands out: what it does not pass is drawn faintly. The drawing stays as it is. Left out, all look the same.':
    '目立たせるシナリオの ID（画面遷移図の `scenarios` のもの）。そのシナリオが通らない所は薄く描きます。図そのものは変わりません。省くと、すべて同じ濃さです。',
  'An earlier state of the drawing, such as one of a history that the app keeps. What is new, gone or changed since then is listed in the panel, and what is new or changed is marked in the drawing.':
    '図の前の状態。アプリが残している履歴の 1 つなどを渡します。そのあとに追加、削除、変更したものがパネルに並び、追加したものと変更したものは図の上でも囲まれます。',
  'The file that the drawing is in, best with the way to it: `docs/login.megu`. It stands in what “Copy “here” for the AI” copies, so that the AI knows where to look.':
    '図のファイルの場所。`docs/login.megu` のようにフォルダーから書きます。「AI用に「ここ」をコピー」でコピーする文に入り、AI がどのファイルを見ればよいか分かります。',
  'The name of who is here, for the comments that they write. With it, comments can be written, also with `readOnly`; left out, those in the file are only read. They come with the diagram in `onChange`.':
    '使っている人の名前。書いたコメントに付きます。渡すと、`readOnly` のときもコメントを書けます。省くと、ファイルにあるコメントを読むだけです。コメントは `onChange` に渡る図に入ります。',
  'A locale for the words, such as `ja`. Left out, that of `UiProvider`, then of the page.':
    '言葉のロケール（`ja` など）。省くと `UiProvider` のロケール、それも無ければページのロケール。',
  "Words of your own in place of ours: `{ save: 'Publish' }`.":
    "用意された言葉の代わりに使う言葉。`{ save: 'Publish' }` のように書きます。",
  'For its place on the page, such as the height.': '高さなど、ページの中での置き方に使います。',
};

export const PROPS_ZH: Words = {
  'What the drawing is, in a few words: the name of the editor for screen readers.':
    '用几个词说明这是什么图：屏幕阅读器读出的编辑器名称。',
  'The drawing, as `readDiagram` or `newDiagram` gives it. Another one than the editor passed to `onChange` last is opened anew, without a way back to the one before.':
    '由 `readDiagram` 或 `newDiagram` 得到的图。如果传入的不是编辑器最后传给 `onChange` 的那一个，就会重新打开，并且不能撤销回之前的图。',
  'The `diagram` of now is the one before, changed by somebody else, such as an AI that wrote the file. The page, the zoom and what is chosen stay, and undo takes the change back.':
    '表示当前传入的 `diagram` 是前一张图被他人更改后的结果，例如 AI 改写了文件。页面、缩放和选择保持不变，更改可以撤销。',
  'The row that is chosen first where the page is a table, such as one that was looked for: from 0, the names of the columns count too.':
    '页面是表格时最先选中的行，例如要打开查找到的那一行。从 0 开始数，列名所在的行也算一行。',
  'The drawing to begin with, when the editor keeps it itself.':
    '初始的图，用于由编辑器自己保存图的情况。',
  'An edit was made: once for each step that can be undone, not while something is dragged.':
    '编辑后调用：每个可以撤销的步骤调用一次，拖动过程中不调用。',
  "Ctrl+S or ⌘S on the drawing, and “Save” in the menu. Left out, there is no such item, and the key is the browser's.":
    '在图上按 Ctrl+S 或 ⌘S，以及选择菜单中的“保存”时调用。省略时没有这个菜单项，按键保持浏览器的行为。',
  '“Open” in the menu, when the app has a way of its own to choose a file. Left out, a file from the device is opened.':
    '选择菜单中的“打开”时调用，用于应用以自己的方式选择文件的情况。省略时打开设备上的文件。',
  "The shapes of the reader's own below the list of shapes, when the app keeps them.":
    '用户自己的图形，显示在图形列表下方，用于由应用保存的情况。',
  "The reader's own shapes to begin with, when the editor keeps them itself.":
    '用户自己的图形的初始值，用于由编辑器自己保存的情况。',
  'A shape was kept, or taken out of them.': '保存或删除图形时调用。',
  'Kits of the app: drawings whose components and styles can be used in this one. Those that are used are kept in the file; when the app gives another version, the reader is offered an update. Keep the `id` of a kit the same in all versions.':
    '应用的组件集：其组件和样式可在此图中使用的图表。使用过的组件集会保存在文件中；应用提供其他版本时，使用者会看到更新按钮。所有版本请使用相同的 `id`。',
  'Pictures that somebody else drew, such as the logos of a cloud, with frames that go around them and drawings to begin with. They stand below the shapes, and “Find a shape” finds them. Each set is read when the reader first opens it or looks for something.':
    '由他人绘制的图片集，例如云服务的徽标，以及围住它们的分组框和可作为起点的架构。它们列在图形下方，也可以用“查找图形”找到。使用者首次打开或查找时才会读取。',
  'What the app does with the file besides, such as “New” or “Save as”: more items for the File menu, after “Open” and “Save”.':
    '应用加到“文件”菜单中的项目，例如“新建”或“另存为”，排在“打开”和“保存”之后。',
  'Parts of the app at the start of the bar, such as the name of the drawing, so that there is only one bar above it. On a phone they have a line of their own.':
    '放在工具栏开头的应用部件，例如图的名称，这样图的上方只需要一栏。在手机上单独占一行。',
  'Parts of the app at the end of the bar, such as a button that shares the drawing.':
    '放在工具栏末尾的应用部件，例如分享图的按钮。',
  'The kinds that are open in the list of shapes to begin with, as `onOpenShapesChange` told them. `general` when it is left out.':
    '图形列表中一开始展开的分类，使用 `onOpenShapesChange` 给出的名称。省略时只展开 `general`。',
  'A kind was opened or closed in the list of shapes: the names of all that are open now, for an app that keeps them.':
    '图形列表中的分类展开或收起时调用，给出当前展开的所有名称，便于应用保存。',
  'Whether the shapes and lines of a new drawing begin in soft colors instead of black and white. A drawing that has shapes goes on as it is, and one from a `.drawio` file stays black and white. The panel of the page has a switch for it.':
    '新图中的图形和线是否一开始就使用浅色，而不是黑白。已有图形的图保持原样，从 `.drawio` 打开的图保持黑白。可以在页面的格式面板中切换。',
  'That switch was pressed, for an app that keeps the choice for the next drawing.':
    '按下该开关时调用，应用可以保存这个选择，用于下一张图。',
  'Catalogs of components that the app has opened with `openCatalog`, such as the one of its own design system. Their parts are listed with the shapes, are shown in the drawing as they really are, and take other props in the panel.':
    '应用用 `openCatalog` 打开的组件目录，例如自己的设计系统的目录。其中的组件会与图形一起列出，在图表中显示为真实的组件，并可在面板中更改 props。',
  'Addresses of more catalogs, which the reader opens and closes, when the app keeps them. With this or `defaultCatalogUrls` there is a field for an address; left out, only the `catalogs` of the app are there. The code of a catalog runs in a closed frame.':
    '由使用者打开和关闭的目录的网址，由应用保存时使用。传入它或 `defaultCatalogUrls` 后会出现网址输入框；都省略时，只能使用应用的 `catalogs`。目录的代码在隔离的框架中运行。',
  'Addresses of the catalogs to begin with, when the editor keeps them itself: `[]` for none yet.':
    '使用者打开的目录网址的初始值，由编辑器自己保存时使用。一开始不打开任何目录时传入 `[]`。',
  'The reader chose a folder or a ZIP archive with a catalog on this computer. The app opens it with `copyOf` and `openCopy`, keeps it, and passes it in `catalogs`. It gives back what went wrong. Left out, there are no buttons for that.':
    '使用者选择了电脑上含有目录的文件夹或 ZIP 时调用。应用用 `copyOf` 和 `openCopy` 打开并保存它，再通过 `catalogs` 传入，并返回出现的问题。省略时不显示相应的按钮。',
  'The reader no longer wants a catalog that came from this computer.':
    '使用者不再需要从电脑导入的目录时调用。',
  'The reader opened a catalog, or closed one.': '使用者打开或关闭目录时调用。',
  'Workflows of the app, such as an approval: the list has only its steps in place of the shapes, and the panel what the app asks of the chosen one. `workflowOf` reads the drawing as data.':
    '应用自己的工作流，例如审批流程。图形列表中只显示应用的步骤，面板中显示应用需要了解的所选步骤的信息。用 `workflowOf` 可以把图读取为数据。',
  'What draws the formulas in the texts: `mathjax` from `meguri/math`. It is loaded with the first page that has formulas. Left out, they stay as they are written.':
    '绘制文字中公式的函数：传入 `meguri/math` 的 `mathjax`。首次打开含有公式的页面时加载。省略时公式按原文显示。',
  'Real screens in the drawing: makes what a shape shows whose data has a `screen`, such as an `<iframe>` of that page. A double click or Enter lets the reader use it, and a press beside it ends that. The name comes from the file: look it up in a list of your own.':
    '在图中显示真实的界面：为数据中有 `screen` 的图形生成要显示的内容，例如该页面的 `<iframe>`。双击或按 Enter 后可以操作其中的内容，点按界面以外的地方结束操作。名称来自文件，请在应用自己的列表中查找。',
  'The screens to choose from, for a field in the panel: the names that `screens` knows. Left out, the name of a screen is written into the data of the shape.':
    '面板“页面”一栏中可以选择的页面列表，`name` 是传给 `screens` 的名称。省略时，在图形的数据中填写页面名称。',
  'The folder that documents of the drawing are saved in, and renewed in later without choosing them. Left out, they are downloads.':
    '保存由图生成的文档的文件夹。以后无需重新选择文档即可在其中更新。省略时以下载方式提供。',
  'The name of the files that are downloaded, without the end such as `.drawio`.':
    '下载文件的名称，不含 `.drawio` 这样的扩展名。',
  'What the drawing is on in the dark theme: `theme` for dark paper and colors that suit it, `white` for white paper and the colors of the file.':
    '深色主题下的纸张：`theme` 使用深色纸张和与之相配的颜色，`white` 使用白纸和文件中的颜色。',
  'To look at: it can be moved, zoomed and downloaded, not changed.':
    '只供查看：可以移动、缩放和下载，不能修改。',
  'The id of one of the `scenarios` of a flow, which stands out: what it does not pass is drawn faintly. The drawing stays as it is. Left out, all look the same.':
    '要突出显示的场景的 ID（页面流程图的 `scenarios` 之一）。该场景不经过的部分会画得较淡，图本身不变。省略时全部同样显示。',
  'An earlier state of the drawing, such as one of a history that the app keeps. What is new, gone or changed since then is listed in the panel, and what is new or changed is marked in the drawing.':
    '图以前的状态，例如应用保存的历史记录之一。此后新增、删除和更改的内容会列在面板中，新增和更改的内容在图上也会突出显示。',
  'The file that the drawing is in, best with the way to it: `docs/login.megu`. It stands in what “Copy “here” for the AI” copies, so that the AI knows where to look.':
    '图所在的文件，最好带上路径，例如 `docs/login.megu`。它会写进“复制“这里”给 AI”所复制的文字中，让 AI 知道该看哪个文件。',
  'The name of who is here, for the comments that they write. With it, comments can be written, also with `readOnly`; left out, those in the file are only read. They come with the diagram in `onChange`.':
    '使用者的名字，会显示在其评论上。传入后，即使在 `readOnly` 时也可以写评论。省略时只能阅读文件中的评论。评论包含在 `onChange` 收到的图中。',
  'A locale for the words, such as `ja`. Left out, that of `UiProvider`, then of the page.':
    '界面文字的语言区域，例如 `ja`。省略时用 `UiProvider` 的，其次用页面的。',
  "Words of your own in place of ours: `{ save: 'Publish' }`.":
    "用自己的文字替换内置文字：`{ save: 'Publish' }`。",
  'For its place on the page, such as the height.': '用于它在页面中的位置，例如高度。',
};
