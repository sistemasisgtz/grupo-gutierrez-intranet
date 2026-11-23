
'use strict';

/*
 GRUPO GUTIÉRREZ · RH / YO · V2

 Ejecutar desde la raíz de desarrollo grupo:
 node instalar-rh-yo-v2.cjs

 No crea respaldos .bak.
 Valida archivos y sintaxis antes de escribir.
 Revierte cambios si falla la escritura.
*/

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const at = x => path.join(process.cwd(), x);
const TAG = 'GG_RH_YO_V2';

const required = [
  'js/recursos-humanos-vacaciones.js',
  'js/yo.js',
  'recursos-humanos.html',
  'yo.html'
];

for (const x of required) {
  if (!fs.existsSync(at(x))) {
    throw Error(
      'Falta ' + x + '; abre la raíz de desarrollo grupo'
    );
  }
}

const originals = new Map(
  required.map(x => [x, fs.readFileSync(at(x))])
);

const read = x =>
  originals.get(x).toString().replace(/\r\n/g, '\n');

const changes = new Map();

const change = (s, old, neu, msg) => {
  const n = s.split(old).length - 1;

  if (n !== 1) {
    throw Error(
      msg + ': esperaba 1 coincidencia, encontré ' + n
    );
  }

  return s.replace(old, neu);
};

const within = (s, name, fn) => {
  const start = s.indexOf('function ' + name + '(');

  if (
    start < 0 ||
    s.indexOf('function ' + name + '(', start + 1) >= 0
  ) {
    throw Error('Función ausente o duplicada: ' + name);
  }

  const end = s.indexOf(
    '\n    // =====================================================',
    start
  );

  if (end < 0) {
    throw Error('Fin de sección ' + name);
  }

  return (
    s.slice(0, start) +
    fn(s.slice(start, end)) +
    s.slice(end)
  );
};

if (read(required[0]).includes(TAG)) {
  console.log('✓ Ya instalado. Sin cambios.');
  process.exit(0);
}

let rh = read('js/recursos-humanos-vacaciones.js');

rh = change(
  rh,
  '    let editingRequestId =\n        null;',
  '    let editingRequestId =\n        null;\n\n' +
    '    // ' + TAG + '\n' +
    '    let rvMode="range", rvLoose=new Set(), rvExpanded=new Set();',
  'Estado RH'
);

rh = within(rh, 'buildVacationModal', p =>
  change(
    p,
    'document.body\n            .appendChild(\n                modal\n            );',
    'document.body\n            .appendChild(\n                modal\n            );\n        rvArrangeModal();',
    'Montar editor RH'
  )
);

rh = within(rh, 'bindVacationEvents', p =>
  change(
    p,
    'function bindVacationEvents() {',
    `function bindVacationEvents() {
        $('rvModeRange').addEventListener(
          'click', () => rvSwitch('range')
        );

        $('rvModeMultiple').addEventListener(
          'click', () => rvSwitch('multi')
        );

        $('rvUpcoming').addEventListener('click', e => {
          const manage = e.target.closest('[data-rv-manage]');

          if (manage) {
            openVacationManager(manage.dataset.rvManage);
            return;
          }

          const toggle = e.target.closest('[data-rv-expand]');
          if (!toggle) return;

          const id = toggle.dataset.rvExpand;

          if (rvExpanded.has(id)) rvExpanded.delete(id);
          else rvExpanded.add(id);

          renderUpcomingVacations();
        });`,
    'Eventos adicionales'
  )
);

rh = within(rh, 'selectVacationDate', p =>
  change(
    p,
    'function selectVacationDate(\n        date\n    ) {',
    `function selectVacationDate(
        date
    ) {
        if (rvMode === 'multi') {
          if (!WORKING_DAYS.has(parseISODate(date).getDay())) {
            return;
          }

          if (rvLoose.has(date)) rvLoose.delete(date);
          else rvLoose.add(date);

          renderEmployeeCalendar();
          updateSelectionLabel();
          return;
        }`,
    'Modo múltiple'
  )
);

rh = within(rh, 'getCalendarRangeDates', p =>
  change(
    p,
    'function getCalendarRangeDates() {',
    `function getCalendarRangeDates() {
      if (rvMode === 'multi') return [...rvLoose];`,
    'Días resaltados'
  )
);

rh = within(rh, 'getSelectedVacationDates', p =>
  change(
    p,
    'function getSelectedVacationDates() {',
    `function getSelectedVacationDates() {
        if (rvMode === 'multi') {
          return [...rvLoose]
            .sort()
            .filter(d => WORKING_DAYS.has(
              parseISODate(d).getDay()
            ));
        }`,
    'Días exactos'
  )
);

