# Museum AR

絵画を選び、スマートフォンのカメラを通して実寸で鑑賞できる静的Webアプリです。作品画面には幅・高さ、出典へのリンク、画像の権利区分を表示します。[公開サイトを開く](https://museum.markn2000.com/)

## 手元で起動する

Git LFS と Python 3 を用意し、リポジトリを取得します。作品画像は Git LFS で管理しています。

```sh
git lfs install
git clone --branch dev https://github.com/MarkN2000/museum.git
cd museum
git lfs pull
python -m http.server 8080 --bind 127.0.0.1
```

[ローカルの作品一覧](http://localhost:8080/)を開き、作品を選びます。ビルドは不要です。3DビューアなどのライブラリはCDNから読み込むため、初回表示にはインターネット接続が必要です。

## スマートフォンでARを確認する

端末が信頼するHTTPSでサイトを開き、作品を選んで「ARで壁に配置」をタップします。開発中の変更を実機で試す場合は、作業中のファイルをHTTPSで配信してください。PCに表示されるQRコードの行き先は公開サイトです。

- AndroidのWebXR対応端末では、カメラで壁や床を映し、緑の印が出た位置をタップします。別の位置をタップすると配置し直せます。
- AndroidでWebXRを使えず、Scene Viewerが利用できる場合はScene Viewerで開きます。iPhoneでは対応端末でQuick Lookを使います。
- ブラウザの「戻る」で作品一覧に戻り、「進む」で同じ作品を開き直せます。

## 作品を追加する

作品一覧は [js/presets.js](js/presets.js) の `PRESET_ARTWORKS` から作られます。各作品には一覧用の画像と、画像と実寸を埋め込んだAR用のGLBファイルが必要です。

### ジャパンサーチから追加する

リポジトリのルートで、初回のみPillowをインストールします。次にジャパンサーチの作品URLまたは作品IDを渡します。以下は収録済みの「大はしあたけの夕立」を使った例です。

```sh
python -m pip install Pillow
python add_artwork.py tfam_art_db-1173
```

1. **寸法を確認する。** 東京富士美術館の寸法欄は「高さ×幅」です。この例の `35.7×24.7cm` は幅24.7 cm、高さ35.7 cmとして登録されます。「各」とある襖・屏風などは、画像に写る全体の幅と高さを入力します。他の提供元や自動判定できない表記も手動入力です。
2. **出典と権利区分を確認する。** 出典ページで画像の利用条件を確認してください。スクリプトが「要確認」と表示したときは、登録前に画像の提供元で確認した表記を記入します。
3. **作品一覧に登録する。** スクリプトは完全な作品IDをファイル名に使い、画像を `assets/images/`、GLBを `assets/` に保存します。出力されたオブジェクトを `PRESET_ARTWORKS` にカンマで区切って追加します。同じIDを更新するときは既存の項目を置き換えます。
4. **表示を確認する。** 一覧の画像を開き、作品名・幅と高さ・出典・権利表示を確認します。画像、GLB、`js/presets.js` を一緒にコミットしてください。

### 手元の画像から追加する

画像を `assets/images/` に保存し、**幅、高さ**の順にcmで指定します。次の例は `assets/my-artwork.glb` を生成します。

```sh
python generate_artwork_glb.py assets/images/my-artwork.jpg 24.7 35.7
```

[js/presets.js](js/presets.js) の既存項目を見本に、固有のID、作品名、画像・GLBのパス、生成時と同じ寸法、出典・原画像URL、権利区分を登録します。
