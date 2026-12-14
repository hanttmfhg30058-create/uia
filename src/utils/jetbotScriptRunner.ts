import { JetBotTelemetry, ScriptMotorCommand } from '../types/jetbot';

interface ParsedLine {
  lineNumber: number;
  indent: number;
  text: string;
}

interface AstNode {
  type: 'for' | 'while' | 'if' | 'assign' | 'break' | 'continue' | 'stmt';
  lineNumber: number;
  text: string;
  body: AstNode[];
  elseBody?: AstNode[];
  elifBranches?: { cond: string; body: AstNode[]; lineNumber: number }[];
}

export interface ScriptExecutionContext {
  getTelemetry: () => JetBotTelemetry;
  setMotorCommand: (cmd: ScriptMotorCommand) => void;
  onLog: (line: string) => void;
  onActiveLine: (lineNumber: number | null) => void;
  signal: AbortSignal;
}

class BreakSignal {}
class ContinueSignal {}

function stripComment(raw: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

function parseBlocks(
  lines: ParsedLine[],
  startIdx: number,
  expectedIndent: number
): { nodes: AstNode[]; nextIdx: number } {
  const nodes: AstNode[] = [];
  let i = startIdx;

  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < expectedIndent) {
      break;
    }
    if (line.indent > expectedIndent) {
      throw new Error(`Lỗi thụt lề ở dòng ${line.lineNumber}: "${line.text}"`);
    }

    const t = line.text;

    if (t.startsWith('for ') && t.endsWith(':')) {
      const nextIndent = i + 1 < lines.length ? lines[i + 1].indent : -1;
      if (nextIndent <= expectedIndent) {
        throw new Error(`Thiếu khối lệnh thụt lề sau vòng lặp for ở dòng ${line.lineNumber}`);
      }
      const sub = parseBlocks(lines, i + 1, nextIndent);
      nodes.push({ type: 'for', lineNumber: line.lineNumber, text: t, body: sub.nodes });
      i = sub.nextIdx;
    } else if (t.startsWith('while ') && t.endsWith(':')) {
      const nextIndent = i + 1 < lines.length ? lines[i + 1].indent : -1;
      if (nextIndent <= expectedIndent) {
        throw new Error(`Thiếu khối lệnh thụt lề sau vòng lặp while ở dòng ${line.lineNumber}`);
      }
      const sub = parseBlocks(lines, i + 1, nextIndent);
      nodes.push({ type: 'while', lineNumber: line.lineNumber, text: t, body: sub.nodes });
      i = sub.nextIdx;
    } else if (t.startsWith('if ') && t.endsWith(':')) {
      const nextIndent = i + 1 < lines.length ? lines[i + 1].indent : -1;
      if (nextIndent <= expectedIndent) {
        throw new Error(`Thiếu khối lệnh thụt lề sau if ở dòng ${line.lineNumber}`);
      }
      const ifSub = parseBlocks(lines, i + 1, nextIndent);
      i = ifSub.nextIdx;

      const elifBranches: { cond: string; body: AstNode[]; lineNumber: number }[] = [];
      let elseBody: AstNode[] | undefined;

      while (
        i < lines.length &&
        lines[i].indent === expectedIndent &&
        lines[i].text.startsWith('elif ') &&
        lines[i].text.endsWith(':')
      ) {
        const elifLine = lines[i];
        const bIndent = i + 1 < lines.length ? lines[i + 1].indent : -1;
        if (bIndent <= expectedIndent) {
          throw new Error(`Thiếu khối lệnh thụt lề sau elif ở dòng ${elifLine.lineNumber}`);
        }
        const bSub = parseBlocks(lines, i + 1, bIndent);
        elifBranches.push({
          cond: elifLine.text.slice(5, -1).trim(),
          body: bSub.nodes,
          lineNumber: elifLine.lineNumber,
        });
        i = bSub.nextIdx;
      }

      if (i < lines.length && lines[i].indent === expectedIndent && lines[i].text === 'else:') {
        const elseLine = lines[i];
        const eIndent = i + 1 < lines.length ? lines[i + 1].indent : -1;
        if (eIndent <= expectedIndent) {
          throw new Error(`Thiếu khối lệnh thụt lề sau else ở dòng ${elseLine.lineNumber}`);
        }
        const eSub = parseBlocks(lines, i + 1, eIndent);
        elseBody = eSub.nodes;
        i = eSub.nextIdx;
      }

      nodes.push({
        type: 'if',
        lineNumber: line.lineNumber,
        text: t,
        body: ifSub.nodes,
        elifBranches,
        elseBody,
      });
    } else if (t.startsWith('elif ') || t === 'else:') {
      break;
    } else if (t === 'break') {
      nodes.push({ type: 'break', lineNumber: line.lineNumber, text: t, body: [] });
      i++;
    } else if (t === 'continue') {
      nodes.push({ type: 'continue', lineNumber: line.lineNumber, text: t, body: [] });
      i++;
    } else if (/^[a-zA-Z_][\w.]*\s*(\+=|-=|\*=|=)[^=]/.test(t)) {
      nodes.push({ type: 'assign', lineNumber: line.lineNumber, text: t, body: [] });
      i++;
    } else {
      nodes.push({ type: 'stmt', lineNumber: line.lineNumber, text: t, body: [] });
      i++;
    }
  }

  return { nodes, nextIdx: i };
}

