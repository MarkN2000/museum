#!/usr/bin/env python3
"""
作品追加スクリプト - ジャパンサーチから作品を追加

使用方法:
    python add_artwork.py <ジャパンサーチURL>
    
例:
    python add_artwork.py https://jpsearch.go.jp/item/tfam_art_db-3621
    python add_artwork.py tfam_art_db-3621
"""

import sys
import math
import re
import json
import urllib.request
import urllib.error
from urllib.parse import quote, unquote, urlsplit
from pathlib import Path
from tempfile import TemporaryDirectory

from generate_artwork_glb import create_artwork_glb

# 画像保存先
IMAGES_DIR = Path("assets/images")
ASSETS_DIR = Path("assets")

def extract_item_id(url_or_id):
    """URLまたはIDから作品IDを抽出"""
    if url_or_id.startswith(('http://', 'https://')):
        match = re.search(r'/(?:item|data)/([^/]+)/?$', urlsplit(url_or_id).path)
        if match:
            return unquote(match.group(1))
    return url_or_id

def fetch_rdf_data(item_id):
    """RDFからデータを取得"""
    rdf_url = f"https://jpsearch.go.jp/api/item/{quote(item_id)}"
    print(f"📥 APIからデータ取得: {rdf_url}")
    
    try:
        req = urllib.request.Request(rdf_url, headers={'Accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=30) as response:
            data = json.loads(response.read().decode('utf-8'))
            return data
    except urllib.error.HTTPError as e:
        print(f"❌ API取得エラー: {e.code}")
        return None
    except Exception as e:
        print(f"❌ エラー: {e}")
        return None

def parse_size(size_str):
    """サイズ文字列から幅と高さを抽出 (cm単位)"""
    if isinstance(size_str, str):
        match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*(?:cm\s*)?[x×]\s*(\d+(?:\.\d+)?)\s*cm',
                             size_str.strip(), re.IGNORECASE)
        if match:
            height, width = map(float, match.groups())
            return width, height
    return None, None

def download_image(url, save_path):
    """画像をダウンロード"""
    print(f"📥 画像ダウンロード: {url}")
    try:
        req = urllib.request.Request(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
        with urllib.request.urlopen(req, timeout=60) as response:
            with open(save_path, 'wb') as f:
                f.write(response.read())
        print(f"✅ 保存: {save_path}")
        return True
    except Exception as e:
        print(f"❌ ダウンロードエラー: {e}")
        return False

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    
    url_or_id = sys.argv[1]
    item_id = extract_item_id(url_or_id)
    if not re.fullmatch(r'[\w-][\w.-]*', item_id):
        sys.exit("作品IDまたはジャパンサーチの作品URLを指定してください。")
    print(f"\n🎨 作品ID: {item_id}\n")
    
    # RDFデータ取得
    data = fetch_rdf_data(item_id)
    if not data:
        sys.exit(1)
    
    # 情報を抽出
    common = data.get('common', {})
    title = common.get('title', '不明')
    if isinstance(title, list):
        title = title[0]
    
    # 画像URL
    image_urls = common.get('contentsUrl', []) or common.get('thumbnailUrl', [])
    if not image_urls:
        # RDFから直接探す
        for key, value in data.items():
            if 'url' in key.lower() and isinstance(value, str) and value.startswith('http'):
                image_urls = [value]
                break
    
    image_url = image_urls[0] if image_urls else None
    
    # サイズ情報
    # 東京富士美術館の寸法欄は高さ×幅。ほかの提供元の表記順は手動で確認する。
    size_str = data.get('tfam_art_db-18-s') if item_id.startswith('tfam_art_db-') else None
    width_cm, height_cm = parse_size(size_str)
    
    # ライセンス
    license_info = common.get('contentsRightsType') or common.get('rights')
    if isinstance(license_info, list):
        license_info = ' / '.join(license_info)
    license_info = license_info or '要確認'
    if license_info == 'cc0':
        license_info = 'CC0'
    
    print(f"📋 タイトル: {title}")
    print(f"🖼️  画像URL: {image_url}")
    if width_cm and height_cm:
        print(f"📐 幅 {width_cm} cm × 高さ {height_cm} cm")
    print(f"📜 ライセンス: {license_info}")
    print()
    
    # サイズが取得できなかった場合は手動入力
    if not width_cm or not height_cm:
        print(f"出典の寸法: {size_str or '表記順・寸法を確認してください'}")
        print("画像に写る作品全体の幅と高さを入力してください。")
        width_cm = float(input("  幅 (cm): "))
        height_cm = float(input("  高さ (cm): "))
    if not all(math.isfinite(value) and value > 0 for value in (width_cm, height_cm)):
        sys.exit("幅と高さは正の有限数で指定してください。")
    
    # 画像URLがなければ手動入力
    if not image_url:
        print("⚠️ 画像URLを自動取得できませんでした。手動で入力してください:")
        image_url = input("  画像URL: ")
    
    # 画像ダウンロード
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    image_ext = Path(urlsplit(image_url).path).suffix or '.jpg'
    image_path = IMAGES_DIR / f"{item_id}{image_ext}"
    glb_path = ASSETS_DIR / f"{item_id}.glb"
    with TemporaryDirectory(dir=ASSETS_DIR) as staging:
        image = Path(staging) / image_path.name
        model = Path(staging) / 'model.glb'
        if not download_image(image_url, image):
            sys.exit(1)
        create_artwork_glb(image, width_cm, height_cm, model)
        image.replace(image_path)
        model.replace(glb_path)
    print(f"保存しました: {image_path}, {glb_path}")
    
    # プリセットエントリを生成
    print("\n" + "="*60)
    print("📝 presets.js に追加するエントリ:")
    print("="*60)
    print(json.dumps({
        "id": item_id,
        "label": title,
        "artist": data.get("tfam_art_db-1-s", ""),
        "artistEn": data.get("tfam_art_db-2-s", ""),
        "titleEn": common.get("titleEn", ""),
        "localImagePath": image_path.as_posix(),
        "thumbnailPath": image_path.as_posix(),
        "glbPath": glb_path.as_posix(),
        "widthCm": width_cm,
        "heightCm": height_cm,
        "source": f"https://jpsearch.go.jp/item/{item_id}",
        "originalImageUrl": image_url,
        "license": license_info,
    }, ensure_ascii=False, indent=2))
    print("="*60)
    print("\n✅ 完了！上記のエントリを presets.js の配列に追加してください。")
    print("   カンマを忘れずに！")

if __name__ == "__main__":
    main()
