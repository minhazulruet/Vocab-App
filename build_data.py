"""Merge example sentences into js/data.js.

Reads Resources/examples_*.json (word -> sentence maps), merges into the
GregMat wordlist, and writes js/data.js with an `example` field on each word.

Usage:
  python build_data.py
"""
import openpyxl, json, re, os, glob

SRC = "Resources/GregMat_900_Wordlist_Combined.xlsx"
EXAMPLES_GLOB = "Resources/examples_*.json"


def clean(v):
    if v is None:
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def clean_syn(tok):
    """Tidy a single synonym token: add a space before a '(', trim."""
    tok = re.sub(r"\s*\(", " (", tok).strip()
    return tok


def load_examples():
    """Merge all examples_*.json maps (later files override earlier on conflict)."""
    examples = {}
    paths = sorted(glob.glob(EXAMPLES_GLOB))
    # Prefer the combined file last if present
    paths = [p for p in paths if not p.endswith("examples_all.json")] + [
        p for p in paths if p.endswith("examples_all.json")
    ]
    for path in paths:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            raise SystemExit(f"{path} must be a JSON object of word->example")
        for k, v in data.items():
            if isinstance(v, str) and v.strip():
                examples[k.strip()] = clean(v)
    return examples


def main():
    examples = load_examples()
    # Also support case-insensitive lookup
    examples_ci = {k.lower(): v for k, v in examples.items()}

    wb = openpyxl.load_workbook(SRC)
    words = []
    missing = []
    for sheet in ["Wordlist", "Extra Words"]:
        ws = wb[sheet]
        for r in list(ws.iter_rows(values_only=True))[1:]:
            g, w, m, s = clean(r[0]), clean(r[1]), clean(r[2]), clean(r[3])
            if not g or not w or not g.isdigit():
                continue
            syns = [clean_syn(x) for x in re.split(r"[,;]", s) if x.strip()]
            seen, out = set(), []
            for x in syns:
                if not x or x.startswith("("):
                    continue
                k = x.lower()
                if k in seen or k == w.lower():
                    continue
                seen.add(k)
                out.append(x)
            example = examples.get(w) or examples_ci.get(w.lower(), "")
            entry = {
                "group": int(g),
                "word": w,
                "meaning": m,
                "synonyms": out,
            }
            if example:
                entry["example"] = example
            else:
                missing.append(w)
            words.append(entry)

    groups = sorted({x["group"] for x in words})
    os.makedirs("js", exist_ok=True)
    with open("js/data.js", "w", encoding="utf-8") as f:
        f.write("// Auto-generated GRE vocabulary dataset from the GregMat combined wordlist.\n")
        f.write("// Regenerate with: python build_data.py\n")
        f.write("window.VOCAB_GROUPS = %s;\n" % json.dumps(groups))
        f.write("window.VOCAB_WORDS = %s;\n" % json.dumps(words, ensure_ascii=False))

    with_ex = sum(1 for x in words if x.get("example"))
    print("wrote", len(words), "words across", len(groups), "groups")
    print("with synonyms:", sum(1 for x in words if x["synonyms"]))
    print("with examples:", with_ex)
    if missing:
        print("MISSING examples (%d):" % len(missing), ", ".join(missing[:40]),
              ("..." if len(missing) > 40 else ""))


if __name__ == "__main__":
    main()
