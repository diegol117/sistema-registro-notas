'use strict';

/* ============================================================
   UTILIDADES COMPARTIDAS
   ============================================================ */



const $ = (id) => document.getElementById(id);
const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function showToast(msg, type = 'success') {
  const toast = $('toast');
  $('toast-message').textContent = msg;
  $('toast-icon').textContent = type === 'success' ? '✔' : type === 'error' ? '✖' : 'ℹ';
  $('toast-icon').className = type === 'success' ? 'text-emerald-400'
    : type === 'error' ? 'text-rose-400' : 'text-indigo-400';
  toast.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
  }, 3000);
}

function notifyEditor(msg, type = 'info', ms = 4500) {
  const div = document.createElement('div');
  div.className = `notif ${type}`;
  div.textContent = msg;
  $('notifications').appendChild(div);
  setTimeout(() => div.remove(), ms);
}

function isEmpty(v) {
  if (v === null || v === undefined) return true;
  const s = String(v).trim();
  return s === '' || s.toLowerCase() === 'nan';
}
function toNumber(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (s === '' || s.toLowerCase() === 'nan') return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function coerceInputValue(str) {
  if (str === null || str === undefined) return '';
  const s = String(str);
  if (s.trim() === '') return '';
  if (/^-?\d+$/.test(s.trim())) return parseInt(s, 10);
  const n = Number(s.replace(',', '.'));
  if (Number.isFinite(n)) return n;
  return s;
}
function cellToString(v) {
  if (v === null || v === undefined) return '';
  return String(v);
}
function formatearCelda(v) {
  if (isEmpty(v)) return '';
  const n = toNumber(v);
  if (n === null) return String(v).trim();
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/* ============================================================
   TEMA
   ============================================================ */
function updateThemeUI(isDark) {
  const sunIcon  = $('icon-sun');
  const moonIcon = $('icon-moon');
  const label    = $('theme-label');
  if (isDark) {
    sunIcon.classList.remove('hidden');
    moonIcon.classList.add('hidden');
    label.textContent = 'Modo Claro';
  } else {
    sunIcon.classList.add('hidden');
    moonIcon.classList.remove('hidden');
    label.textContent = 'Modo Oscuro';
  }
}

function initTheme() {
  let prefersDark = true;
  try {
    const saved = localStorage.getItem('planilla-theme');
    if (saved === 'light') prefersDark = false;
    else if (saved === 'dark') prefersDark = true;
  } catch (_) { /* sandbox sin storage */ }
  document.documentElement.classList.toggle('dark', prefersDark);
  updateThemeUI(prefersDark);
}

function toggleTheme() {
  const htmlEl = document.documentElement;
  const isDark = htmlEl.classList.toggle('dark');
  updateThemeUI(isDark);
  try {
    localStorage.setItem('planilla-theme', isDark ? 'dark' : 'light');
  } catch (_) { /* sandbox sin storage */ }
}

/* ============================================================
   ESTADO · PLANILLA INTERACTIVA
   ============================================================ */

const appState = {

  course: { name: 'Elementos Discretos I - Sección 01', max: 20, pass: 9.5 },
  evaluations: [
    { id: 'e1', name: 'Eval 1', weight: 5, scale: 20 }, // <--- Cambiar aquí
    { id: 'e2', name: 'Eval 2', weight: 5, scale: 20 }, // <--- Cambiar aquí
    { id: 'e3', name: 'Eval 3', weight: 5, scale: 20 }, // <--- Cambiar aquí
    { id: 'e4', name: 'Eval 4', weight: 5, scale: 20 }, // <--- Cambiar aquí
  ],
  students: [
    { id: 's1', cedula: '28123456', name: 'María González',  grades: { e1: 18, e2: 16, e3: 15, e4: 17 } },
    { id: 's2', cedula: '27987654', name: 'José Rodríguez',  grades: { e1: 12, e2: 14, e3: 13, e4: 10 } },
    { id: 's3', cedula: '28555111', name: 'Ana Martínez',    grades: { e1: 20, e2: 19, e3: 18, e4: 20 } },
    { id: 's4', cedula: '29222333', name: 'Carlos Pérez',    grades: { e1: 8,  e2: 9,  e3: 11, e4: 7  } },
  ],
};
let currentPage = 0;
const ROWS_PER_PAGE = 5;
/* ============================================================
   ESTADO · EDITOR DE REGISTROS
   ============================================================ */
const editorState = {
  workbook: null,
  sheet: null,
  sheetName: '',
  fileHandle: null,
  filename: '',
  headers: [],
  rows: [],
  colCedulaIdx: -1,
  headerRowIdx: 0,
  sheetStartRow: 0,
  sheetStartCol: 0,
  currentIndex: 0,
  modifications: new Map(),
  layout: null,
  metaRowCount: 0,   // ← filas "Escala/Peso" detectadas
  metaScales: {},    // ← { [colIdx]: scale }
  metaWeights: {},   // ← { [colIdx]: weight }
};

/* ============================================================
   TABLA INTERACTIVA · RENDERIZADO
   ============================================================ */
function computeFinal(student) {
  let weightedSum = 0;
  let weightSum = 0;
  for (const ev of appState.evaluations) {
    const weight = Number(ev.weight) || 0;
    weightSum += weight; // Se suma SIEMPRE el peso, igual que en Excel

    const g = student.grades[ev.id];
    if (g === undefined || g === null || g === '') continue; // Si está vacía, suma 0 puntos

    const num = Number(g);
    if (!Number.isFinite(num)) continue;

    const scale = Number(ev.scale) || appState.course.max || 20;
    weightedSum += (num / scale) * weight;
  }
  if (weightSum === 0) return 0;
  return (weightedSum / weightSum) * appState.course.max;
}
function roundDef(n) { return Math.round(n); } // Definitiva → entero
function computeEstado(note) {
  const pass = Number(appState.course.pass) || 9.5;
  if (note >= pass)    return 'Aprobado';
  if (note >= NC_FLOOR) return 'Reprobado';
  return 'NC';
}
function renderTable() {
  renderHead();
  renderBody();
  renderFoot();
  updateFormulasPanel();
  updateWeightBadge();
  $('sheet-title-preview').textContent = appState.course.name || 'Sin título';
}

function renderHead() {
  const head = $('table-head');
  head.innerHTML = '';

  const thBase = 'px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700';

  // FILA 1: Encabezados principales
  const tr1 = document.createElement('tr');

  // Ajustamos el ancho de la columna Número
  ['Número', 'ESTUDIANTE'].forEach((h, i) => {
    const th = document.createElement('th');
    th.textContent = h;
    th.className = thBase + (i === 0 ? ' text-center w-12 min-w-[3rem]' : ' text-left min-w-[150px]');
    tr1.appendChild(th);
  });

  appState.evaluations.forEach((ev, idx) => {
    const th = document.createElement('th');
    th.className = thBase + ' text-center min-w-[100px] relative group';

    const span = document.createElement('span');
    span.contentEditable = 'true';
    span.textContent = ev.name;
    span.className = 'outline-none focus:bg-indigo-100 dark:focus:bg-indigo-950 px-1 rounded uppercase';
    span.addEventListener('input', () => {
      ev.name = span.textContent || '';
      updateFormulasPanel();
    });
    th.appendChild(span);

    // BOTÓN X: Siempre visible
    const btnX = document.createElement('button');
    btnX.innerHTML = '×';
    btnX.className = 'absolute right-2 top-1/2 -translate-y-1/2 text-rose-500/40 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 rounded-full w-6 h-6 flex items-center justify-center transition-all duration-200 font-bold text-lg cursor-pointer z-10';
    btnX.title = 'Eliminar esta evaluación';

    btnX.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (appState.evaluations.length <= 1) {
        showToast('Debe haber al menos una evaluación.', 'error');
        return;
      }
      removeEvaluation(idx);
    };
    th.appendChild(btnX);

    tr1.appendChild(th);
  });

  // Cambiamos NOTA FINAL por ACUMULADO
  ['ACUMULADO', 'DEFINITIVA', 'ESTADO'].forEach(h => {
    const th = document.createElement('th');
    th.textContent = h;
    th.className = thBase + ' text-center min-w-[90px]';
    tr1.appendChild(th);
  });
  head.appendChild(tr1);

  // FILA 2: Pesos (Tema Morado / Índigo)
  const tr2 = document.createElement('tr');
  tr2.className = 'bg-indigo-50/30 dark:bg-indigo-950/20 border-b-2 border-slate-300 dark:border-slate-600';

  const thW = document.createElement('th');
  thW.colSpan = 2;
  thW.innerHTML = '<div class="flex items-center justify-between px-3 py-1 text-[15px] font-bold text-indigo-600 dark:text-indigo-400"><span>Ponderación (pts)</span><span class="bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 px-1.5 rounded"></span></div>';
  thW.className = 'border-r border-indigo-200/50 dark:border-indigo-900/50';
  tr2.appendChild(thW);

  appState.evaluations.forEach(ev => {
    const td = document.createElement('td');
    td.className = 'py-1.5 px-2 text-center text-xs font-mono border-r border-indigo-200/50 dark:border-indigo-900/50';
    const input = document.createElement('input');
    input.type = 'number';
    input.step = '0.5';
    input.min = '0';
    input.value = ev.weight;
    input.className = 'w-16 mx-auto block text-center font-bold text-indigo-900 dark:text-indigo-200 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-lg py-1 px-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/50';
    input.addEventListener('input', () => {
      ev.weight = parseFloat(input.value) || 0;
      recalculateAll();
    });
    td.appendChild(input);
    tr2.appendChild(td);
  });

  const tdFinalW = document.createElement('td');
  tdFinalW.id = 'param-total-weight';
  tdFinalW.className = 'py-1.5 px-2 text-center text-xs font-mono border-r border-indigo-200/50 dark:border-indigo-900/50 font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-100/50 dark:bg-indigo-900/30';
  tr2.appendChild(tdFinalW);

  const tdMinAp = document.createElement('td');
  tdMinAp.colSpan = 2;
  tdMinAp.className = 'py-1.5 px-2 text-right text-[11px] font-medium text-indigo-700 dark:text-indigo-300 border-indigo-200/50 dark:border-indigo-900/50 bg-indigo-100/50 dark:bg-indigo-900/30';
  tdMinAp.innerHTML = '<span class="mr-2">Mín. Aprob:</span> <span id="param-pass-display" class="font-bold text-indigo-600 dark:text-indigo-400 text-sm">10</span>';
  tr2.appendChild(tdMinAp);

  head.appendChild(tr2);
}
function renderBody() {
  const tbody = $('table-body');
  tbody.innerHTML = '';

  const start = currentPage * ROWS_PER_PAGE;
  const end = start + ROWS_PER_PAGE;
  const visible = appState.students.slice(start, end);

  visible.forEach((s, idx) => {
    const tr = document.createElement('tr');
    tr.dataset.rowId = s.id;
    tr.className = 'hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-200 dark:border-slate-800';

    // ID (001, 002...) - Cuadrado más pequeño
    const tdNum = document.createElement('td');
    tdNum.textContent = String(start + idx + 1).padStart(3, '0');
    tdNum.className = 'px-1 py-3 text-center text-[10px] font-mono text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800 w-12 min-w-[3rem]';
    tr.appendChild(tdNum);

    // Estudiante (Cédula y Nombre)
    const tdName = document.createElement('td');
    tdName.className = 'px-4 py-3 text-left border-r border-slate-200 dark:border-slate-800';
    tdName.innerHTML = `
      <div class="font-bold text-sm text-slate-800 dark:text-slate-100">${escapeHtml(s.name)}</div>
      <div class="text-[10px] font-mono text-slate-500">${escapeHtml(s.cedula)}</div>
    `;
    tr.appendChild(tdName);

    // Inputs de Notas
    appState.evaluations.forEach(ev => {
      const td = document.createElement('td');
      td.className = 'px-2 py-2 text-center border-r border-slate-200 dark:border-slate-800';

      const input = document.createElement('input');
      input.type = 'text';
      input.value = s.grades[ev.id] ?? '';
      input.className = 'w-14 mx-auto block text-center font-bold text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/50';

      input.addEventListener('input', () => {
        const raw = input.value.trim();
        const val = raw === '' ? '' : (Number(raw) || raw);
        s.grades[ev.id] = val;
        syncGradeToEditor(s, ev.id, val);
        updateComputedCells();
        renderFoot();
      });
      td.appendChild(input);
      tr.appendChild(td);
    });

    // Acumulado
    const tdFinal = document.createElement('td');
    tdFinal.dataset.finalFor = s.id;
    tdFinal.className = 'px-3 py-3 text-center text-sm font-bold text-indigo-600 dark:text-indigo-400 border-r border-slate-200 dark:border-slate-800';
    tr.appendChild(tdFinal);

    // Definitiva
    const tdDef = document.createElement('td');
    tdDef.dataset.defFor = s.id;
    tdDef.className = 'px-3 py-3 text-center text-sm font-bold border-r border-slate-200 dark:border-slate-800';
    tr.appendChild(tdDef);

    // Estado
    const tdEstado = document.createElement('td');
    tdEstado.dataset.estadoFor = s.id;
    tdEstado.className = 'px-3 py-3 text-center text-xs font-semibold';
    tr.appendChild(tdEstado);

    tbody.appendChild(tr);
  });

  updateComputedCells();
  updatePagination();
}
function updateComputedCells() {
  appState.students.forEach(s => {
    const row = document.querySelector(`tr[data-row-id="${s.id}"]`);
    if (!row) return;

    const f = computeFinal(s);   // ← ¡IMPORTANTE! declara f primero
    const d = roundDef(f);       // Definitiva entera
    const estado = computeEstado(d);
    const isAprob  = estado === 'Aprobado';
    const isReprob = estado === 'Reprobado';

    const finalEl = row.querySelector(`[data-final-for="${s.id}"]`);
    if (finalEl) finalEl.textContent = f.toFixed(2);

    const defEl = row.querySelector(`[data-def-for="${s.id}"]`);
    if (defEl) {
      defEl.textContent = String(d);            // entero, sin decimales
      defEl.className = 'px-3 py-2 text-center text-xs font-mono font-bold ' +
        (isAprob  ? 'text-emerald-600 dark:text-emerald-400'
       : isReprob ? 'text-amber-600 dark:text-amber-400'
       :            'text-rose-600 dark:text-rose-400');
    }

    const estadoEl = row.querySelector(`[data-estado-for="${s.id}"]`);
    if (estadoEl) {
      if (isAprob) {
        estadoEl.innerHTML = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">● Aprobado</span>';
      } else if (isReprob) {
        estadoEl.innerHTML = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-bold">● Reprobado</span>';
      } else {
        estadoEl.innerHTML = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">● NC</span>';
      }
    }
  });
}
function renderFoot() {
  const tfoot = $('table-foot');
  tfoot.innerHTML = '';

  // --- FILA 1: PROMEDIO DEL GRUPO ---
  const trAvg = document.createElement('tr');
  trAvg.className = 'bg-slate-100/50 dark:bg-slate-800/50 border-t-2 border-slate-300 dark:border-slate-600';

  const tdLabelAvg = document.createElement('td');
  tdLabelAvg.colSpan = 2;
  tdLabelAvg.textContent = 'PROMEDIO DEL GRUPO';
  tdLabelAvg.className = 'px-4 py-2 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider';
  trAvg.appendChild(tdLabelAvg);

  appState.evaluations.forEach(ev => {
    const td = document.createElement('td');
    const vals = appState.students.map(s => Number(s.grades[ev.id])).filter(Number.isFinite);
    td.textContent = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : '—';
    td.className = 'px-3 py-2 text-center font-bold text-slate-700 dark:text-slate-300 text-sm';
    trAvg.appendChild(td);
  });

  const finals = appState.students.map(s => computeFinal(s));
  const promFinal = finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : 0;

  const tdF = document.createElement('td');
  tdF.textContent = promFinal.toFixed(2);
  tdF.className = 'px-3 py-2 text-center font-bold text-indigo-600 dark:text-indigo-400 text-sm';
  trAvg.appendChild(tdF);

  const tdD = document.createElement('td');
  tdD.textContent = String(roundDef(promFinal));
  tdD.className = 'px-3 py-2 text-center font-bold text-slate-700 dark:text-slate-300 text-sm';
  trAvg.appendChild(tdD);

  const aprobados = finals.filter(f => computeEstado(roundDef(f)) === 'Aprobado').length;
  const tdA = document.createElement('td');
  tdA.textContent = `${aprobados}/${finals.length} Aprob.`;
  tdA.className = 'px-3 py-2 text-center font-bold text-emerald-600 dark:text-emerald-400 text-xs';
  trAvg.appendChild(tdA);

  tfoot.appendChild(trAvg);

  // --- FILA 2: NOTA MÁXIMA ---
  const trMax = document.createElement('tr');
  trMax.className = 'bg-slate-50 dark:bg-slate-900/80';

  const tdLabelMax = document.createElement('td');
  tdLabelMax.colSpan = 2;
  tdLabelMax.textContent = 'NOTA MÁXIMA';
  tdLabelMax.className = 'px-4 py-2 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider';
  trMax.appendChild(tdLabelMax);

  appState.evaluations.forEach(ev => {
    const td = document.createElement('td');
    const vals = appState.students.map(s => Number(s.grades[ev.id])).filter(Number.isFinite);
    td.textContent = vals.length ? Math.max(...vals) : '—';
    td.className = 'px-3 py-2 text-center font-bold text-slate-700 dark:text-slate-300 text-sm';
    trMax.appendChild(td);
  });

  const maxFinal = finals.length ? Math.max(...finals) : 0;
  const tdMF = document.createElement('td');
  tdMF.textContent = maxFinal.toFixed(2);
  tdMF.className = 'px-3 py-2 text-center font-bold text-indigo-600 dark:text-indigo-400 text-sm';
  trMax.appendChild(tdMF);

  const tdMD = document.createElement('td');
  tdMD.textContent = String(roundDef(maxFinal));
  tdMD.className = 'px-3 py-2 text-center font-bold text-slate-700 dark:text-slate-300 text-sm';
  trMax.appendChild(tdMD);

  const reprobados = finals.length - aprobados;
  const tdR = document.createElement('td');
  tdR.textContent = `${reprobados} Reprob.`;
  tdR.className = 'px-3 py-2 text-center font-bold text-rose-600 dark:text-rose-400 text-xs';
  trMax.appendChild(tdR);

  tfoot.appendChild(trMax);
}
function updateWeightBadge() {
  const total = appState.evaluations.reduce((s, ev) => s + (Number(ev.weight) || 0), 0);
  const max = Number(appState.course.max) || 20;
  const ok = Math.abs(total - max) < 0.01; // Verifica si suma exactamente el máximo (ej. 20)

  const badge = $('weight-badge');

  if (ok) {
    // ESTADO VERDE: Ponderación exacta
    badge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
      <span class="text-emerald-700 dark:text-emerald-400">Ponderación exacta: ${total} / ${max} pts</span>`;
    badge.className = 'flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition shrink-0 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
  } else {
    // ESTADO NARANJA: Faltan o sobran puntos
    badge.innerHTML = `<span class="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
      <span class="text-amber-700 dark:text-amber-400">Atención: Pesos suman ${total} / ${max} pts</span>`;
    badge.className = 'flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition shrink-0 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
  }
}
function colLetter(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function updateFormulasPanel() {
  const nEvals = appState.evaluations.length;
  const firstEvalCol = 4;
  const lastEvalCol  = 3 + nEvals;
  const finalCol  = lastEvalCol + 1;
  const defCol    = finalCol + 1;
  const estadoCol = defCol + 1;
  const metaCol   = estadoCol + 2;

  $('fx-final-cell').textContent  = colLetter(finalCol)  + '4';
  $('fx-round-cell').textContent  = colLetter(defCol)    + '4';
  $('fx-status-cell').textContent = colLetter(estadoCol) + '4';

  const evalRange  = `${colLetter(firstEvalCol)}4:${colLetter(lastEvalCol)}4`;
  const scaleRange = `${colLetter(firstEvalCol)}$2:${colLetter(lastEvalCol)}$2`;
  const weightRange= `${colLetter(firstEvalCol)}$3:${colLetter(lastEvalCol)}$3`;
  const maxCell  = `${colLetter(metaCol + 1)}$1`;
  const passCell = `${colLetter(metaCol + 1)}$2`;

  $('fx-final-code').textContent =
    `=ROUND(SUMPRODUCT(${evalRange}/${scaleRange},${weightRange})*${maxCell}/SUM(${weightRange}),2)`;
  $('fx-round-code').textContent =
    `=ROUND(${colLetter(finalCol)}4,0)`;             // ← entero
  $('fx-status-code').textContent =
    `=IF(${colLetter(defCol)}4>=${passCell},"Aprobado",IF(${colLetter(defCol)}4>=${NC_FLOOR},"Reprobado","NC"))`;
}

/* ============================================================
   ACCIONES · PLANILLA
   ============================================================ */
function updateCourseMeta() {
  appState.course.name = $('course-name').value;
  $('sheet-title-preview').textContent = appState.course.name;
}
function recalculateAll() {
  appState.course.max = Number($('course-max').value) || 20;
  appState.course.pass = Number($('course-pass').value) || 10;

  // Forzar que la escala de todas las evaluaciones sea igual a la Nota Máxima del Curso
  appState.evaluations.forEach(ev => {
    ev.scale = appState.course.max;
  });

  updateComputedCells();
  renderFoot();
  updateFormulasPanel();
  updateWeightBadge();
}
function addEvaluation() {
  $('modal-eval-name').value = '';
  $('modal-eval-weight').value = '';
  $('modal-eval').classList.remove('hidden');
  $('modal-eval-name').focus();
}

function confirmAddEval() {
  const name = $('modal-eval-name').value.trim();
  const weight = parseFloat($('modal-eval-weight').value) || 0;
  if (!name) {
    alert('Por favor, ingresa un nombre para la evaluación.');
    return;
  }
  appState.evaluations.push({
    id: 'e' + Date.now(),
    name: name,
    weight: weight,
    scale: appState.course.max
  });
  $('modal-eval').classList.add('hidden');
  renderTable();
  showToast('Evaluación agregada');
}
function removeEvaluation(idx) {
  if (appState.evaluations.length <= 1) {
    showToast('Debe haber al menos una evaluación.', 'error');
    return;
  }
  const evName = appState.evaluations[idx].name;
  appState.evaluations.splice(idx, 1);
  renderTable();
  showToast(`Evaluación "${evName}" eliminada`);
}
// Permitir presionar "Enter" en los inputs del modal
document.addEventListener('DOMContentLoaded', () => {
  const weightInput = $('modal-eval-weight');
  const nameInput = $('modal-eval-name');
  if (weightInput) weightInput.addEventListener('keydown', e => { if(e.key === 'Enter') confirmAddEval(); });
  if (nameInput) nameInput.addEventListener('keydown', e => { if(e.key === 'Enter') weightInput.focus(); });
});
function addStudent() {
  const grades = {};
  appState.evaluations.forEach(ev => { grades[ev.id] = ''; });
  appState.students.push({ id: 's' + Date.now(), cedula: '', name: 'Nuevo estudiante', grades });
  renderTable();
}
function clearGrades() {
  if (!confirm('¿Vaciar todas las notas? Se conservarán estudiantes y evaluaciones.')) return;
  appState.students.forEach(s => {
    appState.evaluations.forEach(ev => { s.grades[ev.id] = ''; });
  });
  renderTable();
  showToast('Notas vaciadas · Modo plantilla');
}
function resetExample() {
  if (!confirm('¿Restaurar los datos de ejemplo?')) return;
  currentPage = 0;
  editorState.layout = null;
  editorState.metaRowCount = 0;
  editorState.metaScales = {};
  editorState.metaWeights = {};

  appState.course = { name: 'Elementos Discretos I - Sección 01', max: 20, pass: 9.5 };
  appState.evaluations = [
    { id: 'e1', name: 'Eval 1', weight: 5, scale: 20 },
    { id: 'e2', name: 'Eval 2', weight: 5, scale: 20 },
    { id: 'e3', name: 'Eval 3', weight: 5, scale: 20 },
    { id: 'e4', name: 'Eval 4', weight: 5, scale: 20 },
  ];
  appState.students = [
    { id: 's1', cedula: '28123456', name: 'María González',  grades: { e1: 18, e2: 16, e3: 15, e4: 17 } },
    { id: 's2', cedula: '27987654', name: 'José Rodríguez',  grades: { e1: 12, e2: 14, e3: 13, e4: 10 } },
    { id: 's3', cedula: '28555111', name: 'Ana Martínez',    grades: { e1: 20, e2: 19, e3: 18, e4: 20 } },
    { id: 's4', cedula: '29222333', name: 'Carlos Pérez',    grades: { e1: 8,  e2: 9,  e3: 11, e4: 7  } },
  ];

  $('course-name').value = appState.course.name;
  $('course-max').value = appState.course.max;
  $('course-pass').value = appState.course.pass;

  renderTable();
  showToast('Datos de ejemplo restaurados');
}
/* ============================================================
   INTEGRACIÓN EDITOR XLSX → TABLA INTERACTIVA
   ============================================================ */
const EVAL_HEADER_RE = /^(q\d+|t\d+|p\d+|eval|tarea|pry|quiz|taller|parcial|proyecto|examen)/i;
const NOTA_REP_RE = /^(nota\b|rep\b)/i; // Solo se usan si el checkbox está activo
const NC_FLOOR = 4.00;
function isMetadataColumn(h) {
  const n = normalizeHeader(h).replace(/:\s*$/, '');
  return /^(nota\s*m[aá]x(ima)?(\s*permitida)?|nota\s*aprob(atoria)?|m[ií]n(ima)?\s*aprob(atoria)?|asignatura|materia|curso|profesor|docente|periodo|per[ií]odo|secci[oó]n)$/.test(n);
}

function isComputedColumn(h) {
  const n = normalizeHeader(h).replace(/:\s*$/, '');
  if (isMetadataColumn(n)) return true;
  return /^(total|acumulado|definitiva|def|final|estado|promedio|observaci[oó]n|obs|nota final|nota definitiva)$/.test(n);
}
function extractMaxFromImportedColumn(headers, rows) {
  const maxColIdx = headers.findIndex(h => {
    const n = normalizeHeader(h).replace(/:\s*$/, '');
    return /^(nota\s*m[aá]x(ima)?(\s*permitida)?|m[aá]x(ima)?)$/.test(n);
  });
  if (maxColIdx < 0) return null;

  for (const r of rows) {
    const val = toNumber(r[maxColIdx]);
    if (val !== null && val > 0) return val;
  }
  return null;
}
function isNonDataColumn(h) {
  const n = normalizeHeader(h);
  return /^(id|#|n[°º]?|num|numero|número|nro|no)$/.test(n);
}

function buildLayoutFromHeaders() {
  const headers = editorState.headers;
  const cIdx = editorState.colCedulaIdx;
  const nameIdx = [];
  const apellidoIdx = [];
  let fullNameIdx = -1;

  headers.forEach((h, i) => {
    if (i === cIdx) return;
    const n = normalizeHeader(h);
    if (!n) return;

    if (n.includes('nombre') && n.includes('apellido')) {
      fullNameIdx = i;
    } else if (n === 'estudiante' || n === 'alumno' || n === 'alumna' || n.includes('nombre completo') || n.includes('nombres y apellidos') || n.includes('apellidos y nombres')) {
      fullNameIdx = i;
    } else if (n.includes('nombre')) {
      nameIdx.push(i);
    } else if (n.includes('apellido')) {
      apellidoIdx.push(i);
    }
  });

  const exclude = new Set([cIdx]);
  nameIdx.forEach(i => exclude.add(i));
  apellidoIdx.forEach(i => exclude.add(i));
  if (fullNameIdx >= 0) exclude.add(fullNameIdx);

  const gradeCols = [];
  headers.forEach((h, i) => {
    if (exclude.has(i)) return;
    const n = normalizeHeader(h);
    if (!n) return;
    if (isComputedColumn(h) || isNonDataColumn(h)) return;

    // Incluye evaluaciones normales y también NOTA/REP
    if (EVAL_HEADER_RE.test(n) || NOTA_REP_RE.test(n)) {
      gradeCols.push(i);
    }
  });

  return { cedulaIdx: cIdx, nameIdx, apellidoIdx, fullNameIdx, gradeCols };
}
function findEvalWeight(scoreHeader) {
  const n = normalizeHeader(scoreHeader).replace(/\s+/g, '');
  if (!n) return null;
  const target = 'n' + n;
  const idx = editorState.headers.findIndex(h =>
    normalizeHeader(h).replace(/\s+/g, '') === target
  );
  if (idx < 0) return null;
  for (const r of editorState.rows) {
    const v = toNumber(r[idx]);
    if (v !== null) return v;
  }
  return null;
}
function populateFromEditor() {
  if (!editorState.rows.length) return;
  const L = buildLayoutFromHeaders();
  const headers = editorState.headers;
  const rows = editorState.rows;

  // 1. Detectar si la hoja tiene columnas NOTA y REP
  const hasNota = headers.some(h => normalizeHeader(h) === 'nota');
  const hasRep = headers.some(h => normalizeHeader(h) === 'rep');
  const isSpecialFormat = hasNota && hasRep;

  let evaluations = [];
  let evalColIdx = {};

  if (isSpecialFormat) {
    // Excluir NOTA y REP de las columnas generales para que no aparezcan
    L.gradeCols = L.gradeCols.filter(idx => {
      const n = normalizeHeader(headers[idx]);
      return n !== 'nota' && n !== 'rep';
    });

    // Crear la estructura por defecto solicitada
    const reqEvals = [
      { name: 'Parcial 1', weight: 4 },
      { name: 'Parcial 2', weight: 4 },
      { name: 'Parcial 3', weight: 4 },
      { name: 'Quiz 1', weight: 3 },
      { name: 'Quiz 2', weight: 3 },
      { name: 'Quiz 3', weight: 3 }
    ];

    evaluations = reqEvals.map((req, k) => {
      // Buscar si por casualidad el Excel ya trae una columna con ese nombre para mapear sus notas
      const colIdx = headers.findIndex(h => normalizeHeader(h) === normalizeHeader(req.name));
      const id = 'x' + k;
      if (colIdx >= 0) evalColIdx[id] = colIdx;

      return {
        id: id,
        name: req.name,
        weight: req.weight,
        scale: Number(appState.course.max) || 20
      };
    });

  } else {
    // Lógica normal si NO tiene NOTA y REP
    evaluations = L.gradeCols.map((colIdx, k) => {
      const scoreHeader   = String(headers[colIdx]).trim();
      const n = normalizeHeader(scoreHeader);
      const isNotaRep = NOTA_REP_RE.test(n);

      const scaleFromMeta = editorState.metaScales?.[colIdx];
      const weightFromMeta = editorState.metaWeights?.[colIdx];

      const finalWeight = isNotaRep ? 20 : (weightFromMeta !== undefined ? weightFromMeta : findEvalWeight(scoreHeader));

      return {
        id: 'x' + k,
        name: scoreHeader || ('Eval ' + (k + 1)),
        weight: finalWeight,
        scale:  scaleFromMeta  !== undefined ? scaleFromMeta : (Number(appState.course.max) || 20),
      };
    });

    evaluations.forEach((ev, k) => { evalColIdx[ev.id] = L.gradeCols[k]; });
  }

  if (evaluations.length === 0) {
    notifyEditor(
      'No se detectaron columnas de evaluación válidas.',
      'warning', 7000
    );
  }

  // Repartir el peso restante (solo si no es el formato especial, ya que ese ya tiene pesos fijos)
  if (!isSpecialFormat) {
    const explicitTotal = evaluations.reduce((s, ev) => s + (ev.weight ?? 0), 0);
    const withoutWeight = evaluations.filter(ev => ev.weight === null);
    if (withoutWeight.length > 0) {
      const remaining = Math.max(0, 100 - explicitTotal);
      const share = Math.round((remaining / withoutWeight.length) * 100) / 100;
      let acc = 0;
      withoutWeight.forEach((ev, i) => {
        if (i === withoutWeight.length - 1) {
          ev.weight = Math.round((remaining - acc) * 100) / 100;
        } else {
          ev.weight = share;
          acc += share;
        }
      });
    }
  }

  const students = [];
  const rowToStudent = [];
  const studentToRow = [];

  rows.forEach((r, ri) => {
    const cedula = cellToString(r[L.cedulaIdx]).trim();

    let name = '';
    if (L.fullNameIdx >= 0) {
      name = cellToString(r[L.fullNameIdx]).trim();
    }
    if (!name && (L.nameIdx.length > 0 || L.apellidoIdx.length > 0)) {
      name = [...L.nameIdx, ...L.apellidoIdx]
        .map(i => cellToString(r[i]).trim())
        .filter(Boolean)
        .join(' ');
    }

    const col0 = cellToString(r[0]).trim();
    if (/^(asignatura|materia|curso|profesor|docente)\s*:/i.test(col0)) {
      rowToStudent.push(-1);
      return;
    }

    if (!cedula && !name) { rowToStudent.push(-1); return; }
    if (!name)             { rowToStudent.push(-1); return; }
    if (/^total\b/i.test(name) || /^total\b/i.test(cedula)) {
      rowToStudent.push(-1);
      return;
    }

    if (/^(asignatura|materia|nota\s*m[aá]x|nota\s*aprob|m[aá]x(ima)?|m[ií]n(ima)?)\b/i.test(cedula)) {
      rowToStudent.push(-1);
      return;
    }

    const grades = {};
    evaluations.forEach(ev => {
      const colIdx = evalColIdx[ev.id];
      // Si la columna existe en el Excel, lee la nota, si no, lo deja vacío
      if (colIdx !== undefined) {
        const num = toNumber(r[colIdx]);
        grades[ev.id] = num === null ? '' : num;
      } else {
        grades[ev.id] = '';
      }
    });

    const sIdx = students.length;
    students.push({
      id: 's' + sIdx,
      cedula,
      name: name || ('Estudiante ' + (sIdx + 1)),
      grades,
    });
    rowToStudent.push(sIdx);
    studentToRow[sIdx] = ri;
  });

  appState.evaluations = evaluations;
  appState.students = students;
  currentPage = 0;

  const info = extraerInfoArchivo(editorState.filename);
  if (info.Materia && info.Materia !== 'Materia Académica') {
    appState.course.name = `${info.Materia} — ${info.Seccion}`;
    const cn = $('course-name');
    if (cn) cn.value = appState.course.name;
  }

  editorState.layout = { ...L, rowToStudent, studentToRow, evalColIdx };

  renderTable();
  updateWeightBadge(); // Asegura que el badge muestre 21/20 (o la suma correspondiente) inmediatamente
}
function applyEditorRowToAppState(ri) {
  const layout = editorState.layout;
  if (!layout) return;
  const sIdx = layout.rowToStudent[ri];
  if (sIdx === undefined || sIdx < 0) return;
  const student = appState.students[sIdx];
  if (!student) return;
  const row = editorState.rows[ri];

  const ced = cellToString(row[layout.cedulaIdx]).trim();
  student.cedula = ced;

  if (layout.fullNameIdx >= 0) {
    const v = cellToString(row[layout.fullNameIdx]).trim();
    if (v) student.name = v;
  } else {
    const parts = [...layout.nameIdx, ...layout.apellidoIdx]
      .map(i => cellToString(row[i]).trim())
      .filter(Boolean);
    if (parts.length) student.name = parts.join(' ');
  }

  Object.keys(layout.evalColIdx).forEach(evalId => {
    const num = toNumber(row[layout.evalColIdx[evalId]]);
    student.grades[evalId] = num === null ? '' : num;
  });

  renderTable();
}

function syncGradeToEditor(student, evalId, value) {
  if (!editorState.layout) return;
  const sIdx = appState.students.indexOf(student);
  if (sIdx < 0) return;
  const ri = editorState.layout.studentToRow[sIdx];
  if (ri === undefined || ri < 0) return;
  const colIdx = editorState.layout.evalColIdx[evalId];
  if (colIdx === undefined) return;
  editorState.rows[ri][colIdx] = value;
  editorState.modifications.set(`${ri}:${colIdx}`, value);
}

function updatePagination() {
  const container = $('pagination-controls');
  const btnPrev = $('btn-prev-page');
  const btnNext = $('btn-next-page');
  const label = $('pagination-label');

  if (!container) return;

  const total = appState.students.length;
  const totalPages = Math.ceil(total / ROWS_PER_PAGE);

  if (total <= ROWS_PER_PAGE) {
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');

  const start = currentPage * ROWS_PER_PAGE + 1;
  const end = Math.min((currentPage + 1) * ROWS_PER_PAGE, total);

  label.textContent = `${start} - ${end} de ${total}`;

  btnPrev.disabled = currentPage === 0;
  btnNext.disabled = currentPage >= totalPages - 1;
}

function nextPage() {
  const totalPages = Math.ceil(appState.students.length / ROWS_PER_PAGE);
  if (currentPage < totalPages - 1) {
    currentPage++;
    renderBody();
  }
}

function prevPage() {
  if (currentPage > 0) {
    currentPage--;
    renderBody();
  }
}
/* ============================================================
   EXPORTAR A XLSX (ExcelJS con fórmulas reales)
   ============================================================ */
async function exportToExcel() {
  try {
    recalculateAll(); // Forzar cálculo antes de exportar

    const wb = new ExcelJS.Workbook();
    wb.calcProperties.fullCalcOnLoad = true;

    const ws = wb.addWorksheet('Calificaciones', {
      views: [{ state: 'frozen', xSplit: 3, ySplit: 3 }],
    });

    const nEvals = appState.evaluations.length;
    const firstEvalCol = 4;
    const lastEvalCol = 3 + nEvals;
    const finalCol = lastEvalCol + 1;
    const defCol = finalCol + 1;
    const estadoCol = defCol + 1;
    const metaCol = estadoCol + 2;

    // --- 1. METADATOS (Ocultos a la derecha) ---
    ws.getCell(1, metaCol).value = 'Nota Máxima:';
    ws.getCell(1, metaCol + 1).value = appState.course.max;
    ws.getCell(2, metaCol).value = 'Nota Aprobatoria:';
    ws.getCell(2, metaCol + 1).value = appState.course.pass;
    ws.getCell(metaCol, 1).value = 'Asignatura:';
    ws.getCell(metaCol, 2).value = appState.course.name;

    // --- 2. ENCABEZADOS (Fila 1) ---
    ws.getCell(1, 1).value = 'Nº';
    ws.getCell(1, 2).value = 'Cédula';
    ws.getCell(1, 3).value = 'Estudiante';
    appState.evaluations.forEach((ev, i) => {
      ws.getCell(1, firstEvalCol + i).value = ev.name;
    });
    ws.getCell(1, finalCol).value = 'Acumulado';
    ws.getCell(1, defCol).value = 'Definitiva';
    ws.getCell(1, estadoCol).value = 'Estado';

    // --- 3. FILA 2: ESCALA (Oculta visualmente pero necesaria para fórmulas) ---
    ws.getCell(2, 1).value = 'Nota Máxima Permitida';
    ws.mergeCells(2, 1, 2, 3);
    appState.evaluations.forEach((ev, i) => {
      ws.getCell(2, firstEvalCol + i).value = Number(ev.scale) || appState.course.max;
    });

    // --- 4. FILA 3: PESOS ---
    ws.getCell(3, 1).value = 'Ponderación (pts)';
    ws.mergeCells(3, 1, 3, 3);
    appState.evaluations.forEach((ev, i) => {
      ws.getCell(3, firstEvalCol + i).value = Number(ev.weight) || 0;
    });

    // --- 5. FILAS DE ESTUDIANTES ---
    appState.students.forEach((s, i) => {
      const row = 4 + i;
      ws.getCell(row, 1).value = i + 1;
      ws.getCell(row, 2).value = s.cedula;
      ws.getCell(row, 3).value = s.name;

      appState.evaluations.forEach((ev, j) => {
        const v = s.grades[ev.id];
        ws.getCell(row, firstEvalCol + j).value = (v === '' || v === undefined || v === null) ? null : Number(v);
      });

      // Fórmulas
      const evalRange = `${colLetter(firstEvalCol)}${row}:${colLetter(lastEvalCol)}${row}`;
      const scaleRange = `${colLetter(firstEvalCol)}$2:${colLetter(lastEvalCol)}$2`;
      const weightRange = `${colLetter(firstEvalCol)}$3:${colLetter(lastEvalCol)}$3`;
      const maxCell = `${colLetter(metaCol + 1)}$1`;
      const passCell = `${colLetter(metaCol + 1)}$2`;
      const finalCell = `${colLetter(finalCol)}${row}`;
      const defCell = `${colLetter(defCol)}${row}`;

      ws.getCell(row, finalCol).value = {
        formula: `IFERROR(ROUND(SUMPRODUCT(${evalRange}/${scaleRange},${weightRange})*${maxCell}/SUM(${weightRange}),2),0)`,
      };
      ws.getCell(row, defCol).value = {
        formula: `ROUND(${finalCell},0)`,
      };
      ws.getCell(row, estadoCol).value = {
        formula: `IF(${defCell}>=${passCell},"Aprobado",IF(${defCell}>=${NC_FLOOR},"Reprobado","NC"))`,
      };
    });

    // --- 6. ESTILOS MODERNOS ---
    const primaryColor = 'FF1E293B'; // Slate 800
    const lightBg = 'FFF8FAFC';      // Slate 50
    const borderLight = { style: 'thin', color: { argb: 'FFE2E8F0' } };
    const borderMedium = { style: 'medium', color: { argb: 'FFCBD5E1' } };

    // Estilos de encabezado (Filas 1, 2, 3)
    [1, 2, 3].forEach(r => {
      ws.getRow(r).height = r === 1 ? 30 : 22;
      ws.getRow(r).eachCell(c => {
        c.font = { name: 'Segoe UI', size: r === 1 ? 11 : 10, bold: true, color: { argb: r === 1 ? 'FFFFFFFF' : 'FF334155' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r === 1 ? primaryColor : 'FFF1F5F9' } };
        c.alignment = { horizontal: r === 1 ? 'center' : 'right', vertical: 'middle' };
        c.border = r === 1
          ? { top: borderMedium, left: borderLight, right: borderLight, bottom: borderMedium }
          : { top: borderLight, left: borderLight, right: borderLight, bottom: r === 3 ? borderMedium : borderLight };
      });
    });
    // Alinear los textos de la columna 3 en los encabezados
    ws.getCell(1, 3).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getCell(2, 1).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getCell(3, 1).alignment = { horizontal: 'left', vertical: 'middle' };

    // Estilos de las filas de estudiantes
    const startStudentRow = 4;
    const endStudentRow = startStudentRow + appState.students.length - 1;

    for (let r = startStudentRow; r <= endStudentRow; r++) {
      ws.getRow(r).height = 22;
      const isEven = r % 2 === 0;

      ws.getRow(r).eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
        cell.border = { top: borderLight, bottom: borderLight, left: borderLight, right: borderLight };

        // Color cebra
        let bgColor = isEven ? 'FFFFFFFF' : lightBg;

        // Resaltar columnas calculadas
        if (colNumber === finalCol || colNumber === defCol || colNumber === estadoCol) {
          bgColor = isEven ? 'FFF8FAFC' : 'FFF1F5F9';
        }

        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };

        // Alineaciones
        if (colNumber === 1) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.font = { name: 'Segoe UI', size: 9, color: { argb: 'FF64748B' } }; // Número pequeño
        } else if (colNumber === 2) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.numFmt = '@';
        } else if (colNumber === 3) {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        } else if (colNumber >= firstEvalCol && colNumber <= lastEvalCol) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.numFmt = '0';
        } else if (colNumber === finalCol) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.numFmt = '0.00';
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF4F46E5' } }; // Indigo
        } else if (colNumber === defCol) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.numFmt = '0';
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        } else if (colNumber === estadoCol) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.font = { name: 'Segoe UI', size: 9, bold: true };
        }
      });
    }

    // --- 7. FORMATO CONDICIONAL (Estado) ---
    if (endStudentRow >= startStudentRow) {
      ws.addConditionalFormatting({
        ref: `${colLetter(estadoCol)}${startStudentRow}:${colLetter(estadoCol)}${endStudentRow}`,
        rules: [
          {
            type: 'cellIs', operator: 'equal', formulae: ['"Aprobado"'],
            style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFDCFCE7' } }, font: { color: { argb: 'FF166534' } } }
          },
          {
            type: 'cellIs', operator: 'equal', formulae: ['"Reprobado"'],
            style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFEF3C7' } }, font: { color: { argb: 'FF92400E' } } }
          },
          {
            type: 'cellIs', operator: 'equal', formulae: ['"NC"'],
            style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFEE2E2' } }, font: { color: { argb: 'FF991B1B' } } }
          }
        ]
      });
    }

    // --- 8. FILAS DE RESUMEN (Promedio y Máxima) ---
    const summaryStartRow = endStudentRow + 2;

    // Fila Promedio
    ws.getCell(summaryStartRow, 3).value = 'PROMEDIO DEL GRUPO';
    for (let c = firstEvalCol; c <= defCol; c++) {
      const colL = colLetter(c);
      ws.getCell(summaryStartRow, c).value = { formula: `AVERAGE(${colL}${startStudentRow}:${colL}${endStudentRow})` };
    }
    ws.getCell(summaryStartRow, estadoCol).value = {
      formula: `COUNTIF(${colLetter(estadoCol)}${startStudentRow}:${colLetter(estadoCol)}${endStudentRow},"Aprobado")&" / "&COUNTA(${colLetter(estadoCol)}${startStudentRow}:${colLetter(estadoCol)}${endStudentRow})&" Aprob."`
    };

    // Fila Máxima
    const maxStartRow = summaryStartRow + 1;
    ws.getCell(maxStartRow, 3).value = 'NOTA MÁXIMA';
    for (let c = firstEvalCol; c <= defCol; c++) {
      const colL = colLetter(c);
      ws.getCell(maxStartRow, c).value = { formula: `MAX(${colL}${startStudentRow}:${colL}${endStudentRow})` };
    }

    // Estilos para los resúmenes
    [summaryStartRow, maxStartRow].forEach(r => {
      ws.getRow(r).height = 24;
      ws.getRow(r).eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: r === summaryStartRow ? 'FF1E293B' : 'FF475569' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r === summaryStartRow ? 'FFE2E8F0' : 'FFF1F5F9' } };
        cell.border = { top: borderMedium, bottom: borderLight, left: borderLight, right: borderLight };

        if (colNumber === 3) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (colNumber >= firstEvalCol && colNumber <= defCol) cell.numFmt = '0.00';
        }
      });
    });

    // --- 9. AJUSTE DE ANCHOS ---
    ws.getColumn(1).width = 6;  // Nº
    ws.getColumn(2).width = 14; // Cédula
    ws.getColumn(3).width = 32; // Estudiante
    for (let i = 0; i < nEvals; i++) ws.getColumn(firstEvalCol + i).width = 12;
    ws.getColumn(finalCol).width = 13; // Acumulado
    ws.getColumn(defCol).width = 12;   // Definitiva
    ws.getColumn(estadoCol).width = 14; // Estado

    // --- 10. DESCARGAR ---
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Planilla_${(appState.course.name || 'sin_titulo').replace(/[^\w]+/g, '_')}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Planilla exportada con éxito');
  } catch (err) {
    console.error(err);
    showToast('Error al exportar: ' + err.message, 'error');
  }
}
/* ============================================================
   DETECCIÓN DINÁMICA DE LA FILA DE ENCABEZADOS
   ============================================================ */
const CEDULA_ALIASES = [
  'cedula', 'cédula', 'ci', 'c.i.', 'c.i', 'identificacion', 'identificación',
  'matricula', 'matrícula', 'carnet'
];

function normalizeHeader(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '');
}

function isCedulaHeader(cell) {
  const c = normalizeHeader(cell);
  if (!c) return false;
  if (CEDULA_ALIASES.includes(c)) return true;
  if (/\bc[eé]dula\b/.test(c)) return true;
  if (/\bc\.?\s*i\.?\b/.test(c)) return true;
  return false;
}

function isNameHeader(cell) {
  const c = normalizeHeader(cell);
  if (!c) return false;
  if (/nombre|apellido/.test(c)) return true;
  return ['estudiante', 'alumno', 'alumna', 'nombres', 'apellidos'].includes(c);
}

const GRADE_HEADER_RE = /^(nota|nq|np|nt|quiz|taller|tarea|proyecto|parcial|examen|acumulado|definitiva|def|total|final)/i;

function findHeaderRowIndex(matrix) {
  const maxScan = Math.min(matrix.length, 60);
  let bestIdx = -1;
  let bestScore = 0;

  for (let r = 0; r < maxScan; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    let score = 0;
    let hasCedula = false;
    let hasName   = false;

    for (const cell of row) {
      if (cell === null || cell === undefined || String(cell).trim() === '') continue;
      if (isCedulaHeader(cell))      { hasCedula = true; score += 3; }
      else if (isNameHeader(cell))   { hasName = true;   score += 2; }
      else if (GRADE_HEADER_RE.test(normalizeHeader(cell))) score += 0.5;
    }

    if (hasCedula && hasName) score += 5;
    else if (hasCedula)       score += 1;

    if (hasCedula && score > bestScore) {
      bestScore = score;
      bestIdx = r;
    }
  }

  return bestIdx;
}

function getSheetStart(sheet) {
  const ref = sheet && sheet['!ref'];
  if (!ref) return { row: 0, col: 0 };
  const m = ref.match(/^([A-Z]+)(\d+)/);
  if (!m) return { row: 0, col: 0 };
  let colIdx = 0;
  for (const ch of m[1]) colIdx = colIdx * 26 + (ch.charCodeAt(0) - 64);
  return { row: parseInt(m[2], 10) - 1, col: colIdx - 1 };
}

/* ============================================================
   EDITOR DE REGISTROS · CARGA
   ============================================================ */
function cargarArchivo() {
  if (!window.XLSX) { notifyEditor('SheetJS no se ha cargado.', 'negative'); return; }

  // Crear input file directamente para asegurar que el navegador abra la ventana
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.xlsx';

  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellFormula: true, cellDates: false });
      const sheetName = wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });

      if (matrix.length === 0) { notifyEditor('El archivo está vacío.', 'negative'); return; }

      const headerRowIdx = findHeaderRowIndex(matrix);
      if (headerRowIdx === -1) {
        notifyEditor(
          "No se encontró una fila de encabezados.\n\n" +
          "Se busca una fila que contenga 'cédula', 'nombre', 'apellido' (o variantes).",
          'negative', 7000
        );
        return;
      }

      const headers = matrix[headerRowIdx].map(h => String(h ?? '').trim());
      const rows = matrix.slice(headerRowIdx + 1).map(r => {
        const arr = Array.isArray(r) ? r : [];
        const out = [];
        for (let i = 0; i < headers.length; i++) out.push(arr[i] !== undefined ? arr[i] : '');
        return out;
      });

      let metaRowCount = 0;
      const metaScales = {};
      const metaWeights = {};
      if (rows.length >= 2) {
  const l0 = normalizeHeader(rows[0]?.[0] ?? '');
  const l1 = normalizeHeader(rows[1]?.[0] ?? '');
  const isScaleRow = l0.startsWith('escala') || l0.startsWith('nota máxima') || l0.startsWith('nota maxima');
  const isWeightRow = l1.startsWith('peso') || l1.startsWith('ponderación') || l1.startsWith('ponderacion');

  if (isScaleRow && isWeightRow) {
    headers.forEach((_, i) => {
      const s = toNumber(rows[0]?.[i]);
      const w = toNumber(rows[1]?.[i]);
      if (s !== null) metaScales[i] = Math.round(s * 100) / 100;
      if (w !== null) metaWeights[i] = Math.round(w * 100) / 100;
    });
    rows.splice(0, 2);
    metaRowCount = 2;
  }
}

      const colCedulaIdx = headers.findIndex(h => isCedulaHeader(h));
      if (colCedulaIdx === -1) {
        notifyEditor(
          "El archivo debe contener una columna tipo 'cédula'.\n" +
          "Alias aceptados: cedula, cédula, CI, C.I., identificación, matrícula, carnet.",
          'negative', 7000
        );
        return;
      }

      const start = getSheetStart(sheet);

      Object.assign(editorState, {
        metaRowCount, metaScales, metaWeights,
        workbook: wb, sheet, sheetName, fileHandle: null, // fileHandle en null
        filename: file.name, headers, rows, colCedulaIdx,
        headerRowIdx, sheetStartRow: start.row, sheetStartCol: start.col, currentIndex: 0,
      });
      editorState.modifications.clear();

      // Filtro limpio sin checkbox
      const colModificables = headers.filter((h, i) => {
        if (i === colCedulaIdx) return false;
        const n = normalizeHeader(h);
        if (!n) return false;
        if (isComputedColumn(h)) return false;
        if (EVAL_HEADER_RE.test(n) || NOTA_REP_RE.test(n)) return true;
        return false;
      });

      if (colModificables.length === 0) {
        notifyEditor('No se encontraron columnas editables (evaluaciones).', 'warning', 6000);
      }

      const combo = $('combo-cols');
      combo.innerHTML = '';
      colModificables.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        combo.appendChild(opt);
      });
      combo.disabled = false;
      if (colModificables.length) combo.value = colModificables[0];

      $('btn-guardar').disabled = false;
      $('btn-notas').disabled = false;

      actualizarVistaEditor();
      populateFromEditor();

      const filaInfo = headerRowIdx === 0
        ? 'Cabecera detectada en la fila 1.'
        : `Cabecera detectada en la fila ${headerRowIdx + 1}.`;

      notifyEditor(
        `Archivo cargado: ${file.name}\n${filaInfo}\n\n` +
        `Solo se pueden modificar columnas de evaluación (Q1, P1, TAREA, NOTA, REP…).\n\n` +
        `Enter → guardar y bajar\n↑ ↓ → navegar filas`,
        'positive', 7000
      );
    } catch (err) {
      console.error(err);
      notifyEditor('No se pudo leer el archivo:\n' + err.message, 'negative');
    }
  };

  // Disparar la ventana de selección de archivos
  input.click();
}
function pickWithInput() {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx';
    input.onchange = () => resolve(input.files && input.files[0] ? input.files[0] : null);
    input.click();
  });
}

function actualizarVistaEditor() {
  if (!editorState.rows.length) return;
  const colMod = $('combo-cols').value;
  if (!colMod) return;
  const colModIdx = editorState.headers.indexOf(colMod);
  if (colModIdx === -1) return;

  const fila = editorState.rows[editorState.currentIndex];
  if (!fila) return;

  const cedulaStr = cellToString(fila[editorState.colCedulaIdx]);
  $('lbl-cedula').textContent = `Cédula: ${cedulaStr}`;

  // Obtener el nombre desde appState usando el layout mapeado
  // Extraer el nombre directamente de la fila actual del Excel
  const layout = editorState.layout;
  let rawName = '';
  if (layout) {
    if (layout.fullNameIdx >= 0) {
      rawName = cellToString(fila[layout.fullNameIdx]).trim();
    } else {
      rawName = [...layout.nameIdx, ...layout.apellidoIdx]
        .map(i => cellToString(fila[i]).trim())
        .filter(Boolean)
        .join(' ');
    }
  }

  // Si la fila cruda no tiene nombre, usamos el nombre del appState como respaldo
  const sIdx = layout?.rowToStudent[editorState.currentIndex];
  const appName = (sIdx !== undefined && sIdx >= 0) ? appState.students[sIdx]?.name : '';
  const studentName = rawName || appName;

  const lblNombre = $('lbl-nombre-actual');
  if (lblNombre) {
    // Si el nombre está vacío, mostramos solo un guion en vez de "Estudiante sin nombre"
    lblNombre.textContent = studentName || '—';
    lblNombre.title = studentName || '';
  }

  $('entry-valor').value = cellToString(fila[colModIdx]);
  $('lbl-progreso').textContent = `Fila: ${editorState.currentIndex + 1} / ${editorState.rows.length}`;

  requestAnimationFrame(() => {
    $('entry-valor').focus();
    $('entry-valor').select();
  });
}

async function guardarCambio() {
  if (!editorState.rows.length) return;
  const colMod = $('combo-cols').value;
  if (!colMod) return;
  const colModIdx = editorState.headers.indexOf(colMod);
  if (colModIdx === -1) return;

  const nuevoValor = coerceInputValue($('entry-valor').value);
  editorState.rows[editorState.currentIndex][colModIdx] = nuevoValor;
  editorState.modifications.set(`${editorState.currentIndex}:${colModIdx}`, nuevoValor);
applyEditorRowToAppState(editorState.currentIndex);
  const btn = $('btn-guardar');
  const orig = btn.innerHTML;
  btn.innerHTML = '<span>✅</span> ¡Guardado!';
  setTimeout(() => { btn.innerHTML = orig; }, 600);

  await persistirEnExcel();
}

async function persistirEnExcel() {
  if (!editorState.workbook) return;

  for (const [key, valor] of editorState.modifications.entries()) {
    const [rStr, cStr] = key.split(':');
    // rStr = índice dentro de editorState.rows (0 = primera fila de datos)
    // Absoluto en la hoja = sheetStartRow + headerRowIdx + 1 + rStr
    const absRow = editorState.sheetStartRow
             + editorState.headerRowIdx
             + 1
             + (editorState.metaRowCount || 0)
             + parseInt(rStr, 10);
    const absCol = editorState.sheetStartCol + parseInt(cStr, 10);
    const ref = XLSX.utils.encode_cell({ r: absRow, c: absCol });
    const cell = editorState.sheet[ref] || {};
    delete cell.f;
    cell.v = valor;
    cell.t = typeof valor === 'number' ? 'n' : 's';
    editorState.sheet[ref] = cell;
  }

  if (!editorState.workbook.Workbook) editorState.workbook.Workbook = {};
  editorState.workbook.Workbook.CalcPr = { fullCalcOnLoad: true };

  const wbout = XLSX.write(editorState.workbook, { bookType: 'xlsx', type: 'array' });

  if (editorState.fileHandle && editorState.fileHandle.createWritable) {
    try {
      const writable = await editorState.fileHandle.createWritable();
      await writable.write(wbout);
      await writable.close();
      return;
    } catch (err) {
      console.error(err);
      notifyEditor('Permiso denegado. Se descargará una copia.', 'warning');
    }
  }

  descargarWorkbook(wbout, editorState.filename);
}

function descargarWorkbook(wbout, filename) {
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'modificado.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function siguienteFila() {
  if (editorState.rows.length && editorState.currentIndex < editorState.rows.length - 1) {
    editorState.currentIndex++;
    actualizarVistaEditor();

  }
}
function filaAnterior() {
  if (editorState.rows.length && editorState.currentIndex > 0) {
    editorState.currentIndex--;
    actualizarVistaEditor();
  }
}
async function guardarYAvanzar() {
  await guardarCambio();
  siguienteFila();
}

/* ============================================================
   REPORTES · UTILIDADES COMUNES
   ============================================================ */
function extraerInfoArchivo(filename) {
  const stem = (filename || '').replace(/\.[^.]+$/, '');
  const matches = [...stem.matchAll(/\(([^)]+)\)/g)].map(m => m[1]);
  let Materia, Seccion, Periodo, Año;
  if (matches.length >= 3) {
    Materia = matches[0].replace(/_/g, ' ');
    Seccion = matches[1].replace(/_/g, ' ');
    Periodo = matches[2];
    Año = Periodo.includes('-') ? Periodo.split('-')[0] : Periodo;
  } else {
    Materia = 'Materia Académica';
    Seccion = 'Sección Única';
    Periodo = '2026-I';
    Año = '2026';
  }
  return { Materia, Seccion, Periodo, Año };
}

function generarNotaPie(Año, Seccion, Materia, Periodo, extra = '') {
  return `<strong style="color:#555;">Linares, D. M. (${Año}). ` +
         `${Seccion} de ${Materia} (${Periodo})</strong>${extra}`;
}

/* ============================================================
   REPORTE · NOTAS
   ============================================================ */
const RE_NQ = /^\s*NQ\s*\d+\s*$/i;
const RE_NP = /^\s*NP\s*\d+\s*$/i;
const RE_NT = /^\s*NT\s*\d+\s*$/i;

function extraerNum(col) {
  const m = String(col).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}
function valorPrimeraCelda(col) {
  if (!editorState.rows.length) return '';
  const idx = editorState.headers.indexOf(col);
  return idx === -1 ? '' : editorState.rows[0][idx];
}
function tieneDatos(col) {
  const idx = editorState.headers.indexOf(col);
  if (idx === -1) return false;
  return editorState.rows.some(r => !isEmpty(r[idx]));
}
function buscarColumnaBase(prefijo, num) {
  const objetivo = (prefijo + num).toUpperCase();
  return editorState.headers.find(h => String(h).trim().toUpperCase() === objetivo) || null;
}
function resaltarNoListado(v) {
  const s = String(v);
  if (s.includes('(No listado)')) return `<span style="color:#1397d1">${escapeHtml(s)}</span>`;
  return escapeHtml(s);
}
function construirReporteNotas() {
  const info = extraerInfoArchivo(editorState.filename || '');
  const { Materia, Seccion, Periodo, Año } = info;

  const tituloCurso = appState.course.name || 'Planilla de Calificaciones';

  // --- FUNCIÓN AUXILIAR PARA ABREVIAR ---
  const abreviarNombre = (nombre) => {
    const n = String(nombre).trim().toLowerCase();
    if (n.includes('parcial')) return n.replace('parcial', 'P').replace(/\s+/g, '');
    if (n.includes('quiz')) return n.replace('quiz', 'Q').replace(/\s+/g, '');
    if (n.includes('taller')) return n.replace('taller', 'TLLR').replace(/\s+/g, '');
    if (n.includes('proyecto')) return 'PRY';
    if (n.includes('examen')) return n.replace('examen', 'EX').replace(/\s+/g, '');
    if (n.includes('tarea')) return n.replace('tarea', 'TAR').replace(/\s+/g, '');
    if (n.includes('eval')) return n.replace('eval', 'EV').replace(/\s+/g, '');
    // Si no coincide con ninguna regla, devuelve las primeras 4 letras en mayúscula
    return nombre.substring(0, 4).toUpperCase();
  };

  let html = `<div class="gt_title" style="font-size: 24px; font-weight: bold; text-align: center; margin-bottom: 5px; color: #1e293b;">Registro de Calificaciones</div>`;
  html += `<div class="gt_subtitle" style="font-size: 14px; text-align: center; margin-bottom: 25px; color: #475569;">${escapeHtml(tituloCurso)}</div>`;

  // Estilos base para una tabla elegante en el PDF
  html += `<table class="gt_table" style="width: 100%; border-collapse: collapse; font-size: 13px; font-family: Arial, sans-serif; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">`;

  // Cabecera de la tabla
  html += `<thead style="background-color: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #334155;">`;
  html += `<tr>`;

  // NUEVA COLUMNA Nº
  html += `<th style="padding: 12px 10px; border: 1px solid #cbd5e1; text-align: center; width: 50px;">Nº</th>`;

  // COLUMNA CÉDULA
  html += `<th style="padding: 12px 10px; border: 1px solid #cbd5e1; text-align: left; width: 140px;">Cédula</th>`;

  appState.evaluations.forEach(ev => {
    // AQUÍ SE APLICA LA ABREVIATURA
    html += `<th style="padding: 12px 10px; border: 1px solid #cbd5e1; text-align: center;">${escapeHtml(abreviarNombre(ev.name))}</th>`;
  });

  // Cabecera de Acumulado
  html += `<th style="padding: 12px 10px; border: 1px solid #cbd5e1; text-align: center; background-color: #f3e8ff; color: #0e0e9b;">Acumulado</th>`;
  html += `</tr></thead><tbody>`;

  // Filas de estudiantes
  appState.students.forEach((s, i) => {
    const bgColor = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    html += `<tr style="background-color: ${bgColor};">`;

    const cedulaLimpia = String(s.cedula || '').replace(/\D/g, '');
    const idNum = String(i + 1);

    // Celda Nº
    html += `<td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-family: monospace;">${idNum}</td>`;

    // Celda Cédula
    html += `<td style="padding: 10px; border: 1px solid #cbd5e1; text-align: left; font-family: monospace;">${escapeHtml(cedulaLimpia)}</td>`;

    // Notas
    appState.evaluations.forEach(ev => {
      const val = s.grades[ev.id];
      html += `<td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center;">${escapeHtml(formatearCelda(val))}</td>`;
    });

    // Acumulado
    const f = computeFinal(s);
    html += `<td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; background-color: #faf5ff;">${f.toFixed(2)}</td>`;
    html += `</tr>`;
  });

  html += `</tbody></table>`;

  // Tabla de Ponderaciones Dinámica (Mantiene los nombres originales)
  if (appState.evaluations.length) {
    html += `<div class="pagina-ponderaciones" style="margin-top: 30px; page-break-inside: avoid;">`;
    html += `<h2 style="font-size: 16px; font-weight: bold; margin-bottom: 10px; color: #1e293b;">Descripción y Puntaje de las Evaluaciones</h2>`;
    html += `<p style="font-size: 12px; color: #475569; margin-bottom: 15px;">A continuación se presenta, de forma detallada, la ponderación asignada a cada evaluación. Las evaluaciones ya realizadas (que tienen al menos una nota) se muestran en negrita.</p>`;

    html += `<table class="gt_table" style="width: 60%; border-collapse: collapse; font-size: 13px; font-family: Arial, sans-serif;">`;
    html += `<thead style="background-color: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #334155;">`;
    html += `<tr>`;
    html += `<th style="padding: 10px; border: 1px solid #cbd5e1; text-align: left; font-style: italic;">Descripción</th>`;
    html += `<th style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-style: italic; width: 100px;">Puntaje</th>`;
    html += `</tr></thead><tbody>`;

    let sumaEvaluados = 0;

    appState.evaluations.forEach((ev, i) => {
      const w = Number(ev.weight) || 0;

      const tieneNotas = appState.students.some(s => {
        const val = s.grades[ev.id];
        return val !== '' && val !== null && val !== undefined && !isNaN(Number(val));
      });

      if (tieneNotas) {
        sumaEvaluados += w;
      }

      const pesoTexto = tieneNotas ? 'font-weight: bold;' : '';
      const bgColor = i % 2 === 0 ? '#ffffff' : '#f8fafc';

      // AQUÍ SE MANTIENE EL NOMBRE ORIGINAL (ev.name)
      html += `<tr style="background-color: ${bgColor};">
                 <td style="padding: 8px 10px; border: 1px solid #cbd5e1; ${pesoTexto}">${escapeHtml(ev.name)}</td>
                 <td style="padding: 8px 10px; border: 1px solid #cbd5e1; text-align: center; ${pesoTexto}">${w}</td>
               </tr>`;
    });

    // Fila Total
    html += `<tr style="background-color: #f1f5f9;">
               <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold;">Total Evaluado</td>
               <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold;">${sumaEvaluados}</td>
             </tr>`;

    html += `</tbody></table></div>`;
  }

  return html;
}
/* ============================================================
   REPORTE · ASISTENCIAS
   ============================================================ */


