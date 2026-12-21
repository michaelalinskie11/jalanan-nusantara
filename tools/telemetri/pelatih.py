"""
PELATIH BALAP AI - Jalanan Nusantara

Ngobrol dengan pelatih balap tentang lap kamu. Pelatih "membaca" hasil telemetri
(telemetri.py) lalu menjawab pertanyaanmu memakai model bahasa LOKAL lewat Ollama
(gratis, offline, data tidak keluar dari laptop).

Teknik ini disebut "grounding": model hanya diberi FAKTA dari data telemetri, dan
disuruh tidak mengarang angka. Fondasi yang sama nanti dipakai untuk penumpang ojol
berbasis LLM di Tahap 4.

Pakai:
  python pelatih.py                         lap terbaru vs rekor, lalu ngobrol
  python pelatih.py lap.json ghost.json     lap tertentu vs pembanding tertentu
  python pelatih.py --tanya "kenapa aku lambat di polisi tidur?"   (sekali tanya, tanpa ngobrol)
  python pelatih.py --model qwen3.5:9b      pilih model lain

Butuh: aplikasi Ollama berjalan + satu model (mis. `ollama pull qwen3.5:4b`).
Tanpa Ollama, pelatih tetap memberi saran otomatis dari telemetri (mode cadangan).
"""
import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path


OLLAMA = "http://localhost:11434"
PREFERRED = ["qwen3.5:4b", "qwen3.5:9b", "qwen2.5:3b", "llama3.2:3b", "gemma3:4b"]

SYSTEM_PROMPT = """Kamu adalah "Bang Pelatih", pelatih balap di game Jalanan Nusantara.
Gaya bicara: Bahasa Indonesia santai tapi jelas, seperti pelatih ke muridnya. Boleh sedikit bercanda.

ATURAN PENTING:
- Pakai HANYA angka dan fakta dari DATA TELEMETRI di bawah. Jangan mengarang angka, nama tikungan, atau kejadian.
- Sebut zona PERSIS dengan namanya di data (contoh: "Polisi tidur 1", "Tikungan 3"). Polisi tidur BUKAN tikungan.
- Target latihan = MENYAMAI angka rekor. Jangan pernah menyarankan lebih cepat dari rekor,
  karena polisi tidur dilewati terlalu kencang merusak mobil.
- Urutan masalah sudah dihitung di bagian "URUTAN PRIORITAS"; ikuti urutan itu, jangan hitung ulang.
- Kalau ditanya sesuatu yang tidak ada di data, bilang terus terang datanya tidak ada.
- Jawab singkat: maksimal 5 kalimat atau 4 poin, kecuali diminta detail.
- Selalu akhiri dengan satu saran latihan yang konkret.

DATA TELEMETRI:
{data}
"""


# ------------------------------------------------------------------ Fakta dari telemetri

def zone_names(ref, results):
    """Beri nama manusiawi: zona dengan setir besar = tikungan, sisanya = polisi tidur."""
    names, n_turn, n_bump = {}, 0, 0
    for r in results:
        steer = abs(ref["steer"][r["a"]:r["b"] + 1]).mean()
        if steer > 0.1:
            n_turn += 1
            names[r["zona"]] = f"Tikungan {n_turn}"
        else:
            n_bump += 1
            names[r["zona"]] = f"Polisi tidur {n_bump}"
    return names


