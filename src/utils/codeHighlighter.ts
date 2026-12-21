export type TokenKind =
  | "plain"
  | "keyword"
  | "string"
  | "comment"
  | "number"
  | "tag"
  | "attr"
  | "fn";

export interface CodeToken {
  kind: TokenKind;
  text: string;
}

const TOKEN_COLORS: Record<TokenKind, string> = {
  plain: "text-slate-200",
  keyword: "text-violet-300 font-medium",
  string: "text-emerald-300",
  comment: "text-slate-500 italic",
  number: "text-amber-300",
  tag: "text-cyan-300",
  attr: "text-sky-300",
  fn: "text-pink-300",
};

export function getTokenClass(kind: TokenKind): string {
  return TOKEN_COLORS[kind] || TOKEN_COLORS.plain;
}

const JS_KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "do",
  "switch", "case", "break", "continue", "import", "export", "default", "from",
  "async", "await", "try", "catch", "finally", "throw", "new", "class", "extends",
  "true", "false", "null", "undefined", "this", "typeof", "instanceof", "interface",
  "type", "enum", "as", "in", "of", "void",
]);

const PY_KEYWORDS = new Set([
  "def", "class", "return", "if", "elif", "else", "for", "while", "break", "continue",
  "import", "from", "as", "try", "except", "finally", "raise", "with", "lambda",
  "pass", "True", "False", "None", "and", "or", "not", "in", "is", "async", "await",
  "yield", "global", "nonlocal", "print",
]);

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE",
  "CREATE", "TABLE", "ALTER", "DROP", "JOIN", "LEFT", "RIGHT", "INNER", "ON", "AND",
  "OR", "NOT", "NULL", "ORDER", "BY", "GROUP", "LIMIT", "AS", "DISTINCT", "COUNT",
  "select", "from", "where", "insert", "into", "values", "update", "set", "delete",
  "create", "table", "alter", "drop", "join", "left", "right", "inner", "on", "and",
  "or", "not", "null", "order", "by", "group", "limit", "as", "distinct", "count",
]);

/**
 * Pure, XSS-safe tokenizer that turns a single line of source code into typed spans.
 * Never uses innerHTML or dangerouslySetInnerHTML.
 */