rh = within(rh, 'updateSelectionLabel', p =>
  change(
    p,
    'function updateSelectionLabel() {',
    `function updateSelectionLabel() {
        rvPaintMode();

        if (rvMode === 'multi') {
          const days = getSelectedVacationDates();

          $('rvSelectionLabel').textContent = days.length
            ? days.length + ' días seleccionados (no consecutivos)'
            : 'Pulsa cada día para incluirlo o quitarlo';

          return;
        }`,
    'Resumen selección'
  )
);

rh = within(rh, 'clearVacationSelection', p =>
  change(
    p,
    'function clearVacationSelection() {',
    `function clearVacationSelection() {
        rvLoose.clear();`,
    'Limpiar selección'
  )
);

rh = within(rh, 'openVacationManager', p =>
  change(
    p,
    'function openVacationManager(\n        employeeId\n    ) {',
    `function openVacationManager(
        employeeId
    ) {
        rvMode = 'range';
        rvLoose.clear();`,
    'Abrir empleado'
  )
);

rh = within(rh, 'resetVacationEditor', p =>
  change(
    p,
    'function resetVacationEditor() {',
    `function resetVacationEditor() {
        rvMode = 'range';`,
    'Cancelar edición'
  )
);

rh = within(rh, 'editVacationRequest', p =>
  change(
    p,
    '        selectedEndDate =\n            request.end_date;',
    `        selectedEndDate =
            request.end_date;

        const exact = vacationDays
          .filter(d => d.request_id === request.id)
          .map(d => d.vacation_date)
          .sort();

        const range = getWorkingDatesBetween(
          request.start_date,
          request.end_date
        );

        if (
          exact.length &&
          (
            exact.length !== range.length ||
            exact.some((d, i) => d !== range[i])
          )
        ) {
          rvMode = 'multi';
          rvLoose = new Set(exact);
        } else {
          rvMode = 'range';
          rvLoose.clear();
        }`,
    'Edición de fechas sueltas'
  )
);

// El cálculo del navegador no sustituye a PostgreSQL.
// Evitamos que una simulación inconsistente bloquee
// una solicitud antes de que la RPC valide su saldo.

rh = within(rh, 'saveVacation', p => {
  const a = p.indexOf(
    '        if (\n            ledger.unallocatedDates'
  );

  const b = p.indexOf(
    '        const saveButton =',
    a
  );

  if (a < 0 || b < 0) {
    throw Error(
      'No pude encontrar el falso bloqueo de saldo'
    );
  }

  return (
    p.slice(0, a) +
    `        const activeIds = new Set(
          vacationRequests.map(r => r.id)
        );

        const duplicates = selectedDates.filter(d =>
          vacationDays.some(x =>
            x.employee_id === employee.id &&
            activeIds.has(x.request_id) &&
            x.request_id !== editingRequestId &&
            x.vacation_date === d
          )
        );

        if (duplicates.length) {
          showVacationMessage(
            'Fechas ya registradas: ' +
            duplicates.map(formatShortDate).join(', ')
          );
          return;
        }

        if (ledger.unallocatedDates.length) {
          console.warn(
            '[RH] Validación local no coincide; se consultará a Supabase',
            employee.payroll_number,
            ledger.unallocatedDates
          );
        }

` +
    p.slice(b)
  );
});

// Verificación posterior al guardado para evitar
// que el servidor convierta días separados
// en un periodo seguido sin que RH se entere.

rh = within(rh, 'saveVacation', p =>
  change(
    p,
    '            await reloadVacationRecords();',
    `            const existingBefore = new Set(
              vacationDays
                .filter(d =>
                  d.employee_id === employee.id &&
                  activeIds.has(d.request_id) &&
                  d.request_id !== editingRequestId
                )
                .map(d => d.vacation_date)
            );

            const expected = new Set([
              ...existingBefore,
              ...selectedDates
            ]);

            try {
              await reloadVacationRecords();
            } catch (refreshError) {
              showVacationMessage(
                'La solicitud se guardó, pero no se pudo refrescar ' +
                'la lista. Recarga la página antes de intentar otra vez: ' +
                refreshError.message
              );
              return;
            }

            const activeAfter = new Set(
              vacationRequests.map(r => r.id)
            );

            const actual = new Set(
              vacationDays
                .filter(d =>
                  d.employee_id === employee.id &&
                  activeAfter.has(d.request_id)
                )
                .map(d => d.vacation_date)
            );

            if (
              actual.size !== expected.size ||
              [...actual].some(d => !expected.has(d))
            ) {
              showVacationMessage(
                'ALERTA: la base registró fechas distintas a las ' +
                'seleccionadas. No intentes guardar de nuevo. ' +
                'Revisa las vacaciones registradas de este empleado.'
              );
              renderEverything();
              return;
            }`,
    'Verificar integridad de fechas tras guardado'
  )
);

