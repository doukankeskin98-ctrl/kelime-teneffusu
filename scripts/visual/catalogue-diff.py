"""Compare captured window interiors and transient game screens for owner review.

Usage: catalogue-diff.py APPROVED CANDIDATE OUT --before-label ... --after-label ...
Both directories contain a subdirectory per viewport with butunluk-kapisi.json;
optional outcome directories contain outcomes.json for each viewport.
"""
import argparse
from hashlib import sha256
from html import escape
import json
import os
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageChops

VIEWS = ("320", "393-uygulama", "430-safari")
CHANNEL_DELTA = 24
SCREEN_THRESHOLD = 0.01
SCREENS = json.loads(Path(__file__).with_name("butunluk-ekranlar.json").read_text())
OUTCOMES = ["arena-countdown", "arena-result", "arena-result-yenilgi", "arena-result-berabere", "arena-result-grup",
            "arena-result-grup-ilk", "arena-result-kalabalik", "world-welcome", "medal-record", "story-finish"]


def captures(root, view, filename, names):
    folder = root / view
    data = json.loads((folder / filename).read_text())
    rows = data["rows"] if isinstance(data, dict) else data
    matches = [row for row in rows if row.get("view") == view]
    unique = {row["ad"]: folder / row["file"] for row in matches}
    if set(unique) != set(names) or len(unique) != len(matches):
        raise ValueError(f"{folder}: incomplete or duplicate screen set")
    return unique


def difference(before, after):
    with Image.open(before) as a, Image.open(after) as b:
        if a.size != b.size:
            raise ValueError(f"Different image size: {before} and {after}")
        channels = ImageChops.difference(a.convert("RGB"), b.convert("RGB")).split()
        peak = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2])
        return sum(peak.histogram()[CHANNEL_DELTA:]) / (a.width * a.height)


def picture(path, label, directory):
    url = quote(os.path.relpath(path, directory))
    return f'<figure><figcaption>{escape(label)}</figcaption><a href="{url}"><img src="{url}" loading="lazy" alt="{escape(label)}"></a></figure>'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("before", "after", "out"):
        parser.add_argument(name, type=Path)
    for name in ("before-label", "after-label"):
        parser.add_argument("--" + name, required=True)
    for name in ("before-outcomes", "after-outcomes"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--require-reviewed", action="store_true", help="Return 1 if changes require owner review")
    parser.add_argument("--approved-digest", help="Owner approval tied to both exact image sets")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    fingerprint = sha256()
    rows, cards, names = [], [], [s["ad"] for s in SCREENS]
    for view in VIEWS:
        def load(menus, outcomes):
            items = captures(menus, view, "butunluk-kapisi.json", names)
            items.update(captures(outcomes, view, "outcomes.json", OUTCOMES))
            return items
        before, after = load(args.before, args.before_outcomes), load(args.after, args.after_outcomes)
        for name in [*names, *OUTCOMES]:
            fingerprint.update(json.dumps([view, name, args.before_label, args.after_label]).encode())
            for image in (before[name], after[name]):
                fingerprint.update(sha256(image.read_bytes()).digest())
            fraction = difference(before[name], after[name])
            changed = fraction >= SCREEN_THRESHOLD
            rows.append(dict(view=view, screen=name, changed=changed, fraction=fraction))
            pair = picture(before[name], args.before_label, args.out) + picture(after[name], args.after_label, args.out)
            cards.append((changed, f'<article><h2>{escape(name)}</h2><p>{view} · %{100*fraction:.2f} farklı piksel</p><div>{pair}</div></article>'))
    count = sum(row["changed"] for row in rows)
    unique = len({row["screen"] for row in rows if row["changed"]})
    summary = dict(comparisons=len(rows), flagged=count, uniqueFlagged=unique, channelDelta=CHANNEL_DELTA, threshold=SCREEN_THRESHOLD, rows=rows)
    summary["reviewDigest"] = fingerprint.hexdigest()
    (args.out / "metrics.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    css = 'body{font:16px system-ui;color:#242035;background:#f4f3f8;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px}article{background:white;padding:14px;border-radius:12px}h2{font-size:16px}article div{display:flex;gap:8px}figure{margin:0;min-width:0;flex:1}img{width:100%;height:auto}figcaption{font-size:13px;margin-bottom:6px}'
    page = f'<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ekran karşılaştırması</title><style>{css}</style><h1>{escape(args.before_label)} → {escape(args.after_label)}</h1><p>{len(rows)} görüntü çifti. {count} çiftte fark %1 eşiğini aştı ({unique} ayrı ekran). Bir renk kanalında en az 24/255 değişen pikseller sayıldı. Bu farklar görsel inceleme içindir.</p><main>'
    (args.out / "KATALOG.html").write_text(page + ''.join(card for _, card in sorted(cards, key=lambda item: not item[0])) + '</main></html>')
    print(f"{len(rows)} pairs, {count} above threshold, {unique} distinct screens")
    if args.require_reviewed and count and args.approved_digest != summary["reviewDigest"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
