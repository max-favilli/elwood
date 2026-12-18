/**
 * Elwood — a functional JSON transformation DSL.
 *
 * This is the TypeScript implementation, behaviorally identical
 * to the .NET reference engine.
 */

import { parseExpression, parseScript, ParseError } from './parser.js';
import { evaluateExpression, evaluateScript, EvaluationError, scanWarnings } from './evaluator.js';
import type { Diagnostic } from './lexer.js';
import type { ElwoodEvaluationOptions } from './options.js';

export type { ElwoodEvaluationOptions } from './options.js';

export { EvaluationError, setScanWarningThreshold, DEFAULT_SCAN_WARNING_THRESHOLD } from './evaluator.js';

export { TokenKind } from './token.js';
export type { Token, SourceSpan } from './token.js';
export type { ElwoodExpression, ScriptNode } from './ast.js';
export type { Diagnostic } from './lexer.js';
export { registerMethod } from './extensions.js';
export type { ElwoodMethodHandler } from './extensions.js';

export interface ElwoodResult {
  value: unknown;
  success: boolean;
  diagnostics: ElwoodDiagnostic[];
}

export interface ElwoodDiagnostic {
  severity: 'error' | 'warning' | 'info';
  message: string;
  line?: number;
  column?: number;
  suggestion?: string;
}

/**
 * Evaluate a single Elwood expression against input data.
 * Optional bindings inject named variables (e.g. $source, $root) into scope.
 * options.clock supplies the current instant for this call only.
 */
export function evaluate(expression: string, input: unknown, bindings?: Record<string, unknown>, options?: ElwoodEvaluationOptions): ElwoodResult {
  try {
    const { ast, diagnostics } = parseExpression(expression);
    if (diagnostics.some(d => d.severity === 'error')) {
      return { value: null, success: false, diagnostics: diagnostics.map(toDiag) };
    }
    const value = evaluateExpression(ast, input, bindings, options);
    return { value, success: true, diagnostics: [...diagnostics.map(toDiag), ...warnings()] };
  } catch (err: any) {
    return { value: null, success: false, diagnostics: [toRuntimeDiag(err), ...warnings()] };
  }
}

/**
 * Execute an Elwood script (with let bindings and return) against input data.
 * Optional bindings inject named variables (e.g. $source, $root) into scope.
 * options.clock supplies the current instant for this call only.
 */
export function execute(script: string, input: unknown, bindings?: Record<string, unknown>, options?: ElwoodEvaluationOptions): ElwoodResult {
  try {
    const { ast, diagnostics } = parseScript(script);
    if (diagnostics.some(d => d.severity === 'error')) {
      return { value: null, success: false, diagnostics: diagnostics.map(toDiag) };
    }
    const value = evaluateScript(ast, input, bindings, options);
    return { value, success: true, diagnostics: [...diagnostics.map(toDiag), ...warnings()] };
  } catch (err: any) {
    return { value: null, success: false, diagnostics: [toRuntimeDiag(err), ...warnings()] };
  }
}

function warnings(): ElwoodDiagnostic[] {
  return scanWarnings().map(w => ({
    severity: 'warning',
    message: w.message,
    line: w.span.line,
    column: w.span.column,
    suggestion: w.suggestion,
  }));
}

function toDiag(d: Diagnostic): ElwoodDiagnostic {
  return {
    severity: d.severity,
    message: d.message,
    line: d.span?.line,
    column: d.span?.column,
  };
}

function toRuntimeDiag(err: any): ElwoodDiagnostic {
  if (err instanceof ParseError) return toDiag(err.diagnostic);
  if (err instanceof EvaluationError) {
    return {
      severity: 'error',
      message: err.message,
      line: err.span?.line,
      column: err.span?.column,
      suggestion: err.suggestion,
    };
  }
  return { severity: 'error', message: err.message };
}