rh = within(rh, 'reloadVacationRecords', p =>
  change(
    p,
    '        vacationRequests =\n            requestsResult.data',
    `        if (requestsResult.error || daysResult.error) {
          throw Error(
            'No pude verificar el guardado: ' +
            (
              requestsResult.error?.message ||
              daysResult.error?.message
            )
          );
        }

        vacationRequests =
            requestsResult.data`,
    'Recarga confiable'
  )
);

// PRÓXIMAS VACACIONES AGRUPADAS POR EMPLEADO.
// Los días efectivamente registrados prevalecen
// sobre start_date/end_date.

function renderUpcomingVacations() {
  const today = todayISO();
  const groups = new Map();

  function add(employee, request, dates) {
    if (!employee || !dates.length) return;

    if (!groups.has(employee.id)) {
      groups.set(employee.id, {
        employee,
        entries: new Map()
      });
    }

    const group = groups.get(employee.id);

    group.entries.set(request.id, {
      request,
      dates: [...new Set(dates)].sort()
    });
  }

  for (const request of vacationRequests) {
    if (!request || request.end_date < today) continue;

    const employee = getEmployee(request.employee_id);

    const dates = vacationDays
      .filter(d =>
        d.request_id === request.id &&
        d.vacation_date >= today
      )
      .map(d => d.vacation_date);

    // Compatibilidad con registros antiguos.
    const hasAny = vacationDays.some(
      d => d.request_id === request.id
    );

    add(
      employee,
      request,
      hasAny
        ? dates
        : getWorkingDatesBetween(
            request.start_date,
            request.end_date
          ).filter(d => d >= today)
    );
  }

  const list = [...groups.values()]
    .filter(g => g.entries.size)
    .map(g => {
      g.items = [...g.entries.values()]
        .sort((a, b) =>
          a.dates[0].localeCompare(b.dates[0])
        );

      g.days = [
        ...new Set(
          g.items.flatMap(item => item.dates)
        )
      ].sort();

      return g;
    })
    .sort((a, b) =>
      a.days[0].localeCompare(b.days[0])
    );

  $('rvUpcoming').innerHTML = list.length
    ? list.map(g => {
        const e = g.employee;
        const p = getPosition(e.position_id);
        const open = rvExpanded.has(e.id);

        return `
          <article
            class="rv-v2-person"
            style="--employee-label:${escapeHtml(
              e.label_color || '#5F87B8'
            )}"
          >
            <button
              type="button"
              class="rv-v2-expand"
              data-rv-expand="${e.id}"
              aria-expanded="${open}"
            >
              <span class="rv-v2-name">
                <strong>${escapeHtml(e.full_name)}</strong>
                <small>${escapeHtml(
                  p?.name || 'Sin puesto'
                )}</small>
              </span>

              <span class="rv-v2-count">
                ${g.days.length} día(s) ·
                ${g.items.length} registro(s)
              </span>

              <b>${open ? '−' : '+'}</b>
            </button>

            <div class="rv-v2-details" ${open ? '' : 'hidden'}>
              ${g.items.map(item => `
                <div class="rv-v2-entry">
                  <strong>
                    ${item.dates.map(formatShortDate).join(' · ')}
                  </strong>
                  <small>
                    ${item.dates.length} día(s) ·
                    ${escapeHtml(
                      item.request.notes || 'Sin comentarios'
                    )}
                  </small>
                </div>
              `).join('')}

              <button
                type="button"
                data-rv-manage="${e.id}"
                class="rv-v2-open"
              >
                Administrar vacaciones →
              </button>
            </div>
          </article>
        `;
      }).join('')
    : '<div class="rv-upcoming-empty">No hay vacaciones próximas registradas.</div>';
}

rh = within(
  rh,
  'renderUpcomingVacations',
  () => renderUpcomingVacations.toString() + '\n'
);

// REORDENAR EL MODAL EXISTENTE.
// Conserva los botones originales y sus eventos.

