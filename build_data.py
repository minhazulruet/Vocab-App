"""Merge example sentences and memory hooks into js/data.js.

Reads Resources/examples_*.json and Resources/hooks_*.json (word -> text maps),
merges into the GregMat wordlist, and writes js/data.js with optional
`example` and `hook` fields on each word.

Hook values may be a string or a list of up to two strings.

Usage:
  python build_data.py
"""
import openpyxl, json, re, os, glob

SRC = "Resources/GregMat_900_Wordlist_Combined.xlsx"
EXAMPLES_GLOB = "Resources/examples_*.json"
HOOKS_GLOB = "Resources/hooks_*.json"


def clean(v):
    if v is None:
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def clean_syn(tok):
    """Tidy a single synonym token: add a space before a '(', trim."""
    tok = re.sub(r"\s*\(", " (", tok).strip()
    return tok


def normalize_hook(value):
    """Accept a string or a list of 1–2 strings; return cleaned list or None."""
    if isinstance(value, str):
        text = clean(value)
        return [text] if text else None
    if isinstance(value, list):
        parts = []
        for item in value:
            if isinstance(item, str) and item.strip():
                parts.append(clean(item))
            if len(parts) >= 2:
                break
        return parts or None
    return None


def load_word_map(pattern, combined_suffix, label, allow_list=False):
    """Merge all matching JSON maps (later files override earlier on conflict)."""
    merged = {}
    paths = sorted(glob.glob(pattern))
    paths = [p for p in paths if not p.endswith(combined_suffix)] + [
        p for p in paths if p.endswith(combined_suffix)
    ]
    for path in paths:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            raise SystemExit(f"{path} must be a JSON object of word->{label}")
        for k, v in data.items():
            if allow_list:
                normalized = normalize_hook(v)
                if normalized:
                    merged[k.strip()] = normalized
            elif isinstance(v, str) and v.strip():
                merged[k.strip()] = clean(v)
    return merged


def lookup(store, store_ci, word):
    return store.get(word) or store_ci.get(word.lower(), "")


def main():
    examples = load_word_map(EXAMPLES_GLOB, "examples_all.json", "example")
    examples_ci = {k.lower(): v for k, v in examples.items()}
    hooks = load_word_map(HOOKS_GLOB, "hooks_all.json", "hook", allow_list=True)
    hooks_ci = {k.lower(): v for k, v in hooks.items()}

    wb = openpyxl.load_workbook(SRC)
    words = []
    missing_ex = []
    missing_hook = []
    dual_hooks = 0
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
            example = lookup(examples, examples_ci, w)
            hook_parts = lookup(hooks, hooks_ci, w)
            entry = {
                "group": int(g),
                "word": w,
                "meaning": m,
                "synonyms": out,
            }
            if example:
                entry["example"] = example
            else:
                missing_ex.append(w)
            if hook_parts:
                # Store a string for one hook, or a list for two.
                entry["hook"] = hook_parts[0] if len(hook_parts) == 1 else hook_parts
                if len(hook_parts) > 1:
                    dual_hooks += 1
            else:
                missing_hook.append(w)
            words.append(entry)

    groups = sorted({x["group"] for x in words})
    os.makedirs("js", exist_ok=True)
    with open("js/data.js", "w", encoding="utf-8") as f:
        f.write("// Auto-generated GRE vocabulary dataset from the GregMat combined wordlist.\n")
        f.write("// Regenerate with: python build_data.py\n")
        f.write("window.VOCAB_GROUPS = %s;\n" % json.dumps(groups))
        f.write("window.VOCAB_WORDS = %s;\n" % json.dumps(words, ensure_ascii=False))

    with_ex = sum(1 for x in words if x.get("example"))
    with_hook = sum(1 for x in words if x.get("hook"))
    print("wrote", len(words), "words across", len(groups), "groups")
    print("with synonyms:", sum(1 for x in words if x["synonyms"]))
    print("with examples:", with_ex)
    print("with hooks:", with_hook, "(dual:", dual_hooks, ")")
    if missing_ex:
        print("MISSING examples (%d):" % len(missing_ex), ", ".join(missing_ex[:40]),
              ("..." if len(missing_ex) > 40 else ""))
    if missing_hook:
        print("MISSING hooks (%d):" % len(missing_hook), ", ".join(missing_hook[:40]),
              ("..." if len(missing_hook) > 40 else ""))


if __name__ == "__main__":
    main()
