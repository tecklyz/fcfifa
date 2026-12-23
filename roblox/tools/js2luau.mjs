// Turns the game's JavaScript modules into Luau, so the Roblox game plays by exactly the same rules.
// Every name a module shares with the others becomes Game.<name>. The helpers it needs are in src/shared/JS.luau.
import * as acorn from 'acorn';

const RESERVED = new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while continue Game JS NaN'.split(' '));
const COLON = new Set(
  'filter map forEach sort find findIndex some every push pop shift unshift splice reverse reduce flat flatMap fill join has get set add delete clear clone copy sub addScaledVector multiplyScalar multiply premultiply normalize length lengthSq distanceTo dot cross lerp slerp setScalar setFromUnitVectors setFromAxisAngle applyQuaternion applyAxisAngle setY setX setZ addVectors subVectors negate entries keys values rotateOnWorldAxis'.split(' '),
);
const DISPATCH = new Set(
  'slice concat indexOf includes at toString toFixed split toLowerCase toUpperCase trim charCodeAt charAt codePointAt padStart padEnd replace startsWith endsWith test match repeat localeCompare toLocaleString normalizeText'.split(' '),
);
const MATHS = { floor: 'math.floor', ceil: 'math.ceil', abs: 'math.abs', sin: 'math.sin', cos: 'math.cos', tan: 'math.tan', asin: 'math.asin', acos: 'math.acos', atan: 'math.atan', atan2: 'math.atan2', exp: 'math.exp', log: 'math.log', sqrt: 'math.sqrt', random: 'math.random', min: 'math.min', max: 'math.max', sign: 'math.sign', round: 'JS.round', hypot: 'JS.hypot', imul: 'JS.imul', trunc: 'JS.trunc', pow: 'math.pow' };
const GLOBAL_OBJ = new Set(['Object', 'Array', 'Number', 'String', 'JSON', 'Date', 'performance', 'localStorage', 'sessionStorage', 'document', 'window', 'navigator', 'location', 'console', 'Promise', 'Storage']);
const PREC = { or: 1, and: 2, cmp: 3, cat: 4, add: 5, mul: 6, un: 7, pow: 8, atom: 9 };

