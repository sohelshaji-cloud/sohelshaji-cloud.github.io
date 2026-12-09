#!/usr/bin/env python3
"""Catch an unguarded `JSONObject.put(...)` before CI has to.

`JSONObject.put(String, Object)` throws `JSONException` (Android's `JSONArray.put(Object)` does not). Inside a lambda that cannot be declared, so an
unguarded put is a compile error that ONLY the CI build sees — a local javac without android.jar reports
"cannot find symbol org.json" instead, which hides it. (Cost a red CI run on 4.9.1, line 156 of
FetchActivity.java, inside a button lambda.)

This file is full of JS kept in Java string literals, and those literals contain `{` and `}`, so brace
counting must ignore string and char literals and comments first — otherwise the try blocks are not found.

Only variables whose declared type is JSONObject (or assigned from `cmd(...)`) are checked;
`Map`/`Set` puts (`planRuns`, `textTries`) do not throw and stay out of the way.

Usage: python3 tools/check_java_puts.py [path]     exit 1 if it finds any
"""
import re, sys, pathlib

# Android's JSONArray.put(Object) does NOT declare throws; JSONObject.put(String,Object) does.
JSON_TYPES = r"JSONObject"

def strip_code(src):
    """blank out string/char literals and comments, keeping line numbering"""
    out, i, n = [], 0, len(src)
    state = None  # None | 'str' | 'char' | 'line' | 'block'
    while i < n:
        c = src[i]
        if state is None:
            if c == '/' and i + 1 < n and src[i + 1] == '/': state = 'line'; out.append('  '); i += 2; continue
            if c == '/' and i + 1 < n and src[i + 1] == '*': state = 'block'; out.append('  '); i += 2; continue
            if c == '"': state = 'str'; out.append(' '); i += 1; continue
            if c == "'": state = 'char'; out.append(' '); i += 1; continue
            out.append(c); i += 1; continue
        if state == 'line':
            if c == '\n': state = None; out.append('\n'); i += 1; continue
            out.append(' '); i += 1; continue
        if state == 'block':
            if c == '*' and i + 1 < n and src[i + 1] == '/': state = None; out.append('  '); i += 2; continue
            out.append('\n' if c == '\n' else ' '); i += 1; continue
        # inside a literal
        if c == '\\': out.append('  '); i += 2; continue
        if (state == 'str' and c == '"') or (state == 'char' and c == "'"): state = None; out.append(' '); i += 1; continue
        out.append('\n' if c == '\n' else ' '); i += 1
    return ''.join(out)

def check(path):
    raw = pathlib.Path(path).read_text(encoding="utf-8")
    src = strip_code(raw)
    lines, rlines = src.splitlines(), raw.splitlines()
    json_vars = set()
    for l in lines:
        for m in re.finditer(rf"\b{JSON_TYPES}\s+(\w+)\s*[=;,)]", l): json_vars.add(m.group(1))
        for m in re.finditer(rf"\b(\w+)\s*=\s*(?:cmd|new JSONObject)\s*\(", l): json_vars.add(m.group(1))
    if not json_vars: return []
    tries = []
    for i, l in enumerate(lines):
        if re.search(r"\btry\s*(?:\(|\{)", l):
            depth, j = 0, i
            while True:
                depth += lines[j].count("{") - lines[j].count("}")
                if depth > 0 and j + 1 < len(lines): j += 1; continue
                break
            tries.append((i, j))
    pat = re.compile(r"\b(" + "|".join(map(re.escape, sorted(json_vars))) + r")\.put\s*\(")
    bad = []
    for n, l in enumerate(lines):
        if pat.search(l) and "throws" not in l and not any(a <= n <= b for a, b in tries):
            bad.append((n + 1, rlines[n].strip() if n < len(rlines) else l.strip()))
    return bad

if __name__ == "__main__":
    p = sys.argv[1] if len(sys.argv) > 1 else "android/app/src/main/java/com/labonnogroup/visa/FetchActivity.java"
    b = check(p)
    for n, l in b: print(f"{p}:{n}: unguarded JSON put -> {l[:110]}")
    print(f"{len(b)} unguarded JSON put call(s)" if b else "OK: every JSONObject/JSONArray .put( is inside a try block")
    sys.exit(1 if b else 0)
