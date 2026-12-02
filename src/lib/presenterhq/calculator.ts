import jsep from 'jsep';
export const formulaLimits = { characters: 500, nodes: 100, depth: 20 } as const;
const functions: Record<string, (...args: number[]) => number> = { min: Math.min, max: Math.max, round: Math.round, ceil: Math.ceil, floor: Math.floor, abs: Math.abs };
export function parseFormula(formula: string) {
  if (!formula.trim() || formula.length > formulaLimits.characters) throw new Error('Formula must contain 1–500 characters.');
  const ast = jsep(formula); const references = new Set<string>(); let count = 0;
  function visit(node: jsep.Expression, depth: number) {
    if (++count > formulaLimits.nodes || depth > formulaLimits.depth) throw new Error('Formula is too complex.');
    if (node.type === 'Literal') { if (typeof node['value'] !== 'number' || !Number.isFinite(node['value'])) throw new Error('Only finite numeric constants are allowed.'); }
    else if (node.type === 'Identifier') references.add(String(node['name']));
    else if (node.type === 'BinaryExpression' && ['+', '-', '*', '/'].includes(String(node['operator']))) { visit(node['left'] as jsep.Expression, depth + 1); visit(node['right'] as jsep.Expression, depth + 1); }
    else if (node.type === 'UnaryExpression' && ['+', '-'].includes(String(node['operator']))) visit(node['argument'] as jsep.Expression, depth + 1);
    else if (node.type === 'CallExpression') { const callee = node['callee'] as jsep.Expression; const args = node['arguments'] as jsep.Expression[]; const name = String(callee['name']); if (callee.type !== 'Identifier' || !Object.hasOwn(functions, name) || args.length < 1 || args.length > 20 || (!['min', 'max'].includes(name) && args.length !== 1)) throw new Error('Use min, max, round, ceil, floor or abs with valid arguments.'); args.forEach(a => visit(a, depth + 1)); }
    else throw new Error('Only arithmetic, parentheses and approved functions are allowed.');
  }
  visit(ast, 0); return { ast, references: [...references] };
}
export function evaluateFormula(formula: string, values: Record<string, number>) {
  const { ast } = parseFormula(formula);
  function evaluate(node: jsep.Expression): number {
    let result: number;
    if (node.type === 'Literal') result = Number(node['value']);
    else if (node.type === 'Identifier') { const name = String(node['name']); if (!Object.hasOwn(values, name)) throw new Error(`Undefined variable: ${name}`); result = Number(values[name]); }
    else if (node.type === 'UnaryExpression') { const v = evaluate(node['argument'] as jsep.Expression); result = node['operator'] === '-' ? -v : v; }
    else if (node.type === 'BinaryExpression') { const a = evaluate(node['left'] as jsep.Expression), b = evaluate(node['right'] as jsep.Expression); if (node['operator'] === '/' && b === 0) throw new Error('Cannot divide by zero. Adjust the assumptions.'); result = node['operator'] === '+' ? a + b : node['operator'] === '-' ? a - b : node['operator'] === '*' ? a * b : a / b; }
    else { const fn = functions[String((node['callee'] as jsep.Expression)['name'])]; if (!fn) throw new Error('Unsupported function.'); result = fn(...(node['arguments'] as jsep.Expression[]).map(evaluate)); }
    if (!Number.isFinite(result)) throw new Error('The calculation did not produce a finite result.'); return result;
  }
  return evaluate(ast);
}
export type Calculation = { inputs: { key: string; default: number; min: number; max: number; step: number }[]; outputs: { key: string; formula: string }[] };
export function validateDependencies(config: Calculation) {
  const keys = new Set(config.inputs.map(i => i.key)); if (keys.size !== config.inputs.length) throw new Error('Input keys must be unique.');
  for (const output of config.outputs) { if (keys.has(output.key)) throw new Error('Input and output keys must be unique.'); for (const ref of parseFormula(output.formula).references) if (!keys.has(ref)) throw new Error(`Undefined or circular dependency: ${ref}. Outputs may reference earlier outputs only.`); keys.add(output.key); }
}
export function calculate(config: Calculation, input: Record<string, number> = {}) {
  validateDependencies(config); const values: Record<string, number> = {}; const errors: Record<string, string> = {};
  for (const i of config.inputs) { const v = input[i.key] ?? i.default; if (!Number.isFinite(v) || v < i.min || v > i.max) throw new Error(`${i.key} must be between ${i.min} and ${i.max}.`); values[i.key] = v; }
  for (const o of config.outputs) { try { values[o.key] = evaluateFormula(o.formula, values); } catch (e) { errors[o.key] = e instanceof Error ? e.message : 'Calculation unavailable.'; } }
  return { values, errors };
}
export function formatCalculation(value: number, format: string, currency = 'USD') { return format === 'currency' ? new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)}${format === 'percent' ? '%' : ''}`; }