function imprimirReporte(htmlContent) {
  $('print-area').innerHTML = htmlContent;
  requestAnimationFrame(() => window.print());
}

async function generarNotas() {
  if (!editorState.rows.length) { notifyEditor('Primero debes cargar un archivo .xlsx', 'warning'); return; }
  const btn = $('btn-notas');
  const orig = btn.innerHTML;
  btn.innerHTML = '<span>⏳</span> Generando...';
  try {
    await new Promise(r => setTimeout(r, 150));
    imprimirReporte(construirReporteNotas());
    notifyEditor('Reporte de Notas generado.', 'positive');
  } catch (err) {
    console.error(err);
    notifyEditor('Error: ' + err.message, 'negative');
  } finally {
    btn.innerHTML = orig;
  }
}


/* ============================================================
   EVENTOS
   ============================================================ */
$('btn-cargar').addEventListener('click', (e) => {
  e.preventDefault();
  cargarArchivo();
});

$('btn-guardar').addEventListener('click', guardarCambio);
$('btn-notas').addEventListener('click', generarNotas);
$('combo-cols').addEventListener('change', actualizarVistaEditor);

$('entry-valor').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); guardarYAvanzar(); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); siguienteFila(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); filaAnterior(); }
});

window.addEventListener('focus', () => {
  if (editorState.rows.length) $('entry-valor').focus();
});

/* ============================================================
   INICIALIZACIÓN
   ============================================================ */
initTheme();
renderTable();

Object.assign(window, {
  toggleTheme,
  exportToExcel,
  recalculateAll,
  updateCourseMeta,
  addEvaluation,
  addStudent,
  nextPage,
  prevPage,
  clearGrades,
  resetExample,
  confirmAddEval,
  removeEvaluation,
  cargarArchivo,
  guardarCambio,
  generarNotas
});