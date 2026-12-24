# vendor

npm にまだ無いパッケージを、固めた形で置く。npm に出たら、版を指定した依存に差し替えて消す。

| ファイル          | 元                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `okeru-0.0.0.tgz` | [aozame-io/okeru](https://github.com/aozame-io/okeru) の `352db90a`（MIT）。`packages/app` が使う |

作り直すときは、okeru のリポジトリで `mise run build` と `npm pack` を行う。