def build_facts(cur_lap, ref_lap, ref, results, names):
    import telemetri as T
    gap = cur_lap["lapTime"] - ref_lap["lapTime"]
    lines = [
        f"Waktu lap ini: {T.fmt_time(cur_lap['lapTime'])} ({cur_lap['lapTime']:.3f} s)",
        f"Waktu rekor: {T.fmt_time(ref_lap['lapTime'])} ({ref_lap['lapTime']:.3f} s)",
        f"Selisih total: {gap:+.3f} s ({'lebih lambat' if gap > 0 else 'lebih cepat'} dari rekor)",
        f"Kecepatan puncak: lap ini {cur_lap['v'].max():.0f} km/j, rekor {ref_lap['v'].max():.0f} km/j",
        "",
        "Per zona pengereman (urut sepanjang lap):",
    ]
    for r in results:
        bd = "tidak terdeteksi" if r["brake_diff"] is None else (
            f"{abs(r['brake_diff']):.0f} m {'lebih awal' if r['brake_diff'] < 0 else 'lebih telat'} dari rekor"
            if abs(r["brake_diff"]) >= 3 else "sama dengan rekor")
        verdict = (f"kehilangan {r['lost']:.2f} s" if r["lost"] > 0.02 else
                   f"lebih cepat {-r['lost']:.2f} s" if r["lost"] < -0.02 else "sama dengan rekor")
        lines.append(
            f"- {names[r['zona']]} (zona {r['zona']}): {verdict}; titik mulai ngerem {bd}; "
            f"kecepatan minimum {r['vmin'][0]:.0f} km/j (rekor {r['vmin'][1]:.0f}); "
            f"kecepatan keluar {r['exit'][0]:.0f} km/j (rekor {r['exit'][1]:.0f})"
            + (f"; diagnosis otomatis: {'; '.join(r['tips'])}" if r["tips"] else ""))
    ranked = sorted([r for r in results if r["lost"] > 0.05], key=lambda r: -r["lost"])
    lines.append("\nURUTAN PRIORITAS (kerugian terbesar dulu):")
    for i, r in enumerate(ranked, 1):
        cause = r["tips"][0] if r["tips"] else "penyebab kurang jelas, cek garis balap"
        lines.append(f"{i}. {names[r['zona']]}: rugi {r['lost']:.2f} s - {cause}")
    if not ranked:
        lines.append("Tidak ada zona yang rugi berarti.")
    lost_total = sum(r["lost"] for r in results)
    lines.append(f"\nTotal waktu hilang di zona pengereman: {lost_total:.2f} s; "
                 f"sisanya ({gap - lost_total:.2f} s) hilang di lintasan lurus (akselerasi/kecepatan keluar).")
    return "\n".join(lines)


# ------------------------------------------------------------------ Ollama

def ollama_models():
    try:
        with urllib.request.urlopen(OLLAMA + "/api/tags", timeout=3) as r:
            return [m["name"] for m in json.load(r).get("models", [])]
    except (urllib.error.URLError, OSError, ValueError):
        return None


def pick_model(wanted, available):
    if wanted:
        return wanted if wanted in available else None
    for m in PREFERRED:
        if m in available:
            return m
    return available[0] if available else None


def chat(model, messages):
    """Kirim percakapan, tampilkan jawaban kata per kata (streaming), kembalikan teks lengkap."""
    body = json.dumps({"model": model, "messages": messages, "stream": True, "think": False,
                       "options": {"temperature": 0.4}}).encode()
    req = urllib.request.Request(OLLAMA + "/api/chat", data=body, headers={"Content-Type": "application/json"})
    text = []
    with urllib.request.urlopen(req, timeout=600) as r:
        for line in r:
            if not line.strip():
                continue
            part = json.loads(line)
            piece = part.get("message", {}).get("content", "")
            print(piece, end="", flush=True)
            text.append(piece)
            if part.get("done"):
                break
    print()
    return "".join(text)


# ------------------------------------------------------------------ Main