export function translate(src, name, exportsOf, { pick, constants = {} } = {}) {
  const comments = [];
  const ast = acorn.parse(src, { ecmaVersion: 2023, sourceType: 'module', onComment: comments });
  let ind = 0,
    out = [],
    tmp = 0,
    lastPos = 0,
    retMode = null;
  const imports = new Set(),
    exported = new Set(),
    used = new Set();
  const scopes = [];
  const emit = (s) => out.push('\t'.repeat(ind) + s);
  const T = () => '_t' + ++tmp;
  const safe = (n) => {
    n = n.replace(/\$/g, 'S_');
    return RESERVED.has(n) ? n + '_' : n;
  };
  const str = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\0/g, '\\0') + '"';
  const fail = (n, m) => {
    throw new Error(`${name}:${src.slice(0, n.start).split('\n').length} ${m || n.type}`);
  };
  const find = (n) => {
    for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(n)) return scopes[i].get(n);
    return null;
  };
  const declare = (n, type) => {
    const sc = scopes[scopes.length - 1];
    if (!sc.has(n)) sc.set(n, { lua: safe(n), type });
    else if (type) sc.get(n).type = type;
    return sc.get(n);
  };
  const ident = (n) => {
    const v = find(n);
    if (v) return v.lua;
    if (imports.has(n) || exported.has(n) || exportsOf.has(n)) {
      used.add(n);
      return 'Game.' + safe(n);
    }
    if (n === 'undefined') return 'nil';
    if (n === 'Infinity') return 'math.huge';
    if (n === 'NaN') return 'NaN';
    if (['parseInt', 'parseFloat', 'isNaN', 'isFinite', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'Number', 'String', 'Boolean', 'Array', 'structuredClone', 'innerWidth', 'innerHeight', 'matchMedia', 'Map', 'Set', 'Float32Array', 'Uint8Array', 'Error'].includes(n) || GLOBAL_OBJ.has(n)) return 'JS.' + n;
    used.add(n);
    return 'Game.' + safe(n);
  };
  // ---------- types, as far as they can be seen ----------
  const typeOf = (n) => {
    switch (n.type) {
      case 'Literal':
        return typeof n.value === 'string' ? 'str' : typeof n.value === 'number' ? 'num' : typeof n.value === 'boolean' ? 'bool' : null;
      case 'TemplateLiteral':
        return 'str';
      case 'BinaryExpression':
        if (['==', '===', '!=', '!==', '<', '>', '<=', '>=', 'in', 'instanceof'].includes(n.operator)) return 'bool';
        if (n.operator === '+') return typeOf(n.left) === 'str' || typeOf(n.right) === 'str' ? 'str' : typeOf(n.left) === 'num' && typeOf(n.right) === 'num' ? 'num' : 'numish';
        return 'num';
      case 'UnaryExpression':
        return n.operator === '!' ? 'bool' : n.operator === 'typeof' ? 'str' : 'num';
      case 'LogicalExpression': {
        const a = typeOf(n.left),
          b = typeOf(n.right);
        return a === b ? a : null;
      }
      case 'ConditionalExpression': {
        const a = typeOf(n.consequent),
          b = typeOf(n.alternate);
        return a === b ? a : null;
      }
      case 'CallExpression': {
        const c = n.callee;
        if (c.type === 'MemberExpression' && !c.computed) {
          if (c.object.name === 'Math') return 'num';
          if (['toFixed', 'join', 'toUpperCase', 'toLowerCase', 'padStart', 'trim', 'replace'].includes(c.property.name)) return 'str';
          if (['some', 'every', 'includes', 'has', 'startsWith', 'endsWith', 'isArray', 'isFinite', 'isInteger', 'test'].includes(c.property.name)) return 'bool';
          if (['charCodeAt', 'indexOf', 'findIndex', 'distanceTo'].includes(c.property.name)) return 'num';
        }
        if (c.type === 'Identifier' && ['dxz', 'clamp', 'lerp', 'smooth', 'rand', 'lerpAngle'].includes(c.name)) return 'num';
        if (c.type === 'Identifier' && c.name === 'String') return 'str';
        return null;
      }
      case 'Identifier': {
        const v = find(n.name);
        return v ? v.type : constants[n.name] || null;
      }
    }
    return null;
  };
  const pure = (n) =>
    !n ||
    n.type === 'Literal' ||
    n.type === 'Identifier' ||
    n.type === 'ThisExpression' ||
    (n.type === 'MemberExpression' && !n.optional && pure(n.object) && (!n.computed || pure(n.property))) ||
    (n.type === 'UnaryExpression' && pure(n.argument)) ||
    (n.type === 'BinaryExpression' && pure(n.left) && pure(n.right)) ||
    (n.type === 'LogicalExpression' && pure(n.left) && pure(n.right)) ||
    (n.type === 'ChainExpression' && pure(n.expression));
  const cheap = (n) => pure(n) && ['Literal', 'Identifier'].includes(n.type);
  // ---------- expressions: E(n) gives [code, precedence] ----------
  const P = (r, p) => (r[1] < p ? '(' + r[0] + ')' : r[0]);
  const X = (n, p = 0) => P(E(n), p);
  const truth = (n) => {
    // code that is true or false
    if (n.type === 'LogicalExpression' && n.operator !== '??') {
      const op = n.operator === '&&' ? 'and' : 'or',
        pr = PREC[op];
      return [P(truth(n.left), pr) + ` ${op} ` + P(truth(n.right), pr + 1), pr];
    }
    if (n.type === 'UnaryExpression' && n.operator === '!') return ['not ' + P(truth(n.argument), PREC.un), PREC.un];
    if (n.type === 'Literal' && typeof n.value === 'number') return [n.value ? 'true' : 'false', 9];
    return typeOf(n) === 'bool' ? E(n) : [`JS.t(${X(n)})`, 9];
  };
  const num = (n) => {
    // a number to compare: something that isn't there compares as false, as in JavaScript
    const t = typeOf(n);
    if (t === 'num' || t === 'str' || t === 'numish') return X(n, PREC.cat);
    return `(${X(n, PREC.or)} or NaN)`;
  };
  const fn = (body) => {
    const o = out,
      i = ind,
      rm = retMode;
    out = [];
    retMode = null;
    ind = i + 1;
    body();
    const r = out;
    out = o;
    ind = i;
    retMode = rm;
    return r.join('\n');
  };
  const iife = (body) => [`(function()\n${fn(body)}\n${'\t'.repeat(ind)}end)()`, 9];
  const args = (a) => {
    const i = a.findIndex((x) => x.type === 'SpreadElement');
    if (i < 0) return a.map((x) => X(x)).join(', ');
    if (i === a.length - 1) return [...a.slice(0, i).map((x) => X(x)), `JS.unpack(${X(a[i].argument)})`].join(', ');
    return `JS.unpack(${arr(a)})`;
  };
  const arr = (els) => {
    if (els.some((x) => x && x.type === 'SpreadElement')) {
      const parts = [];
      let cur = [];
      for (const e of els)
        if (e && e.type === 'SpreadElement') {
          if (cur.length) parts.push(arr(cur));
          cur = [];
          parts.push(X(e.argument));
        } else cur.push(e);
      if (cur.length) parts.push(arr(cur));
      return `JS.cat(${parts.join(', ')})`;
    }
    if (!els.length) return 'JS.arr({}, 0)';
    const v = els.map((x) => (x ? X(x) : 'nil'));
    // a call in the last place could give several values
    if (els[els.length - 1]?.type === 'CallExpression' && els.length > 1) v[v.length - 1] = '(' + v[v.length - 1] + ')';
    return `JS.arr({ [0] = ${v.join(', ')} }, ${els.length})`;
  };
  const isName = (s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s) && !RESERVED.has(s);
  const keyOf = (p) => {
    if (p.computed) return `[${X(p.key)}]`;
    const k = p.key.type === 'Identifier' ? p.key.name : p.key.value;
    if (typeof k === 'number' || /^\d+$/.test(k)) return `[${k}]`;
    return isName(k) ? k : `[${str(k)}]`;
  };
  const obj = (n) => {
    if (n.properties.some((p) => p.type === 'SpreadElement')) {
      const parts = [];
      let cur = [];
      const flush = () => {
        if (cur.length) parts.push(obj({ properties: cur }));
        cur = [];
      };
      for (const p of n.properties)
        if (p.type === 'SpreadElement') {
          flush();
          parts.push(X(p.argument));
        } else cur.push(p);
      flush();
      return `JS.Object.assign({}, ${parts.join(', ')})`;
    }
    if (!n.properties.length) return '{}';
    const ps = n.properties.map((p) => `${keyOf(p)} = ${X(p.value)}`),
      one = ps.join(', '),
      order = scopes.length <= 1 && n.properties.length > 1 && n.properties.every((p) => !p.computed);
    let body;
    if (one.length < 110 && !one.includes('\n')) body = `{ ${one} }`;
    else {
      const t = '\t'.repeat(ind + 1);
      ind++;
      body = `{\n${n.properties.map((p) => `${t}${keyOf(p)} = ${X(p.value)},`).join('\n')}\n${'\t'.repeat(ind - 1)}}`;
      ind--;
    }
    // the order of the keys matters for a few lists, and Luau tables don't keep it
    if (order)
      return `JS.ordered(${body}, { ${n.properties
        .map((p) => {
          const k = p.key.type === 'Identifier' ? p.key.name : p.key.value;
          return typeof k === 'number' || /^\d+$/.test(k) ? k : str(k);
        })
        .join(', ')} })`;
    return body;
  };
  const member = (n) => {
    if (n.object.type === 'Identifier' && n.object.name === 'Math' && !find('Math')) return { PI: 'math.pi', SQRT2: '1.4142135623730951', E: '2.718281828459045' }[n.property.name] || MATHS[n.property.name] || fail(n, 'Math.' + n.property.name);
    if (!n.computed && n.property.name === 'length') return `JS.len(${X(n.object)})`;
    const o = X(n.object, 9),
      base = ['ObjectExpression', 'ArrayExpression', 'Literal', 'TemplateLiteral'].includes(n.object.type) || (o[0] === '(' && n.object.type !== 'CallExpression') ? (o[0] === '(' ? o : `(${o})`) : o;
    if (!n.computed) return isName(n.property.name) ? `${base}.${n.property.name}` : `${base}[${str(n.property.name)}]`;
    if (typeOf(n.property) === 'str' || typeOf(n.property) === 'num') return `${base}[${X(n.property)}]`;
    return `${base}[JS.key(${X(n.property)})]`;
  };
  const call = (n) => {
    const c = n.callee;
    if (c.type === 'Super') fail(n);
    if (c.type === 'MemberExpression' && !c.computed) {
      const m = c.property.name;
      if (c.object.type === 'Identifier' && !find(c.object.name)) {
        if (c.object.name === 'Math') {
          if ((m === 'max' || m === 'min') && n.arguments.some((a) => a.type === 'SpreadElement')) return `JS.${m}(${args(n.arguments)})`;
          return `${MATHS[m] || fail(n, 'Math.' + m)}(${args(n.arguments)})`;
        }
        if (GLOBAL_OBJ.has(c.object.name)) return `JS.${c.object.name}.${m}(${args(n.arguments)})`;
      }
      if (DISPATCH.has(m)) return `JS.m.${safe(m)}(${[X(c.object), ...(n.arguments.length ? [args(n.arguments)] : [])].join(', ')})`;
      if (COLON.has(m)) {
        const o = X(c.object, 9);
        return `${/^[({"]/.test(o) || c.object.type === 'ArrayExpression' ? (o[0] === '(' ? o : `(${o})`) : o}:${m}(${args(n.arguments)})`;
      }
      return `${member(c)}(${args(n.arguments)})`;
    }
    const f = X(c, 9);
    return `${['ArrowFunctionExpression', 'FunctionExpression'].includes(c.type) ? `(${f})` : f}(${args(n.arguments)})`;
  };
  const chain = (n) => {
    // a?.b, a?.b(), a?.[0] … : stops at the first thing that isn't there
    const find1 = (x) => (x.optional ? x : x.type === 'MemberExpression' ? find1(x.object) : x.type === 'CallExpression' ? find1(x.callee) : null);
    const q = find1(n);
    if (!q) return X(n);
    const isCall = q.type === 'CallExpression',
      base = isCall ? q.callee : q.object,
      v = T();
    q.optional = false;
    const saved = isCall ? q.callee : q.object,
      ph = { type: 'Identifier', name: v, start: q.start, ph: true };
    const simple = pure(base);
    if (isCall && base.type === 'MemberExpression') {
      const r = `(if ${chain(base)} then ${chain(n)} else nil)`;
      q.optional = true;
      return r;
    }
    if (simple) {
      const b = X(base),
        r = `(if ${b} ~= nil then ${chain(n)} else nil)`;
      q.optional = true;
      return r;
    }
    if (isCall) q.callee = ph;
    else q.object = ph;
    scopes.push(new Map([[v, { lua: v }]]));
    const r = `JS.opt(${X(saved)}, function(${v})\n${'\t'.repeat(ind + 1)}return ${chain(n)}\n${'\t'.repeat(ind)}end)`;
    scopes.pop();
    if (isCall) q.callee = saved;
    else q.object = saved;
    q.optional = true;
    return r;
  };
  const func = (n) => {
    const names = [],
      pre = [];
    scopes.push(new Map());
    let rest = null;
    n.params.forEach((p) => {
      if (p.type === 'Identifier') {
        declare(p.name);
        names.push(safe(p.name));
      } else if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') {
        declare(p.left.name);
        names.push(safe(p.left.name));
        pre.push(() => emit(`if ${safe(p.left.name)} == nil then ${safe(p.left.name)} = ${X(p.right)} end`));
      } else if (p.type === 'RestElement') {
        declare(p.argument.name);
        rest = safe(p.argument.name);
      } else {
        const v = T();
        names.push(v);
        pre.push(() => pattern(p, v, true));
      }
    });
    if (rest) names.push('...');
    const body = fn(() => {
      if (rest) emit(`local ${rest} = JS.pack(...)`);
      pre.forEach((f) => f());
      if (n.body.type === 'BlockStatement') block(n.body.body);
      else retExpr(n.body);
    });
    scopes.pop();
    const one = body.trim();
    if (!one.includes('\n') && one.length < 90) return `(${names.join(', ')})${one ? ' ' + one + ' ' : ' '}end`;
    return `(${names.join(', ')})\n${body}\n${'\t'.repeat(ind)}end`;
  };
  function E(n) {
    switch (n.type) {
      case 'Literal':
        if (n.regex) return [`JS.regex(${str(n.regex.pattern)}, ${str(n.regex.flags)})`, 9];
        if (n.value === null) return ['nil', 9];
        if (typeof n.value === 'string') return [str(n.value), 9];
        return [typeof n.value === 'number' && /^0x/i.test(n.raw) ? n.raw : String(n.value).replace('+', ''), 9];
      case 'Identifier':
        return [ident(n.name), 9];
      case 'ThisExpression':
        return ['self', 9];
      case 'TemplateLiteral': {
        const p = [];
        n.quasis.forEach((q, i) => {
          if (q.value.cooked) p.push(str(q.value.cooked));
          if (n.expressions[i]) p.push(typeOf(n.expressions[i]) === 'str' ? X(n.expressions[i], PREC.cat + 1) : `JS.s(${X(n.expressions[i])})`);
        });
        return p.length ? [p.join(' .. '), p.length > 1 ? PREC.cat : 9] : ['""', 9];
      }
      case 'ArrayExpression':
        return [arr(n.elements), 9];
      case 'ObjectExpression':
        return [obj(n), 9];
      case 'MemberExpression':
        return [member(n), 9];
      case 'ChainExpression':
        return [chain(n.expression), 9];
      case 'CallExpression':
        return [call(n), 9];
      case 'NewExpression':
        return [`${X(n.callee)}.new(${args(n.arguments)})`, 9];
      case 'ArrowFunctionExpression':
      case 'FunctionExpression':
        return ['function' + func(n), 9];
      case 'ConditionalExpression':
        return [`(if ${P(truth(n.test), 0)} then ${X(n.consequent)} else ${X(n.alternate)})`, 9];
      case 'SequenceExpression':
        return iife(() => {
          n.expressions.slice(0, -1).forEach(exprStmt);
          retExpr(n.expressions[n.expressions.length - 1]);
        });
      case 'AssignmentExpression':
        return iife(() => retExpr(n));
      case 'UpdateExpression':
        return iife(() => {
          const t = X(n.argument);
          if (n.prefix) {
            emit(`${t} ${n.operator[0]}= 1`);
            emit(`return ${t}`);
          } else {
            emit(`local v = ${t}`);
            emit(`${t} ${n.operator[0]}= 1`);
            emit('return v');
          }
        });
      case 'UnaryExpression':
        switch (n.operator) {
          case '!':
            return ['not ' + P(truth(n.argument), PREC.un), PREC.un];
          case '-':
            return ['-' + P(E(n.argument), PREC.un + (n.argument.type === 'UnaryExpression' ? 1 : 0)), PREC.un];
          case '+':
            return [`JS.num(${X(n.argument)})`, 9];
          case 'typeof':
            return [n.argument.type === 'Identifier' && !find(n.argument.name) ? `JS.typeof(${ident(n.argument.name)})` : `JS.typeof(${X(n.argument)})`, 9];
          case 'void':
            return ['nil', 9];
          case '~':
            return [`JS.bnot(${X(n.argument)})`, 9];
          case 'delete':
            return iife(() => exprStmt(n));
        }
        return fail(n, n.operator);
      case 'BinaryExpression': {
        const o = n.operator;
        if (o === '+') {
          if (typeOf(n) === 'str') {
            const s = (x) => (typeOf(x) === 'str' ? X(x, PREC.cat) : `JS.s(${X(x)})`);
            return [`${s(n.left)} .. ${s(n.right)}`, PREC.cat];
          }
          return [`${boolNum(n.left, PREC.add)} + ${boolNum(n.right, PREC.add + 1)}`, PREC.add];
        }
        if (o === '-') return [`${boolNum(n.left, PREC.add)} - ${boolNum(n.right, PREC.add + 1)}`, PREC.add];
        if (o === '*' || o === '/') return [`${boolNum(n.left, PREC.mul)} ${o} ${boolNum(n.right, PREC.mul + 1)}`, PREC.mul];
        if (o === '%') return [`math.fmod(${X(n.left)}, ${X(n.right)})`, 9];
        if (o === '**') return [`${X(n.left, PREC.pow + 1)} ^ ${X(n.right, PREC.pow)}`, PREC.pow];
        if (o === '===' || o === '==') return [`${X(n.left, PREC.cat)} == ${X(n.right, PREC.cat)}`, PREC.cmp];
        if (o === '!==' || o === '!=') return [`${X(n.left, PREC.cat)} ~= ${X(n.right, PREC.cat)}`, PREC.cmp];
        if (['<', '>', '<=', '>='].includes(o)) return [`${num(n.left)} ${o} ${num(n.right)}`, PREC.cmp];
        if (o === 'in') return [`${X(n.right, 9)}[${X(n.left)}] ~= nil`, PREC.cmp];
        const bit = { '|': 'bor', '&': 'band', '^': 'bxor', '>>>': 'ushr', '>>': 'shr', '<<': 'shl' }[o];
        if (bit) return [`JS.${bit}(${X(n.left)}, ${X(n.right)})`, 9];
        return fail(n, o);
      }
      case 'LogicalExpression': {
        const a = n.left,
          b = n.right,
          same = typeOf(n) === 'bool';
        if (same) return truth(n);
        const ok = pure(a);
        if (n.operator === '??') return ok ? [`(if ${X(a, PREC.cat)} ~= nil then ${X(a)} else ${X(b)})`, 9] : [`JS.nn(${X(a)}, function() return ${X(b)} end)`, 9];
        if (n.operator === '||') {
          if (typeOf(a) === 'bool') return [`${X(a, PREC.or)} or ${X(b, PREC.and)}`, PREC.or];
          if (cheap(b) || (b.type === 'ObjectExpression' && !b.properties.length) || (b.type === 'ArrayExpression' && !b.elements.length)) return [`JS.or_(${X(a)}, ${X(b)})`, 9];
          return ok ? [`(if ${P(truth(a), 0)} then ${X(a)} else ${X(b)})`, 9] : [`JS.orf(${X(a)}, function() return ${X(b)} end)`, 9];
        }
        if (typeOf(a) === 'bool') return [`${P(truth(a), PREC.and)} and ${X(b, PREC.cmp)}`, PREC.and];
        return ok ? [`(if ${P(truth(a), 0)} then ${X(b)} else ${X(a)})`, 9] : [`JS.andf(${X(a)}, function() return ${X(b)} end)`, 9];
      }
    }
    return fail(n);
  }
  const boolNum = (n, p) => (typeOf(n) === 'bool' ? `(if ${P(truth(n), 0)} then 1 else 0)` : X(n, p));
  // ---------- statements ----------
  function target(n) {
    if (n.type === 'Identifier') return ident(n.name);
    return member(n);
  }
  function assign(l, r) {
    if (l.type === 'ArrayPattern' || l.type === 'ObjectPattern') {
      const v = T();
      emit(`local ${v} = ${r}`);
      return pattern(l, v, false);
    }
    if (l.type === 'MemberExpression' && !l.computed && l.property.name === 'length') return emit(`JS.setLen(${X(l.object)}, ${r})`);
    if (l.type === 'MemberExpression' && l.computed && typeOf(l.property) !== 'str') return emit(`JS.put(${X(l.object)}, ${X(l.property)}, ${r})`);
    emit(`${target(l)} = ${r}`);
  }
  function pattern(p, v, decl) {
    const set = (t, val, def) => {
      if (t.type === 'ArrayPattern' || t.type === 'ObjectPattern') {
        const w = T();
        emit(`local ${w} = ${val}`);
        if (def) emit(`if ${w} == nil then ${w} = ${X(def)} end`);
        return pattern(t, w, decl);
      }
      let nm;
      if (decl && t.type === 'Identifier') {
        const known = scopes[scopes.length - 1].get(t.name),
          isTop = !find(t.name) && exported.has(t.name);
        if (isTop) emit(`${(nm = 'Game.' + safe(t.name))} = ${val}`);
        else if (known && known.fwd) emit(`${(nm = known.lua)} = ${val}`);
        else {
          nm = declare(t.name).lua;
          emit(`local ${nm} = ${val}`);
        }
      } else {
        assign(t, val);
        nm = target(t);
      }
      if (def) emit(`if ${nm} == nil then ${nm} = ${X(def)} end`);
    };
    if (p.type === 'ArrayPattern')
      p.elements.forEach((e, i) => {
        if (!e) return;
        if (e.type === 'RestElement') return set(e.argument, `JS.m.slice(${v}, ${i})`);
        if (e.type === 'AssignmentPattern') set(e.left, `${v}[${i}]`, e.right);
        else set(e, `${v}[${i}]`);
      });
    else
      p.properties.forEach((q) => {
        if (q.type === 'RestElement') fail(q);
        const k = q.computed ? `[${X(q.key)}]` : isName(q.key.name) ? '.' + q.key.name : `[${str(q.key.name ?? q.key.value)}]`;
        if (q.value.type === 'AssignmentPattern') set(q.value.left, v + k, q.value.right);
        else set(q.value, v + k);
      });
  }
  function retExpr(n) {
    const give = (c) => emit(retMode === 'try' ? `return true, ${c}` : `return ${c}`);
    if (n.type === 'AssignmentExpression') {
      exprStmt(n);
      return give(n.left.type.endsWith('Pattern') ? 'nil' : X(n.left));
    }
    if (n.type === 'UnaryExpression' && (n.operator === 'delete' || n.operator === 'void')) return exprStmt(n);
    give(X(n));
  }
  function exprStmt(n) {
    switch (n.type) {
      case 'AssignmentExpression': {
        const o = n.operator;
        if (o === '=') {
          if (n.right.type === 'AssignmentExpression') {
            exprStmt(n.right);
            return assign(n.left, X(n.right.left));
          }
          return assign(n.left, X(n.right));
        }
        if (o === '||=' || o === '&&=' || o === '??=') {
          const t = X(n.left);
          emit(`if ${o === '||=' ? 'not JS.t(' + t + ')' : o === '&&=' ? 'JS.t(' + t + ')' : t + ' == nil'} then`);
          ind++;
          assign(n.left, X(n.right));
          ind--;
          return emit('end');
        }
        const op = o.slice(0, -1);
        if (op === '+' && (typeOf(n.right) === 'str' || typeOf(n.left) === 'str')) return emit(`${target(n.left)} ..= ${typeOf(n.right) === 'str' ? X(n.right) : `JS.s(${X(n.right)})`}`);
        if ('+-*/'.includes(op)) return emit(`${target(n.left)} ${o} ${boolNum(n.right, 0)}`);
        return assign(n.left, X({ type: 'BinaryExpression', operator: op, left: n.left, right: n.right, start: n.start }));
      }
      case 'UpdateExpression':
        return emit(`${target(n.argument)} ${n.operator[0]}= 1`);
      case 'UnaryExpression':
        if (n.operator === 'delete') return emit(`${target(n.argument)} = nil`);
        return exprStmt(n.argument);
      case 'SequenceExpression':
        return n.expressions.forEach(exprStmt);
      case 'LogicalExpression':
        emit(`if ${n.operator === '&&' ? P(truth(n.left), 0) : n.operator === '||' ? 'not ' + P(truth(n.left), PREC.un) : X(n.left) + ' == nil'} then`);
        ind++;
        exprStmt(n.right);
        ind--;
        return emit('end');
      case 'ConditionalExpression':
        emit(`if ${P(truth(n.test), 0)} then`);
        ind++;
        exprStmt(n.consequent);
        ind--;
        emit('else');
        ind++;
        exprStmt(n.alternate);
        ind--;
        return emit('end');
      case 'ChainExpression':
      case 'CallExpression': {
        const c = X(n);
        if (n.type === 'CallExpression' && !/^[("]/.test(c)) return emit(c);
        return emit(`local _ = ${c}`);
      }
      case 'Literal':
      case 'Identifier':
        return;
      default:
        return emit(`local _ = ${X(n)}`);
    }
  }
  const names = (p, l = []) => {
    if (!p) return l;
    if (p.type === 'Identifier') l.push(p.name);
    else if (p.type === 'ArrayPattern') p.elements.forEach((e) => names(e, l));
    else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.value || q.argument, l));
    else if (p.type === 'AssignmentPattern') names(p.left, l);
    else if (p.type === 'RestElement') names(p.argument, l);
    return l;
  };
  const isFn = (n) => n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression');
  const has = (n, test) => {
    if (!n || typeof n !== 'object') return false;
    if (Array.isArray(n)) return n.some((x) => has(x, test));
    if (n.type && test(n)) return true;
    return Object.keys(n).some((k) => k !== 'type' && typeof n[k] === 'object' && has(n[k], test));
  };
  function declVar(s) {
    for (const d of s.declarations) {
      if (d.id.type !== 'Identifier') {
        if (d.init && pure(d.init) && d.init.type === 'Identifier') pattern(d.id, X(d.init), true);
        else {
          const v = T();
          emit(`local ${v} = ${X(d.init)}`);
          pattern(d.id, v, true);
        }
        continue;
      }
      const nm = d.id.name,
        known = scopes[scopes.length - 1].get(nm),
        ty = d.init && s.kind === 'const' ? typeOf(d.init) : null;
      if (!known && exported.has(nm) && scopes.length === 1) {
        if (d.init) emit(isFn(d.init) ? `Game.${safe(nm)} = ${X(d.init)}` : `Game.${safe(nm)} = ${X(d.init)}`);
        continue;
      }
      if (known && known.fwd) {
        if (d.init) emit(`${known.lua} = ${X(d.init)}`);
        else if (scopes.length > 1) emit(`${known.lua} = nil`);
        known.type = ty;
        continue;
      }
      const init = d.init ? X(d.init) : null;
      const v = declare(nm, ty);
      emit(`local ${v.lua}${init !== null ? ' = ' + init : ''}`);
    }
  }
  const flushComments = (pos) => {
    while (comments.length && comments[0].end <= pos) {
      const c = comments.shift();
      if (c.start < lastPos) continue;
      for (const l of c.value.split('\n')) {
        const t = l.replace(/^\s*\*?\s?/, '').replace(/-{6,}/g, '-----').trim();
        if (t) emit('-- ' + t);
      }
    }
  };
  function block(list, top) {
    if (!top) {
      const hoist = list.some((s) => s.type === 'FunctionDeclaration' || (s.type === 'VariableDeclaration' && s.declarations.some((d) => isFn(d.init))));
      if (hoist) {
        const l = [];
        for (const s of list) {
          if (s.type === 'FunctionDeclaration') l.push(s.id.name);
          if (s.type === 'VariableDeclaration') s.declarations.forEach((d) => names(d.id, l));
        }
        const sc = scopes[scopes.length - 1];
        const fresh = l.filter((n) => !sc.has(n));
        for (const n of fresh) sc.set(n, { lua: safe(n), fwd: true });
        if (fresh.length) emit('local ' + fresh.map(safe).join(', '));
        for (const s of list)
          if (s.type === 'FunctionDeclaration') {
            flushComments(s.start);
            emit(`${ident(s.id.name)} = function${func(s)}`);
          }
      }
    }
    list.forEach((s, i) => {
      if (s.type === 'FunctionDeclaration') return;
      stmt(s, i === list.length - 1);
    });
  }
  const body = (s) => {
    ind++;
    scopes.push(new Map());
    if (s.type === 'BlockStatement') block(s.body);
    else stmt(s, true);
    scopes.pop();
    ind--;
  };
  function stmt(s, last) {
    flushComments(s.start);
    switch (s.type) {
      case 'EmptyStatement':
        return;
      case 'VariableDeclaration':
        return declVar(s);
      case 'ExpressionStatement':
        return exprStmt(s.expression);
      case 'BlockStatement':
        emit('do');
        body(s);
        return emit('end');
      case 'IfStatement': {
        let n = s,
          k = 'if';
        while (n) {
          emit(`${k} ${P(truth(n.test), 0)} then`);
          body(n.consequent);
          if (!n.alternate) break;
          if (n.alternate.type === 'IfStatement') {
            n = n.alternate;
            k = 'elseif';
          } else {
            emit('else');
            body(n.alternate);
            break;
          }
        }
        return emit('end');
      }
      case 'ReturnStatement': {
        if (!last) emit('do');
        if (!last) ind++;
        if (s.argument) retExpr(s.argument);
        else emit(retMode === 'try' ? 'return true' : 'return');
        if (!last) ind--;
        if (!last) emit('end');
        return;
      }
      case 'BreakStatement':
        if (s.label) fail(s, 'label');
        return emit('break');
      case 'ContinueStatement':
        if (s.label) fail(s, 'label');
        return emit('continue');
      case 'ThrowStatement':
        return emit(`error(${X(s.argument)})`);
      case 'WhileStatement':
        emit(`while ${P(truth(s.test), 0)} do`);
        body(s.body);
        return emit('end');
      case 'DoWhileStatement':
        emit('repeat');
        body(s.body);
        return emit(`until not ${P(truth(s.test), PREC.un)}`);
      case 'ForOfStatement': {
        const L = X(s.right);
        scopes.push(new Map());
        const id = s.left.type === 'VariableDeclaration' ? s.left.declarations[0].id : s.left;
        let v;
        if (id.type === 'Identifier') v = declare(id.name).lua;
        else v = T();
        emit(`for _, ${v} in JS.each(${L}) do`);
        ind++;
        if (id.type !== 'Identifier') pattern(id, v, true);
        ind--;
        body(s.body);
        scopes.pop();
        return emit('end');
      }
      case 'ForInStatement': {
        const L = X(s.right);
        scopes.push(new Map());
        const v = declare(s.left.declarations[0].id.name, null).lua;
        emit(`for _, ${v} in JS.each(JS.Object.keys(${L})) do`);
        body(s.body);
        scopes.pop();
        return emit('end');
      }
      case 'ForStatement': {
        scopes.push(new Map());
        const d = s.init && s.init.type === 'VariableDeclaration' && s.init.declarations.length === 1 ? s.init.declarations[0] : null,
          t = s.test,
          u = s.update;
        if (
          d &&
          d.id.type === 'Identifier' &&
          t &&
          t.type === 'BinaryExpression' &&
          (t.operator === '<' || t.operator === '<=') &&
          t.left.name === d.id.name &&
          (pure(t.right) || t.right.type === 'MemberExpression') &&
          u &&
          u.type === 'UpdateExpression' &&
          u.operator === '++' &&
          u.argument.name === d.id.name &&
          !has(s.body, (n) => (n.type === 'AssignmentExpression' && (n.left.name === d.id.name || (t.right.type === 'Identifier' && n.left.name === t.right.name))) || (n.type === 'UpdateExpression' && n.argument.name === d.id.name))
        ) {
          const from = X(d.init),
            v = declare(d.id.name, 'num').lua,
            to = t.right.type === 'Literal' ? String(t.right.value - (t.operator === '<' ? 1 : 0)) : X(t.right, PREC.add) + (t.operator === '<' ? ' - 1' : '');
          emit(`for ${v} = ${from}, ${to} do`);
          body(s.body);
          scopes.pop();
          return emit('end');
        }
        emit('do');
        ind++;
        if (s.init) s.init.type === 'VariableDeclaration' ? declVar(s.init) : exprStmt(s.init);
        const f = T();
        if (u) emit(`local ${f} = false`);
        emit('while true do');
        ind++;
        if (u) {
          emit(`if ${f} then`);
          ind++;
          exprStmt(u);
          ind--;
          emit('end');
          emit(`${f} = true`);
        }
        if (t) emit(`if not ${P(truth(t), PREC.un)} then break end`);
        ind--;
        body(s.body);
        emit('end');
        ind--;
        scopes.pop();
        return emit('end');
      }
      case 'TryStatement': {
        const cross = has(s.block, (n) => n.type === 'BreakStatement' || n.type === 'ContinueStatement'),
          ret = has(s.block, (n) => n.type === 'ReturnStatement');
        if (cross) fail(s, 'break in try');
        const k = tmp++;
        emit(`local ok${k}, done${k}, val${k} = pcall(function()`);
        const rm = retMode;
        retMode = 'try';
        body(s.block);
        retMode = rm;
        // (a function always gives something back, so done is false when nothing was returned)
        emit('end)');
        if (s.handler && s.handler.body.body.length) {
          emit(`if not ok${k} then`);
          ind++;
          if (s.handler.param) {
            scopes.push(new Map());
            emit(`local ${declare(s.handler.param.name).lua} = { message = done${k} }`);
          }
          ind--;
          body(s.handler.body);
          if (s.handler.param) scopes.pop();
          emit('end');
        }
        if (ret) emit(`if ok${k} and done${k} then return ${rm === 'try' ? 'true, ' : ''}val${k} end`);
        return;
      }
    }
    fail(s);
  }
  // ---------- the module ----------
  const top = [];
  for (const n of ast.body) {
    if (n.type === 'ImportDeclaration') {
      for (const s of n.specifiers) imports.add(s.local.name);
      lastPos = n.end;
    } else if (n.type === 'ExportNamedDeclaration') {
      if (n.declaration) {
        top.push(n.declaration);
        if (n.declaration.id) exported.add(n.declaration.id.name);
        else n.declaration.declarations.forEach((d) => names(d.id).forEach((x) => exported.add(x)));
      } else n.specifiers.forEach((s) => exported.add(s.local.name));
    } else top.push(n);
  }
  let list = top;
  if (pick) {
    list = [];
    for (const n of top) {
      if (n.type === 'FunctionDeclaration' && pick.includes(n.id.name)) list.push(n);
      if (n.type === 'VariableDeclaration') {
        const ds = n.declarations.filter((d) => names(d.id).some((x) => pick.includes(x)));
        if (ds.length) list.push({ ...n, declarations: ds });
      }
    }
    pick.forEach((x) => exported.add(x));
  }
  scopes.push(new Map());
  const priv = [];
  for (const n of list) {
    if (n.type === 'FunctionDeclaration' && !exported.has(n.id.name)) priv.push(n.id.name);
    if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => names(d.id).forEach((x) => !exported.has(x) && priv.push(x)));
  }
  const big = priv.length > 150;
  for (const p of priv) scopes[0].set(p, { lua: big ? 'My.' + safe(p) : safe(p), fwd: true });
  ind = 1;
  if (big) emit('local My = {}');
  else for (let i = 0; i < priv.length; i += 12) emit('local ' + priv.slice(i, i + 12).map(safe).join(', '));
  const defs = [];
  for (const n of list)
    if (n.type === 'FunctionDeclaration') {
      if (!pick) flushComments(n.start);
      const nm = ident(n.id.name),
        f = func(n);
      emit(nm.includes('.') || true ? `${nm} = function${f}` : '');
      emit('');
      defs.push(n.id.name);
    }
  emit('-- runs once, after every module has its functions');
  emit('return function()');
  ind++;
  for (const n of list) if (n.type !== 'FunctionDeclaration') {
    if (pick) lastPos = 1e9;
    stmt(n, false);
  }
  ind--;
  emit('end');
  return {
    code: `-- Made from src/${name} by roblox/tools/build.mjs. Change it there, or here if you no longer rebuild from the website's code.\nlocal JS = require(script.Parent.Parent.JS)\nlocal NaN = 0 / 0\nreturn function(Game)\n${out.join('\n')}\nend\n`,
    used,
    exported,
  };
}
