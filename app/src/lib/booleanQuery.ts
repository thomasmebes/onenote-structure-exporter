import { parse } from "liqe";
import type { ParserAst } from "liqe";

export interface ParsedBoolean {
  ast: ParserAst | null;
  /** Literale Such-Terme (positiv, ohne NOT) fuer das Highlighting. */
  terms: string[];
  error: string | null;
}

export function parseBooleanQuery(query: string): ParsedBoolean {
  const trimmed = query.trim();
  if (!trimmed) {
    return { ast: null, terms: [], error: null };
  }
  try {
    const ast = parse(trimmed) as ParserAst;
    const terms: string[] = [];
    collectPositiveTerms(ast, terms);
    return { ast, terms, error: null };
  } catch (e) {
    return {
      ast: null,
      terms: [],
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

function collectPositiveTerms(node: ParserAst, out: string[], negated = false): void {
  switch (node.type) {
    case "LogicalExpression":
      collectPositiveTerms(node.left, out, negated);
      collectPositiveTerms(node.right, out, negated);
      return;
    case "ParenthesizedExpression":
      collectPositiveTerms(node.expression, out, negated);
      return;
    case "UnaryOperator":
      collectPositiveTerms(node.operand, out, !negated);
      return;
    case "Tag": {
      if (negated) return;
      const expr = node.expression;
      if (expr.type === "LiteralExpression" && typeof expr.value === "string") {
        const v = expr.value.trim();
        if (v && !out.includes(v)) out.push(v);
      }
      return;
    }
    default:
      return;
  }
}

/** Wertet die geparste Boolean-Query gegen einen bereits lowercased Text aus. */
export function evaluateBoolean(node: ParserAst, lowerText: string): boolean {
  switch (node.type) {
    case "EmptyExpression":
      return true;
    case "LogicalExpression": {
      const op = node.operator.operator;
      if (op === "AND") {
        return evaluateBoolean(node.left, lowerText) && evaluateBoolean(node.right, lowerText);
      }
      if (op === "OR") {
        return evaluateBoolean(node.left, lowerText) || evaluateBoolean(node.right, lowerText);
      }
      return false;
    }
    case "ParenthesizedExpression":
      return evaluateBoolean(node.expression, lowerText);
    case "UnaryOperator":
      return !evaluateBoolean(node.operand, lowerText);
    case "Tag": {
      const expr = node.expression;
      if (expr.type === "LiteralExpression" && typeof expr.value === "string") {
        return lowerText.includes(expr.value.toLowerCase());
      }
      if (expr.type === "RegexExpression") {
        try {
          const m = /^\/(.+)\/([a-z]*)$/.exec(expr.value);
          if (!m) return false;
          const flags = m[2].includes("i") ? m[2] : m[2] + "i";
          return new RegExp(m[1], flags).test(lowerText);
        } catch {
          return false;
        }
      }
      return false;
    }
    default:
      return false;
  }
}
