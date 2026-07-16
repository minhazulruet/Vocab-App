"""Generate js/data.js from the GregMat combined wordlist workbook."""
import openpyxl, json, re, os

SRC = "Resources/GregMat_900_Wordlist_Combined.xlsx"


def clean(v):
    if v is None:
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def clean_syn(tok):
    """Tidy a single synonym token: add a space before a '(', trim."""
    tok = re.sub(r"\s*\(", " (", tok).strip()
    return tok


def main():
    wb = openpyxl.load_workbook(SRC)
    words = []
    for sheet in ["Wordlist", "Extra Words"]:
        ws = wb[sheet]
        for r in list(ws.iter_rows(values_only=True))[1:]:
            g, w, m, s = clean(r[0]), clean(r[1]), clean(r[2]), clean(r[3])
            if not g or not w or not g.isdigit():
                continue
            syns = [clean_syn(x) for x in re.split(r"[,;]", s) if x.strip()]
            seen, out = set(), []
            for x in syns:
                # Drop standalone parenthetical qualifier fragments.
                if not x or x.startswith("("):
                    continue
                k = x.lower()
                if k in seen or k == w.lower():
                    continue
                seen.add(k)
                out.append(x)
            words.append({
                "group": int(g),
                "word": w,
                "meaning": m,
                "synonyms": out,
            })

    groups = sorted({x["group"] for x in words})
    os.makedirs("js", exist_ok=True)
    with open("js/data.js", "w", encoding="utf-8") as f:
        f.write("// Auto-generated GRE vocabulary dataset from the GregMat combined wordlist.\n")
        f.write("// Regenerate with: python build_data.py\n")
        f.write("window.VOCAB_GROUPS = %s;\n" % json.dumps(groups))
        f.write("window.VOCAB_WORDS = %s;\n" % json.dumps(words, ensure_ascii=False))

    print("wrote", len(words), "words across", len(groups), "groups")
    print("with synonyms:", sum(1 for x in words if x["synonyms"]))


if __name__ == "__main__":
    main()
