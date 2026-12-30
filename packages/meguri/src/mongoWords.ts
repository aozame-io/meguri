/** The words for a design for MongoDB, in each language. */
import type { MongoTrouble } from '@meguri-dev/core/internal';

import type { DesignWords } from './designWords';

export const MONGO_WORDS: Readonly<
  Record<'en' | 'ja' | 'zh', DesignWords<MongoTrouble, 'collection' | 'reads'>>
> = {
  en: {
    title: 'Design for MongoDB',
    reads: 'How each access pattern is read',
    problems: 'Check of the design',
    problem: {
      unread: (row) => `The row “${row}” cannot be read.`,
      badName: (name) =>
        `“${name}” cannot be the name of a collection. It has no “$”, and does not begin with “.” or “system.”.`,
      sameName: (name) => `“${name}” is there more than once.`,
      badType: (field, type) => `“${field}”: MongoDB has no type “${type}”.`,
      noCollection: (name, collection) => `“${name}”: there is no collection “${collection}”.`,
      noField: (name, field) => `“${name}”: the collection has no field “${field}”.`,
      tooMany: (name) => `“${name}” has more than 64 indexes, with the one of the _id.`,
      keyParts: (index) => `The index (${index}) has more than 32 fields.`,
      twoLists: (index) =>
        `The index (${index}) goes over two lists. MongoDB takes one list in an index, and refuses documents with both.`,
      hashed: (index) =>
        `The index (${index}): only one field can be hashed, no list can, and such an index cannot be unique.`,
      expires: (index) =>
        `The index (${index}): documents only go by themselves with an index on one field that is a date, and not the _id.`,
      spare: (index, other) =>
        `The index (${other}) does all that (${index}) does. Without the shorter one, writing is faster.`,
      scan: (read) =>
        `“${read}”: no index finds it. The whole collection would be read (COLLSCAN).`,
      filter: (read, names) =>
        `“${read}”: the index does not lead to ${names}, so more is looked at than is given back.`,
      order: (read, names) =>
        `“${read}”: the index is not in the order of ${names}, so all that is found is sorted in memory. Put the given fields first in the index, then the order, then the ranges.`,
      lookupScan: (read, collection) =>
        `“${read}”: “${collection}” has no index on the field that refers back. All of it would be read to join it.`,
      noReference: (read, collection) =>
        `“${read}”: nothing says which documents of “${collection}” belong to it. Write a reference, such as “customerId: objectId -> customers”.`,
    },
    addRow: { collection: 'Add a row', reads: 'Add an access pattern' },
    newRow: { collection: 'field: string', reads: 'New pattern' },
    rowText: 'Row',
    hint: {
      collection:
        'email: string (required) — a field with its type. lines: object[] — a list, and lines.quantity: int — what lies in it. customerId: objectId -> customers — a reference. index customerId, orderedAt desc — an index; (unique), (sparse), (partial) or (expires 3600) can stand at its end.',
      reads:
        'Name: orders by customerId — what is known. orderedAt.. — from here to there. sorted orderedAt desc — the order. orders + customers — joined with $lookup.',
    },
    addCard: 'Add a collection',
    newCard: 'collection',
    from: 'Read with',
    keys: 'Command',
    exportIt: 'Export the MongoDB design…',
    sheet: 'Design document (Markdown)',
    fileHint:
      'What makes the collections on this page, with the types of their fields and their indexes. meguri does not connect to a database: run it yourself.',
    count: (count) =>
      count === 1
        ? 'One thing in the design may not be right yet. Close this window and choose nothing: the panel says what.'
        : `${String(count)} things in the design may not be right yet. Close this window and choose nothing: the panel says what.`,
    titles: {
      reads: 'Access patterns',
      read: 'Access pattern',
      item: 'Collection',
      by: 'Known',
      way: 'Read with',
      keys: 'Command',
      notes: 'Notes',
      items: 'Collections',
      fields: 'Fields and indexes',
    },
    makeText: 'Make a text of the MongoDB design',
    makeTextHint: 'The design can be changed as a text as well, beside the drawing.',
  },
  ja: {
    title: 'MongoDB の設計',
    reads: 'アクセスパターンごとの読み方',
    problems: '設計の点検',
    problem: {
      unread: (row) => `「${row}」の行が読み取れません。`,
      badName: (name) =>
        `「${name}」はコレクションの名前に使えません。「$」は使えません。「.」や「system.」で始めることもできません。`,
      sameName: (name) => `「${name}」が 2 つ以上あります。`,
      badType: (field, type) => `「${field}」: 「${type}」という型は MongoDB にありません。`,
      noCollection: (name, collection) =>
        `「${name}」: 「${collection}」というコレクションがありません。`,
      noField: (name, field) => `「${name}」: コレクションに「${field}」がありません。`,
      tooMany: (name) => `「${name}」の索引が多すぎます。_id の索引も入れて 64 個までです。`,
      keyParts: (index) => `索引（${index}）の項目が多すぎます。32 個までです。`,
      twoLists: (index) =>
        `索引（${index}）に配列が 2 つあります。1 つの索引に入れられる配列は 1 つだけで、両方を持つドキュメントは保存できません。`,
      hashed: (index) =>
        `索引（${index}）: hashed にできるのは配列でない項目 1 つだけで、unique と一緒には使えません。`,
      expires: (index) =>
        `索引（${index}）: 自動で消す設定は、_id 以外の日付の項目 1 つだけの索引で使えます。`,
      spare: (index, other) =>
        `索引（${index}）の役目は、索引（${other}）だけで足ります。短いほうを消すと、書き込みが軽くなります。`,
      scan: (read) =>
        `「${read}」: 使える索引がありません。コレクション全体を読むことになります（COLLSCAN）。`,
      filter: (read, names) =>
        `「${read}」: 索引だけでは ${names} を絞れないので、返すより多くのデータを調べます。`,
      order: (read, names) =>
        `「${read}」: 索引が ${names} の順に並んでいないので、見つけたものをメモリーで並べ替えます。索引は、値が決まっている項目、並び順、範囲の順に書きます。`,
      lookupScan: (read, collection) =>
        `「${read}」: 「${collection}」の参照の項目に索引がありません。つなげるために「${collection}」全体を読むことになります。`,
      noReference: (read, collection) =>
        `「${read}」: 「${collection}」とのつながりが分かりません。「customerId: objectId -> customers」のように参照を書きます。`,
    },
    addRow: { collection: '行を足す', reads: 'アクセスパターンを足す' },
    newRow: { collection: 'field: string', reads: '新しい読み方' },
    rowText: '行',
    hint: {
      collection:
        'email: string (required) は項目と型、lines: object[] は配列、lines.quantity: int はその中の項目です。customerId: objectId -> customers は参照、index customerId, orderedAt desc は索引です。索引の最後には (unique)、(sparse)、(partial)、(expires 3600) を書けます。',
      reads:
        '名前: orders by customerId で、分かっている値を書きます。orderedAt.. は範囲、sorted orderedAt desc は並び順、orders + customers は $lookup でつなげて読む形です。',
    },
    addCard: 'コレクションを足す',
    newCard: 'collection',
    from: '読み方',
    keys: 'コマンド',
    exportIt: 'MongoDB の設計を書き出す…',
    sheet: '設計書（Markdown）',
    fileHint:
      'このページのコレクションを、項目の型と索引も付けて作るスクリプトです。meguri はデータベースにつながらないので、自分で実行してください。',
    count: (count) =>
      `設計に、確かめたほうがよい所が ${String(count)} 件あります。この窓を閉じて何も選ばずにいると、パネルに出ます。`,
    titles: {
      reads: 'アクセスパターン',
      read: 'アクセスパターン',
      item: 'コレクション',
      by: '分かっている値',
      way: '読み方',
      keys: 'コマンド',
      notes: '注意',
      items: 'コレクション',
      fields: '項目と索引',
    },
    makeText: 'MongoDB の設計をテキストにする',
    makeTextHint: '図の横で、設計をテキストでも直せるようになります。',
  },
  zh: {
    title: 'MongoDB 设计',
    reads: '各访问模式的读取方式',
    problems: '检查设计',
    problem: {
      unread: (row) => `无法读取“${row}”这一行。`,
      badName: (name) =>
        `“${name}”不能作为集合的名称。名称不能包含“$”，也不能以“.”或“system.”开头。`,
      sameName: (name) => `有多个“${name}”。`,
      badType: (field, type) => `“${field}”：MongoDB 没有“${type}”这种类型。`,
      noCollection: (name, collection) => `“${name}”：没有名为“${collection}”的集合。`,
      noField: (name, field) => `“${name}”：集合中没有“${field}”。`,
      tooMany: (name) => `“${name}”的索引过多：包括 _id 的索引在内，最多 64 个。`,
      keyParts: (index) => `索引（${index}）的字段过多，最多 32 个。`,
      twoLists: (index) =>
        `索引（${index}）包含两个数组。一个索引只能有一个数组，同时含有两者的文档无法保存。`,
      hashed: (index) =>
        `索引（${index}）：只能有一个字段使用 hashed，不能是数组，也不能与 unique 一起使用。`,
      expires: (index) => `索引（${index}）：自动删除只能用于单个日期字段的索引，并且不能是 _id。`,
      spare: (index, other) =>
        `索引（${other}）已经能完成索引（${index}）的全部工作。删除较短的那个，写入会更快。`,
      scan: (read) => `“${read}”：没有可用的索引，需要读取整个集合（COLLSCAN）。`,
      filter: (read, names) => `“${read}”：索引无法直接定位 ${names}，因此检查的数据比返回的多。`,
      order: (read, names) =>
        `“${read}”：索引不是按 ${names} 排序的，因此要在内存中排序。索引中先写已知的字段，再写顺序，最后写范围。`,
      lookupScan: (read, collection) =>
        `“${read}”：“${collection}”中的引用字段没有索引，连接时要读取整个“${collection}”。`,
      noReference: (read, collection) =>
        `“${read}”：不知道“${collection}”中的哪些文档与之对应。请写出引用，例如“customerId: objectId -> customers”。`,
    },
    addRow: { collection: '添加一行', reads: '添加访问模式' },
    newRow: { collection: 'field: string', reads: '新的访问模式' },
    rowText: '行',
    hint: {
      collection:
        'email: string (required) 是字段及其类型，lines: object[] 是数组，lines.quantity: int 是其中的字段。customerId: objectId -> customers 是引用，index customerId, orderedAt desc 是索引，末尾可以写 (unique)、(sparse)、(partial) 或 (expires 3600)。',
      reads:
        '名称: orders by customerId 写出已知的值。orderedAt.. 是范围，sorted orderedAt desc 是顺序，orders + customers 是用 $lookup 连接读取。',
    },
    addCard: '添加集合',
    newCard: 'collection',
    from: '读取方式',
    keys: '命令',
    exportIt: '导出 MongoDB 设计…',
    sheet: '设计文档（Markdown）',
    fileHint: '用来创建此页面上集合的脚本，包括字段类型和索引。meguri 不会连接数据库，请自行运行。',
    count: (count) =>
      `设计中有 ${String(count)} 处可能需要确认。关闭此窗口并且不选择任何内容，面板会显示详情。`,
    titles: {
      reads: '访问模式',
      read: '访问模式',
      item: '集合',
      by: '已知的值',
      way: '读取方式',
      keys: '命令',
      notes: '注意',
      items: '集合',
      fields: '字段和索引',
    },
    makeText: '把 MongoDB 设计转为文本',
    makeTextHint: '之后可以在图旁边用文本修改设计。',
  },
};