function splitArgs(argsStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let current = '';

  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim().length > 0) args.push(current.trim());
  return args;
}

type Val = number | string | boolean;

interface MotorState {
  left: number;
  right: number;
  oledText?: string;
}

function evaluateExpr(
  expr: string,
  vars: Record<string, Val>,
  getTelemetry: () => JetBotTelemetry,
  motorState: MotorState
): Val {
  const trimmed = expr.trim();
  if (trimmed === 'True' || trimmed === 'true') return true;
  if (trimmed === 'False' || trimmed === 'false') return false;

  // String literal
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  // Logical operators (lowest precedence): or / and
  const orParts = splitTopLevelOp(trimmed, ' or ');
  if (orParts.length > 1) {
    return orParts.some((p) => Boolean(evaluateExpr(p, vars, getTelemetry, motorState)));
  }
  const andParts = splitTopLevelOp(trimmed, ' and ');
  if (andParts.length > 1) {
    return andParts.every((p) => Boolean(evaluateExpr(p, vars, getTelemetry, motorState)));
  }
  if (trimmed.startsWith('not ')) {
    return !Boolean(evaluateExpr(trimmed.slice(4), vars, getTelemetry, motorState));
  }

  // Comparisons
  for (const op of ['<=', '>=', '==', '!=', '<', '>'] as const) {
    const parts = splitTopLevelOp(trimmed, op);
    if (parts.length === 2) {
      const a = evaluateExpr(parts[0], vars, getTelemetry, motorState);
      const b = evaluateExpr(parts[1], vars, getTelemetry, motorState);
      switch (op) {
        case '<':
          return Number(a) < Number(b);
        case '>':
          return Number(a) > Number(b);
        case '<=':
          return Number(a) <= Number(b);
        case '>=':
          return Number(a) >= Number(b);
        case '==':
          return a === b;
        case '!=':
          return a !== b;
      }
    }
  }

  // Addition / subtraction
  const addParts = splitTopLevelAddSub(trimmed);
  if (addParts.length > 1) {
    let acc = evaluateExpr(addParts[0].expr, vars, getTelemetry, motorState);
    for (let k = 1; k < addParts.length; k++) {
      const rhs = evaluateExpr(addParts[k].expr, vars, getTelemetry, motorState);
      if (addParts[k].op === '+') {
        if (typeof acc === 'string' || typeof rhs === 'string') acc = `${acc}${rhs}`;
        else acc = Number(acc) + Number(rhs);
      } else {
        acc = Number(acc) - Number(rhs);
      }
    }
    return acc;
  }

  // Multiplication / division
  const mulParts = splitTopLevelMulDiv(trimmed);
  if (mulParts.length > 1) {
    let acc = Number(evaluateExpr(mulParts[0].expr, vars, getTelemetry, motorState));
    for (let k = 1; k < mulParts.length; k++) {
      const rhs = Number(evaluateExpr(mulParts[k].expr, vars, getTelemetry, motorState));
      acc = mulParts[k].op === '*' ? acc * rhs : rhs !== 0 ? acc / rhs : 0;
    }
    return acc;
  }

  // Unary minus / plus (e.g. -speed, -(a + b))
  if (trimmed.startsWith('-') && trimmed.length > 1 && !/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return -Number(evaluateExpr(trimmed.slice(1), vars, getTelemetry, motorState));
  }
  if (trimmed.startsWith('+') && trimmed.length > 1) {
    return Number(evaluateExpr(trimmed.slice(1), vars, getTelemetry, motorState));
  }

  // Parentheses
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return evaluateExpr(trimmed.slice(1, -1), vars, getTelemetry, motorState);
  }

  // Motor property reads
  if (trimmed === 'robot.left_motor.value' || trimmed === 'left_motor.value') {
    return motorState.left;
  }
  if (trimmed === 'robot.right_motor.value' || trimmed === 'right_motor.value') {
    return motorState.right;
  }

  // Built-in sensor & math functions
  const fnMatch = /^([a-zA-Z_]\w*)\((.*)\)$/.exec(trimmed);
  if (fnMatch) {
    const fnName = fnMatch[1];
    const fnArgs = splitArgs(fnMatch[2]).map((a) => evaluateExpr(a, vars, getTelemetry, motorState));
    const t = getTelemetry();
    switch (fnName) {
      case 'front_distance':
        return t.frontClearance;
      case 'left_distance':
        return t.leftClearance;
      case 'right_distance':
        return t.rightClearance;
      case 'track_error':
        return t.trackError;
      case 'target_distance':
        return t.targetDistance;
      case 'speed':
        return Math.abs(t.linearSpeed);
      case 'battery':
        return Math.round(t.batteryPct);
      case 'heading':
        return Math.round(((t.headingRad * 180) / Math.PI + 360) % 360);
      case 'abs':
        return Math.abs(Number(fnArgs[0] ?? 0));
      case 'round': {
        const val = Number(fnArgs[0] ?? 0);
        const digits = Number(fnArgs[1] ?? 0);
        const factor = Math.pow(10, digits);
        return Math.round(val * factor) / factor;
      }
      case 'min':
        return Math.min(...fnArgs.map(Number));
      case 'max':
        return Math.max(...fnArgs.map(Number));
      case 'clamp': {
        const v = Number(fnArgs[0] ?? 0);
        const lo = Number(fnArgs[1] ?? -1);
        const hi = Number(fnArgs[2] ?? 1);
        return Math.max(lo, Math.min(hi, v));
      }
      case 'sin':
        return Math.sin(Number(fnArgs[0] ?? 0));
      case 'cos':
        return Math.cos(Number(fnArgs[0] ?? 0));
      case 'Robot':
        return 'RobotInstance';
      default:
        throw new Error(`Hàm "${fnName}()" chưa được hỗ trợ.`);
    }
  }

  // Number literal
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed);
  }

  // Variable lookup
  if (trimmed in vars) {
    return vars[trimmed];
  }

  throw new Error(`Biến hoặc biểu thức không hợp lệ: "${trimmed}"`);
}

