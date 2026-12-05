# Museum AR

《モナ・リザ》や《神奈川沖浪裏》などの絵画を、スマートフォンのARで自分の部屋に実寸で飾れます。

[作品一覧を開く](https://museum.markn2000.com/)

作品名や作家名で検索し、作品を選んで「ARで壁に配置」をタップします。

## スマートフォンでのAR表示

- **Android** は対応ブラウザのWebXRで表示します。緑のリングを壁や床に合わせてタップすると作品を配置できます。深度情報やアンカーに対応する端末では、手前の家具による遮蔽や配置位置の追跡も使えます。WebXRを使えない場合は、対応端末でGoogleのScene Viewerを開きます。
- **iPhone** はSafariからiOS標準のAR Quick Lookを開きます。作品モデルを端末上でUSDZ形式に変換し、配置や遮蔽はQuick Lookが処理します。

## 作品画像の出典とライセンス

収録326点のサムネイルとARモデルには、CC0として公開された画像を使用しています。[CC0の説明（Creative Commons）](https://creativecommons.org/publicdomain/zero/1.0/deed.ja)

- **東京富士美術館の306点**は、ジャパンサーチの作品記録をもとに、同館が配布する画像を使用しています。[収蔵品データベースと画像の利用条件](https://jpsearch.go.jp/database/tfam_art_db?csid=tfam_art_db-default)
- **海外美術館の20点**のうち、14点は美術館が直接配布する画像、6点はWikimedia Commonsで公開された画像です。各館の利用条件は、[メトロポリタン美術館](https://www.metmuseum.org/ja/policies/image-resources)、[米国ナショナル・ギャラリー](https://www.nga.gov/terms-and-notices)、[J・ポール・ゲティ美術館](https://www.getty.edu/projects/open-content-program/faqs/)で確認できます。

作品画面の「出典を見る」から作品記録を、「画像の出典 (CC0)」がある場合はそこから使用画像の配布元を開けます。たとえば《モナ・リザ》の寸法はルーヴル美術館の記録に、表示画像は撮影者がCC0で公開した写真に基づきます。[ルーヴルの作品記録](https://collections.louvre.fr/ark:/53355/cl010062370)・[使用した写真と権利表示](https://commons.wikimedia.org/wiki/File:Mona_Lisa_in_the_Louvre.jpg)

## ローカルで見る

リポジトリのルートで `python -m http.server 8080 --bind 127.0.0.1` を実行し、[ローカルの作品一覧](http://127.0.0.1:8080/)を開きます。

## 作品を追加する

画像の利用条件と実寸を確認し、[ジャパンサーチからの取り込み](add_artwork.py)か[手元の画像からのモデル生成](generate_artwork_glb.py)で作品を用意して、[作品カタログ](js/presets.js)に登録します。