function rvArrangeModal() {
  const modal = $('vacationManagerModal');

  const body = modal.querySelector(
    '.module-modal-body'
  );

  const calendar = $('rvEmployeeCalendar');

  const registered = modal.querySelector(
    '.rv-request-section'
  );

  const footer = modal.querySelector(
    '.module-modal-footer'
  );

  if (!body || !calendar || !registered || !footer) {
    throw Error(
      'El modal de vacaciones cambió: revisar estructura'
    );
  }

  body.insertBefore(registered, calendar);

  const modes = document.createElement('div');
  modes.className = 'rv-v2-modes';

  modes.innerHTML = `
    <span>SELECCIÓN DE VACACIONES</span>

    <div class="rv-v2-modebuttons">
      <button id="rvModeRange" type="button">
        Periodo seguido
      </button>

      <button id="rvModeMultiple" type="button">
        Días sueltos
      </button>
    </div>

    <p>
      En días sueltos, un clic agrega y otro lo quita.
      Los domingos no descuentan días.
    </p>
  `;

  body.insertBefore(modes, calendar);

  const actions = document.createElement('div');
  actions.className = 'rv-v2-actions';

  actions.append(
    $('rvCancelEdit'),
    $('rvSaveVacation')
  );

  body.insertBefore(actions, calendar);

  footer.remove();

  rvPaintMode();
}

function rvPaintMode() {
  const a = $('rvModeRange');
  const b = $('rvModeMultiple');

  if (!a || !b) return;

  a.classList.toggle(
    'active',
    rvMode === 'range'
  );

  b.classList.toggle(
    'active',
    rvMode === 'multi'
  );

  a.setAttribute(
    'aria-pressed',
    String(rvMode === 'range')
  );

  b.setAttribute(
    'aria-pressed',
    String(rvMode === 'multi')
  );
}

function rvSwitch(mode) {
  if (mode === rvMode) return;

  const dates = getSelectedVacationDates();

  if (mode === 'multi') {
    rvLoose = new Set(dates);
    rvMode = 'multi';
  } else {
    const contiguous = dates.length
      ? getWorkingDatesBetween(
          dates[0],
          dates[dates.length - 1]
        )
      : [];

    rvMode = 'range';
    rvLoose.clear();

    if (
      dates.length &&
      dates.length === contiguous.length &&
      dates.every((d, i) => d === contiguous[i])
    ) {
      selectedStartDate = dates[0];
      selectedEndDate =
        dates.length > 1
          ? dates[dates.length - 1]
          : null;
    } else {
      selectedStartDate = null;
      selectedEndDate = null;

      $('rvVacationMessage').textContent =
        'Selección limpiada para no añadir días intermedios por error.';
    }
  }

  renderEmployeeCalendar();
  updateSelectionLabel();
}

function rvDatesLabel(request) {
  const days = vacationDays
    .filter(d => d.request_id === request.id)
    .map(d => d.vacation_date)
    .sort();

  if (!days.length) {
    return formatDateRange(
      request.start_date,
      request.end_date
    );
  }

  const continuous = getWorkingDatesBetween(
    request.start_date,
    request.end_date
  );

  return (
    days.length === continuous.length &&
    days.every((d, i) => d === continuous[i])
  )
    ? formatDateRange(
        request.start_date,
        request.end_date
      )
    : days.map(formatShortDate).join(' · ');
}

rh = change(
  rh,
  '    // =====================================================\n    // START',
  [
    rvArrangeModal,
    rvPaintMode,
    rvSwitch,
    rvDatesLabel
  ].map(f => f.toString()).join('\n\n') +
    '\n\n    // =====================================================\n    // START',
  'Utilidades editor'
);

rh = within(
  rh,
  'renderEmployeeRequests',
  p => change(
    p,
    'formatDateRange(\n                                            request.start_date,\n                                            request.end_date\n                                        )',
    'rvDatesLabel(request)',
    'Lista de vacaciones registradas'
  )
);

changes.set(
  'js/recursos-humanos-vacaciones.js',
  rh
);

// YO: CONTADOR Y LISTA DE NOTIFICACIONES.
// Utiliza los datos que entrega el dashboard de YO.
// No utiliza auth.uid(), porque YO tiene sesión por token.