function splitTopLevelOp(str: string, op: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let last = 0;

  for (let i = 0; i <= str.length - op.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (depth === 0 && str.slice(i, i + op.length) === op) {
        parts.push(str.slice(last, i));
        last = i + op.length;
        i += op.length - 1;
      }
    }
  }
  parts.push(str.slice(last));
  return parts.length > 1 ? parts : [str];
}

function splitTopLevelAddSub(str: string): { op: '+' | '-'; expr: string }[] {
  const parts: { op: '+' | '-'; expr: string }[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let last = 0;
  let pendingOp: '+' | '-' = '+';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (depth === 0 && (ch === '+' || ch === '-') && i > 0) {
        const prev = str.slice(0, i).trimEnd();
        if (prev.length > 0 && !/[+\-*/(<>=,]$/.test(prev)) {
          parts.push({ op: pendingOp, expr: str.slice(last, i) });
          pendingOp = ch;
          last = i + 1;
        }
      }
    }
  }
  parts.push({ op: pendingOp, expr: str.slice(last) });
  return parts;
}

function splitTopLevelMulDiv(str: string): { op: '*' | '/'; expr: string }[] {
  const parts: { op: '*' | '/'; expr: string }[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let last = 0;
  let pendingOp: '*' | '/' = '*';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (depth === 0 && (ch === '*' || ch === '/')) {
        parts.push({ op: pendingOp, expr: str.slice(last, i) });
        pendingOp = ch;
        last = i + 1;
      }
    }
  }
  parts.push({ op: pendingOp, expr: str.slice(last) });
  return parts;
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function clampPwm(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

export async function executeJetBotScript(code: string, ctx: ScriptExecutionContext): Promise<void> {
  const rawLines = code.split(/\r?\n/);
  const parsedLines: ParsedLine[] = [];

  for (let idx = 0; idx < rawLines.length; idx++) {
    const cleaned = stripComment(rawLines[idx]).replace(/\t/g, '    ');
    const trimmed = cleaned.trim();
    if (!trimmed) continue;
    const indent = cleaned.length - cleaned.trimStart().length;
    parsedLines.push({ lineNumber: idx + 1, indent, text: trimmed });
  }

  if (parsedLines.length === 0) {
    throw new Error('Ô code đang trống. Hãy nhập lệnh hoặc chọn một đoạn code mẫu.');
  }

  const { nodes } = parseBlocks(parsedLines, 0, parsedLines[0].indent);
  const vars: Record<string, Val> = {};
  const motorState: MotorState = { left: 0, right: 0 };

  const pushMotorUpdate = (label: string) => {
    ctx.setMotorCommand({
      leftPwm: motorState.left,
      rightPwm: motorState.right,
      label,
      oledText: motorState.oledText,
    });
  };

  async function runNodes(list: AstNode[]): Promise<void> {
    for (const node of list) {
      if (ctx.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      ctx.onActiveLine(node.lineNumber);

      if (node.type === 'break') {
        throw new BreakSignal();
      }
      if (node.type === 'continue') {
        throw new ContinueSignal();
      }

      if (node.type === 'stmt') {
        const t = node.text.replace(/;$/, '');
        if (t.startsWith('from ') || t.startsWith('import ') || t === 'pass') {
          continue;
        }

        const callMatch = /^([a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)?)\((.*)\)$/.exec(t);
        if (!callMatch) {
          throw new Error(`Không hiểu cú pháp ở dòng ${node.lineNumber}: "${node.text}"`);
        }
        const fn = callMatch[1];
        const rawArgs = splitArgs(callMatch[2]);
        const args = rawArgs.map((a) => evaluateExpr(a, vars, ctx.getTelemetry, motorState));

        if (fn === 'print') {
          ctx.onLog(args.map((a) => String(a)).join(' '));
        } else if (fn === 'time.sleep' || fn === 'sleep') {
          const sec = Math.max(0.01, Math.min(30, Number(args[0] ?? 0.5)));
          await sleepAbortable(sec * 1000, ctx.signal);
        } else if (fn === 'robot.forward' || fn === 'forward') {
          const spd = clampPwm(Number(args[0] ?? 0.6));
          motorState.left = spd;
          motorState.right = spd;
          pushMotorUpdate(`Code: forward(${spd.toFixed(2)})`);
        } else if (fn === 'robot.backward' || fn === 'backward') {
          const spd = clampPwm(Number(args[0] ?? 0.6));
          motorState.left = -spd;
          motorState.right = -spd;
          pushMotorUpdate(`Code: backward(${spd.toFixed(2)})`);
        } else if (fn === 'robot.left' || fn === 'left') {
          const spd = clampPwm(Number(args[0] ?? 0.5));
          motorState.left = -spd;
          motorState.right = spd;
          pushMotorUpdate(`Code: left(${spd.toFixed(2)})`);
        } else if (fn === 'robot.right' || fn === 'right') {
          const spd = clampPwm(Number(args[0] ?? 0.5));
          motorState.left = spd;
          motorState.right = -spd;
          pushMotorUpdate(`Code: right(${spd.toFixed(2)})`);
        } else if (fn === 'robot.set_motors' || fn === 'set_motors' || fn === 'motors') {
          const l = clampPwm(Number(args[0] ?? 0));
          const r = clampPwm(Number(args[1] ?? 0));
          motorState.left = l;
          motorState.right = r;
          pushMotorUpdate(`Code: set_motors(${l.toFixed(2)}, ${r.toFixed(2)})`);
        } else if (fn === 'left_motor') {
          const l = clampPwm(Number(args[0] ?? 0));
          motorState.left = l;
          pushMotorUpdate(`Code: left_motor=${l.toFixed(2)}`);
        } else if (fn === 'right_motor') {
          const r = clampPwm(Number(args[0] ?? 0));
          motorState.right = r;
          pushMotorUpdate(`Code: right_motor=${r.toFixed(2)}`);
        } else if (fn === 'robot.stop' || fn === 'stop') {
          motorState.left = 0;
          motorState.right = 0;
          pushMotorUpdate('Code: stop()');
        } else if (fn === 'oled.text' || fn === 'robot.oled' || fn === 'set_oled') {
          motorState.oledText = String(args[0] ?? '').slice(0, 22);
          pushMotorUpdate(`OLED: ${motorState.oledText}`);
          ctx.onLog(`[OLED] ${motorState.oledText}`);
        } else {
          throw new Error(`Lệnh "${fn}()" ở dòng ${node.lineNumber} không tồn tại.`);
        }
        await sleepAbortable(16, ctx.signal);
      } else if (node.type === 'assign') {
        const m = /^([a-zA-Z_][\w.]*)\s*(\+=|-=|\*=|=)\s*(.+)$/.exec(node.text);
        if (!m) {
          throw new Error(`Phép gán không hợp lệ ở dòng ${node.lineNumber}: "${node.text}"`);
        }
        const target = m[1].trim();
        const op = m[2];
        const rhsVal = evaluateExpr(m[3].trim(), vars, ctx.getTelemetry, motorState);

        const applyOp = (curr: Val, next: Val): Val => {
          if (op === '=') return next;
          if (op === '+=') {
            return typeof curr === 'string' || typeof next === 'string'
              ? `${curr}${next}`
              : Number(curr) + Number(next);
          }
          if (op === '-=') return Number(curr) - Number(next);
          return Number(curr) * Number(next);
        };

        if (target === 'robot.left_motor.value' || target === 'left_motor.value') {
          motorState.left = clampPwm(Number(applyOp(motorState.left, rhsVal)));
          pushMotorUpdate(`Motor L=${motorState.left.toFixed(2)} R=${motorState.right.toFixed(2)}`);
          await sleepAbortable(16, ctx.signal);
        } else if (target === 'robot.right_motor.value' || target === 'right_motor.value') {
          motorState.right = clampPwm(Number(applyOp(motorState.right, rhsVal)));
          pushMotorUpdate(`Motor L=${motorState.left.toFixed(2)} R=${motorState.right.toFixed(2)}`);
          await sleepAbortable(16, ctx.signal);
        } else if (target.includes('.')) {
          throw new Error(`Thuộc tính "${target}" ở dòng ${node.lineNumber} không hợp lệ.`);
        } else {
          const prev = target in vars ? vars[target] : 0;
          vars[target] = applyOp(prev, rhsVal);
        }
      } else if (node.type === 'for') {
        const m = /^for\s+([a-zA-Z_]\w*)\s+in\s+range\((.+)\):$/.exec(node.text);
        if (!m) {
          throw new Error(
            `Cú pháp vòng lặp for không hợp lệ ở dòng ${node.lineNumber}. Ví dụ: for i in range(4):`
          );
        }
        const iterVar = m[1];
        const rangeArgs = splitArgs(m[2]).map((a) =>
          Number(evaluateExpr(a, vars, ctx.getTelemetry, motorState))
        );
        const start = rangeArgs.length >= 2 ? rangeArgs[0] : 0;
        const end = rangeArgs.length >= 2 ? rangeArgs[1] : rangeArgs[0];
        const step = rangeArgs.length >= 3 ? rangeArgs[2] : 1;
        if (step === 0) throw new Error(`Bước nhảy range() ở dòng ${node.lineNumber} phải khác 0.`);

        let safety = 0;
        for (let k = start; step > 0 ? k < end : k > end; k += step) {
          if (ctx.signal.aborted) throw new DOMException('Aborted', 'AbortError');
          if (++safety > 500) throw new Error('Vòng lặp vượt quá giới hạn an toàn 500 lần.');
          vars[iterVar] = k;
          try {
            await runNodes(node.body);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
      } else if (node.type === 'while') {
        const cond = node.text.slice(6, -1).trim();
        let iter = 0;
        while (Boolean(evaluateExpr(cond, vars, ctx.getTelemetry, motorState))) {
          if (ctx.signal.aborted) throw new DOMException('Aborted', 'AbortError');
          if (++iter > 3000) throw new Error('Vòng lặp while đã đạt giới hạn phiên chạy.');
          try {
            await runNodes(node.body);
          } catch (sig) {
            if (sig instanceof ContinueSignal) {
              await sleepAbortable(35, ctx.signal);
              continue;
            }
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
          await sleepAbortable(35, ctx.signal);
        }
      } else if (node.type === 'if') {
        const mainCond = node.text.slice(3, -1).trim();
        if (Boolean(evaluateExpr(mainCond, vars, ctx.getTelemetry, motorState))) {
          await runNodes(node.body);
        } else {
          let executed = false;
          for (const br of node.elifBranches ?? []) {
            ctx.onActiveLine(br.lineNumber);
            if (Boolean(evaluateExpr(br.cond, vars, ctx.getTelemetry, motorState))) {
              await runNodes(br.body);
              executed = true;
              break;
            }
          }
          if (!executed && node.elseBody) {
            await runNodes(node.elseBody);
          }
        }
      }
    }
  }

  try {
    await runNodes(nodes);
  } finally {
    ctx.onActiveLine(null);
  }
}