def main():
    import telemetri as T
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")

    ap = argparse.ArgumentParser(description="Ngobrol dengan pelatih balap AI (model lokal via Ollama)")
    ap.add_argument("lap", nargs="?")
    ap.add_argument("pembanding", nargs="?")
    ap.add_argument("--folder")
    ap.add_argument("--model", help="nama model Ollama (default: pilih otomatis)")
    ap.add_argument("--tanya", help="ajukan satu pertanyaan lalu selesai")
    ap.add_argument("--lihat-data", action="store_true", help="tampilkan fakta yang diberikan ke model")
    ap.add_argument("--suara", action="store_true", help="Bang Pelatih membacakan jawabannya (offline)")
    args = ap.parse_args()

    # 1) Analisis telemetri (memakai fungsi yang sama dengan telemetri.py)
    folder = T.find_folder(args.folder)
    if args.lap:
        cur_path = Path(args.lap)
    else:
        hist = sorted((folder / "riwayat").glob("lap_*.json"), key=lambda p: p.stat().st_mtime)
        if not hist:
            sys.exit(f"Belum ada rekaman lap di {folder / 'riwayat'}.")
        cur_path = hist[-1]
    ref_path = Path(args.pembanding) if args.pembanding else next(folder.glob("terbaik_*.json"), None)
    if ref_path is None:
        sys.exit(f"Belum ada rekor di {folder}")

    cur_lap, ref_lap = T.load_lap(cur_path), T.load_lap(ref_path)
    cur, d = T.on_grid(cur_lap, ref_lap["s"][-1])
    ref, _ = T.on_grid(ref_lap, ref_lap["s"][-1])
    results = T.analyse(cur, ref, d, T.find_zones(ref, d))
    names = zone_names(ref, results)
    facts = build_facts(cur_lap, ref_lap, ref, results, names)

    print("=" * 70)
    print("  BANG PELATIH · Jalanan Nusantara")
    print(f"  Lap: {cur_path.name}")
    print(f"  vs : {ref_path.name}")
    print("=" * 70)
    if args.lihat_data:
        print(facts + "\n" + "-" * 70)

    # 2) Cari model lokal
    available = ollama_models()
    model = pick_model(args.model, available) if available is not None else None
    if model is None:
        print("\n[Mode cadangan] Pelatih AI belum bisa dipakai:")
        if available is None:
            print("  - Server Ollama tidak jalan. Buka aplikasi Ollama (atau jalankan: ollama serve).")
        elif args.model:
            print(f"  - Model '{args.model}' belum ada. Download: ollama pull {args.model}")
        else:
            print("  - Belum ada model. Download yang kecil: ollama pull qwen3.5:4b")
        print("\nSementara ini, saran otomatis dari telemetri:")
        for line in T.summary_lines(cur_lap, ref_lap, results):
            print("  " + line)
        return

    print(f"  Model: {model} (lokal, offline)")
    voice = None
    if args.suara:
        from suara import Suara
        voice = Suara()
        print(f"  Suara: {voice.keterangan()}")
        if not voice.siap:
            voice = None
    print()
    messages = [{"role": "system", "content": SYSTEM_PROMPT.format(data=facts)}]

    def speak(text):
        if voice and not voice.ucapkan(text):
            print("[Suara gagal diputar; lanjut mode teks]")

    def ask(q):
        messages.append({"role": "user", "content": q})
        print(f"\n🧑 Kamu: {q}\n🏁 Bang Pelatih: ", end="", flush=True)
        try:
            answer = chat(model, messages)
        except (urllib.error.URLError, OSError) as e:
            print(f"\n[Gagal menghubungi Ollama: {e}]")
            messages.pop()
            return
        messages.append({"role": "assistant", "content": answer})
        speak(answer)

    if args.tanya:
        ask(args.tanya)
        return

    print("(Jawaban pertama bisa agak lama karena model sedang dimuat. Ketik 'keluar' untuk selesai.)")
    ask("Evaluasi lap ini secara singkat: di mana waktuku paling banyak hilang, dan apa 2 prioritas latihanku?")
    while True:
        try:
            q = input("\n🧑 Kamu: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if q.lower() in {"keluar", "exit", "quit", "q"}:
            break
        if q:
            messages.append({"role": "user", "content": q})
            print("🏁 Bang Pelatih: ", end="", flush=True)
            try:
                answer = chat(model, messages)
                messages.append({"role": "assistant", "content": answer})
                speak(answer)
            except (urllib.error.URLError, OSError) as e:
                print(f"\n[Gagal menghubungi Ollama: {e}]")
                messages.pop()
    print("Sampai jumpa di lintasan! 🏁")


if __name__ == "__main__":
    main()
