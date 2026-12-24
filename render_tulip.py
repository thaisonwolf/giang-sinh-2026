"""Chạy file gốc tulip_bouquet.py trong môi trường ảo .venv và xuất ảnh vào web."""

from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
CANDIDATES = [
    ROOT / "tulip_bouquet.py",
    ROOT / "tulip_python" / "tulip_bouquet.py",
]
DEST_IMAGE = ROOT / "assets" / "photos" / "tulip_bouquet.png"


def main() -> int:
    script_path = next((p for p in CANDIDATES if p.is_file()), None)
    if script_path is None:
        print("=" * 64)
        print("CHUA TIM THAY FILE GOC tulip_bouquet.py!")
        print("=" * 64)
        print("1. Mo trang: https://halilcolak.com/kaynak-kodlar/lale-buketi")
        print('2. Bam nut "Indir" de tai file tulip_bouquet.py')
        print(f"3. Luu file tulip_bouquet.py vao thu muc: {ROOT}")
        print("4. Bam chay lai render_tulip.bat")
        print("=" * 64)
        return 1

    print(f"Dang chay file goc: {script_path}")
    print(f"Python moi truong ao: {sys.executable}")
    print("Neu cua so Pygame hien ra va da ve xong bo hoa, anh chi can dong cua so do")
    print("de script tu dong copy anh vao web nhe!")
    print("-" * 64)

    result = subprocess.run([sys.executable, str(script_path)], cwd=str(script_path.parent))
    if result.returncode != 0:
        print(f"Loi khi chay tulip_bouquet.py (ma loi: {result.returncode}).")
        return result.returncode

    search_candidates = [
        script_path.parent / "tulip_bouquet.png",
        ROOT / "tulip_bouquet.png",
    ]
    found_png = next((p for p in search_candidates if p.is_file()), None)
    if found_png is None:
        pngs = sorted(script_path.parent.glob("*.png"))
        found_png = pngs[0] if pngs else None

    if found_png is None:
        print("Khong tim thay file anh PNG nao duoc tao ra sau khi chay tulip_bouquet.py.")
        return 2

    DEST_IMAGE.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(found_png, DEST_IMAGE)
    size_kb = DEST_IMAGE.stat().st_size / 1024
    print("-" * 64)
    print(f"XONG! Da xuat anh goc vao: {DEST_IMAGE} ({size_kb:.1f} KB)")
    print("Anh chi can mo web va bam F5 (tai lai trang) roi mo Hop Qua 4 nhe!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