export function tokenizeCodeLine(line: string, language: string): CodeToken[] {
  if (!line) return [{ kind: "plain", text: "" }];

  const lang = (language || "").toLowerCase();
  const isHtml = lang === "html";
  const isPy = lang === "python" || lang === "py";
  const isCss = lang === "css";
  const isSql = lang === "sql";
  const isJson = lang === "json";

  const tokens: CodeToken[] = [];
  let i = 0;
  const n = line.length;

  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      tokens.push({ kind, text });
    }
  };

  while (i < n) {
    const ch = line[i];
    const next = line[i + 1] || "";

    // Comments
    if ((isPy && ch === "#") || (!isPy && ch === "/" && next === "/")) {
      push("comment", line.slice(i));
      break;
    }
    if (isSql && ch === "-" && next === "-") {
      push("comment", line.slice(i));
      break;
    }
    if (ch === "/" && next === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end >= 0) {
        push("comment", line.slice(i, end + 2));
        i = end + 2;
      } else {
        push("comment", line.slice(i));
        break;
      }
      continue;
    }
    if (isHtml && line.startsWith("<!--", i)) {
      const end = line.indexOf("-->", i + 4);
      if (end >= 0) {
        push("comment", line.slice(i, end + 3));
        i = end + 3;
      } else {
        push("comment", line.slice(i));
        break;
      }
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      const lit = line.slice(i, j);
      if (isJson && /^\s*:/.test(line.slice(j))) {
        push("attr", lit);
      } else {
        push("string", lit);
      }
      i = j;
      continue;
    }

    // HTML / JSX tags
    if ((isHtml || lang === "react") && ch === "<" && /[A-Za-z/!]/.test(next)) {
      let j = i + 1;
      if (line[j] === "/") j += 1;
      while (j < n && /[A-Za-z0-9:_-]/.test(line[j])) j += 1;
      push("tag", line.slice(i, j));
      i = j;
      continue;
    }

    // CSS property name before colon
    if (isCss && /[a-zA-Z-]/.test(ch)) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_-]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (line.slice(j).trimStart().startsWith(":") && !line.slice(0, i).includes(":")) {
        push("attr", word);
      } else if (word.startsWith("@")) {
        push("keyword", word);
      } else {
        push("plain", word);
      }
      i = j;
      continue;
    }

    // CSS hex color or at-rule
    if (isCss && ch === "#" && /[0-9a-fA-F]/.test(next)) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-F]/.test(line[j])) j += 1;
      push("number", line.slice(i, j));
      i = j;
      continue;
    }
    if (isCss && ch === "@") {
      let j = i + 1;
      while (j < n && /[a-zA-Z-]/.test(line[j])) j += 1;
      push("keyword", line.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < n && /[0-9._a-zA-Z]/.test(line[j]) && !/[g-wyzG-WYZ]/.test(line[j])) {
        j += 1;
      }
      push("number", line.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / function calls
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$-]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      const after = line[j] || "";

      if (isPy && PY_KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (isSql && SQL_KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (!isPy && !isSql && !isHtml && JS_KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (isHtml && after === "=") {
        push("attr", word);
      } else if (after === "(") {
        push("fn", word);
      } else if (isJson && (word === "true" || word === "false" || word === "null")) {
        push("keyword", word);
      } else {
        push("plain", word);
      }
      i = j;
      continue;
    }

    push("plain", ch);
    i += 1;
  }

  return tokens;
}

export function buildPreviewSrcDoc(code: string, language: string): string {
  const clean = (code || "").trim();
  const lang = (language || "").toLowerCase();

  if (!clean) {
    return `<!doctype html><html><body style="margin:0;background:#070a12;color:#94a3b8;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;"><p>Enter a prompt to generate live preview code.</p></body></html>`;
  }

  if (lang === "html" || /<!doctype html|<html[\s>]/i.test(clean)) {
    return clean;
  }

  if (lang === "css") {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${clean}</style></head><body><div class="container card box"><h2>CSS Live Preview</h2><p>Sample text to preview your styles.</p><button>Action Button</button></div></body></html>`;
  }

  if (lang === "javascript") {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;background:#070a12;color:#e2e8f0;font-family:ui-monospace,monospace;font-size:13px;}#log{white-space:pre-wrap;line-height:1.6;}</style></head><body><div id="app"></div><pre id="log"></pre><script>(function(){const log=document.getElementById('log');const orig=console.log;console.log=function(...a){log.textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x,null,2):String(x)).join(' ')+'\\n';orig.apply(console,a);};try{${clean.replace(/<\/script>/gi, "<\\/script>")}}catch(e){log.style.color='#fb7185';log.textContent='Error: '+e.message;}})();</script></body></html>`;
  }

  return clean;
}

export function isLanguagePreviewable(code: string, language: string): boolean {
  const lang = (language || "").toLowerCase();
  if (lang === "html" || lang === "css" || lang === "javascript") return true;
  if (/<!doctype html|<html[\s>]/i.test(code || "")) return true;
  return false;
}

export function getMimeTypeForFilename(filename: string): string {
  const lower = (filename || "").toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html;charset=utf-8";
  if (lower.endsWith(".css")) return "text/css;charset=utf-8";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript;charset=utf-8";
  if (lower.endsWith(".json")) return "application/json;charset=utf-8";
  if (lower.endsWith(".py")) return "text/x-python;charset=utf-8";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx") || lower.endsWith(".jsx")) {
    return "text/plain;charset=utf-8";
  }
  return "text/plain;charset=utf-8";
}