function renderNotifications() {
  const list = Array.isArray(notifications)
    ? notifications
    : [];

  const countField =
    dashboard?.unread_count ??
    dashboard?.notification_unread_count ??
    dashboard?.notifications_unread_count;

  const pending = list.filter(
    n => n && (
      typeof n !== 'object' ||
      (
        n.read_at == null &&
        n.is_read !== true &&
        n.read !== true
      )
    )
  );

  const unread = (
    countField != null &&
    Number.isFinite(Number(countField))
  )
    ? Math.max(0, Number(countField))
    : pending.length;

  const badge = $('yoNotificationBadge');
  const button = $('yoNotificationButton');
  const panel = $('yoNotificationsList');

  badge.textContent = unread > 99
    ? '99+'
    : String(unread);

  badge.classList.toggle(
    'empty',
    unread === 0
  );

  button.setAttribute(
    'aria-label',
    'Notificaciones: ' + unread + ' sin leer'
  );

  if (!panel) return;

  const escape = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[c])
    );

  panel.innerHTML = list.length
    ? list.slice(0, 50).map(row => {
        const n = row && typeof row === 'object'
          ? row
          : {title: String(row)};

        return `
          <div class="rv-v2-yo-notice ${
            n.read_at || n.is_read === true
              ? 'read'
              : ''
          }">
            <strong>
              ${escape(
                n.title ||
                n.subject ||
                n.message ||
                'Notificación'
              )}
            </strong>

            ${
              n.body || n.description
                ? `<p>${escape(
                    n.body || n.description
                  )}</p>`
                : ''
            }
          </div>
        `;
      }).join('')
    : `
        <div class="yo-notifications-empty">
          <strong>Todo al día</strong>
          <p>Sin notificaciones por mostrar.</p>
        </div>
      `;
}

let yo = read('js/yo.js');

yo = within(
  yo,
  'renderNotifications',
  () => renderNotifications.toString() + '\n'
);

changes.set('js/yo.js', yo);

// ESTILOS ADICIONALES.
// Aislados mediante clases propias para no alterar
// la apariencia de otros módulos.

const css = `
/* ${TAG}: RH vacaciones y campanita YO */

.rv-upcoming-grid {
  grid-template-columns:
    repeat(auto-fit,minmax(min(100%,230px),1fr));
  max-height:490px;
  overflow:auto;
  align-items:start;
  padding:4px 2px 12px;
}

.rv-v2-person {
  border:1px solid #8bb1d04d;
  background:linear-gradient(
    140deg,#26384a70,#111e2ab8
  );
  border-radius:14px;
  overflow:hidden;
  min-width:0;
}

.rv-v2-expand {
  background:transparent;
  border:0;
  padding:15px;
  display:flex;
  align-items:center;
  gap:10px;
  width:100%;
  text-align:left;
  color:#e7f4ff;
  cursor:pointer;
}

.rv-v2-name {
  display:grid;
  gap:5px;
  flex:1;
  min-width:0;
}

.rv-v2-name strong {
  font-size:12px;
  line-height:1.4;
  white-space:normal;
}

.rv-v2-name small {
  font-size:10px;
  color:#a4b6c6;
}

.rv-v2-count {
  color:#95cce8;
  font-size:10px;
  white-space:nowrap;
}

.rv-v2-expand b {
  font-size:18px;
}

.rv-v2-details {
  border-top:1px solid #8bb1d044;
  padding:12px;
  display:grid;
  gap:10px;
}

.rv-v2-details[hidden] {
  display:none;
}

.rv-v2-entry {
  display:grid;
  gap:5px;
  padding:10px;
  background:#ffffff09;
  border-radius:9px;
}

.rv-v2-entry strong {
  font-size:11px;
  line-height:1.65;
  color:#d8effe;
}

.rv-v2-entry small {
  font-size:10px;
  color:#aebdcc;
}

.rv-v2-open {
  border:1px solid #6baed66b;
  background:#3b7a9f32;
  color:#c0e7ff;
  padding:11px;
  border-radius:10px;
  cursor:pointer;
  font-size:11px;
}

#vacationManagerModal .rv-request-section {
  margin:12px 0;
  max-height:220px;
  overflow:auto;
  padding:12px;
  border-radius:14px;
  border:1px solid #8bb1d036;
}

.rv-v2-modes {
  margin:15px 0 7px;
}

.rv-v2-modes > span {
  font-size:10px;
  font-weight:850;
  letter-spacing:.1em;
  color:#93b5cd;
}

.rv-v2-modebuttons {
  display:flex;
  gap:9px;
  flex-wrap:wrap;
  margin:10px 0;
}

.rv-v2-modebuttons button {
  background:#ffffff0d;
  color:#aabecb;
  border:1px solid #7c9ca35e;
  border-radius:10px;
  padding:11px 15px;
  cursor:pointer;
  font-size:12px;
  font-weight:750;
}

.rv-v2-modebuttons button.active {
  background:#367db0;
  color:white;
  border-color:#77bce9;
}

.rv-v2-modes p {
  font-size:11px;
  line-height:1.5;
  color:#8eaabf;
  margin:2px 0;
}

.rv-v2-actions {
  display:flex;
  justify-content:flex-end;
  gap:10px;
  flex-wrap:wrap;
  padding:12px;
  background:#ffffff0b;
  border:1px solid #87a8be3a;
  border-radius:13px;
  margin:10px 0;
}

.rv-v2-actions button {
  min-height:42px;
  font-size:12px;
}

#vacationManagerModal .rv-day.selected {
  outline:2px solid #6fb6ef;
  outline-offset:-2px;
  box-shadow:inset 0 0 0 1px #b4e2ff85;
}

.yo-notification-badge {
  font-size:11px!important;
  font-weight:850!important;
  min-width:20px!important;
  height:20px!important;
  padding:0 4px!important;
  right:-7px!important;
  top:-7px!important;
  z-index:5!important;
  line-height:1!important;
}

.rv-v2-yo-notice {
  padding:11px 15px;
  border-bottom:1px solid #ffffff15;
  display:grid;
  gap:4px;
}

.rv-v2-yo-notice strong {
  font-size:12px;
  color:#e4f0fa;
}

.rv-v2-yo-notice p {
  font-size:11px;
  line-height:1.5;
  color:#aab8c8;
  margin:0;
}

.rv-v2-yo-notice.read {
  opacity:.65;
}

@media(max-width:620px) {
  .rv-upcoming-grid {
    grid-template-columns:1fr;
  }

  .rv-v2-actions button {
    flex:1;
  }
}
`;

const asset = 'css/gg-rh-yo-v2.css';

if (fs.existsSync(at(asset))) {
  throw Error(
    'Ya existe ' + asset +
    '; no sobrescribo archivos ajenos.'
  );
}

originals.set(asset, null);
changes.set(asset, css);

for (const html of [
  'recursos-humanos.html',
  'yo.html'
]) {
  let src = read(html);

  src = change(
    src,
    '</head>',
    `<link rel="stylesheet" href="${asset}?v=2">
</head>`,
    'Hoja de estilos ' + html
  );

  if (html === 'recursos-humanos.html') {
    src = change(
      src,
      'src="js/recursos-humanos-vacaciones.js"',
      'src="js/recursos-humanos-vacaciones.js?v=2"',
      'Caché RH'
    );
  } else {
    src = change(
      src,
      'src="js/yo.js"',
      'src="js/yo.js?v=2"',
      'Caché YO'
    );
  }

  changes.set(html, src);
}

// VALIDACIONES PREVIAS

for (const [file, src] of changes) {
  if (file.endsWith('.js')) {
    new vm.Script(src, {filename:file});
  }

  if (
    file.endsWith('.html') &&
    !src.includes('</html>')
  ) {
    throw Error('HTML incompleto ' + file);
  }
}

// ESCRITURA CON RECUPERACIÓN.
// No se generan respaldos .bak ni carpetas backup.

const applied = [];

try {
  for (const [file, src] of changes) {
    const old = originals.get(file);

    const content = old &&
      old.toString().includes('\r\n')
        ? src.replace(/\n/g, '\r\n')
        : src;

    const bytes = Buffer.from(content);

    if (old?.equals(bytes)) continue;

    fs.mkdirSync(
      path.dirname(at(file)),
      {recursive:true}
    );

    applied.push(file);

    fs.writeFileSync(at(file), bytes);
  }
} catch (error) {
  for (const file of applied.reverse()) {
    try {
      const old = originals.get(file);

      if (old === null) {
        fs.rmSync(at(file), {force:true});
      } else {
        fs.writeFileSync(at(file), old);
      }
    } catch (e) {
      console.error(
        'Recuperación pendiente',
        file,
        e.message
      );
    }
  }

  throw error;
}

console.log(
  '✓ RH/YO V2: ' + applied.length +
  ' archivos. Sin respaldos .bak.'
);

console.log(
  '✓ Próximas vacaciones agrupadas, ' +
  'selección de días sueltos, ' +
  'botones arriba y campanita.'
);

console.log(
  '✓ La función SQL de guardado queda intacta; ' +
  'Supabase valida el saldo.'
);
