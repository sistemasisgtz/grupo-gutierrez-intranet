/* AJUSTES DE CONTROL FINANCIERO Y SOLICITUDES */

(() => {
  "use strict";

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  const money = value =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN"
    }).format(Number(value || 0));

  const escape = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  document.addEventListener("ggfinance:ready", () => {
    const fin = window.GGFinance;
    if (!fin) return;

    if (document.body.classList.contains(
      "control-finance-page"
    )) {
      initControl(fin);
    }

    if (document.body.classList.contains(
      "payment-request-page"
    )) {
      initPayments(fin);
    }
  }, { once: true });

  // ========================================
  // SOLICITUDES: ELEGIR ISGTZ O JD
  // ========================================

  function initPayments(fin) {
    const original = fin.openModal;

    fin.openModal = function(config) {
      if (!config?.body?.includes(
        'id="paymentNewRequestForm"'
      )) {
        return original(config);
      }

      const onOpen = config.onOpen;

      return original({
        ...config,
        onOpen(root) {
          onOpen?.(root);
          enhancePaymentForm(fin, root);
        }
      });
    };
  }

  function enhancePaymentForm(fin, root) {
    const form = $("#paymentNewRequestForm", root);

    const dateField = $("#paymentRequestDate", form)
      ?.closest(".finance-field");

    const idField = dateField?.nextElementSibling;
    const groupField = idField?.nextElementSibling;

    const idInput = $("input[readonly]", idField);
    const oldGroupInput = $("input[readonly]", groupField);

    if (!form || !idInput || !oldGroupInput) return;

    const originalGroup = fin.state.myGroups.find(
      g => g.group_id === fin.state.currentGroupId
    );

    if (!originalGroup || !["ISGTZ", "JD"].includes(
      String(originalGroup.prefix).toUpperCase()
    )) {
      return;
    }

    const groups = fin.state.myGroups.filter(
      g => ["ISGTZ", "JD"].includes(
        String(g.prefix).toUpperCase()
      )
    );

    const select = document.createElement("select");
    select.id = "paymentRequestGroupChoice";
    select.required = true;

    select.innerHTML = groups.map(g => `
      <option value="${escape(g.group_id)}">
        ${escape(g.group_name)} · ${escape(g.prefix)}
      </option>
    `).join("");

    select.value = originalGroup.group_id;
    oldGroupInput.replaceWith(select);

    const hint = document.createElement("small");
    hint.className = "finance-help gg-form-hint";
    hint.textContent =
      "Elige la empresa. El folio se genera al enviar.";

    select.after(hint);

    const catalogNames = [
      ["paymentRequester", "requester"],
      ["paymentProvider", "provider"],
      ["paymentClient", "client"]
    ];

    const message = $("#paymentNewRequestMessage", root);

    const submit = $(
      'button[type="submit"][form="paymentNewRequestForm"]',
      root
    );

    let ready = true;
    let sequence = 0;
    let activeId = originalGroup.group_id;

    function preview() {
      const group = groups.find(
        g => g.group_id === select.value
      );

      idInput.value =
        `${group?.prefix || ""}-AUTOMÁTICO`;

      const kicker = $(".finance-modal-header span", root);

      if (kicker) {
        kicker.textContent =
          group?.group_name || "SOLICITUD";
      }
    }

    select.addEventListener("change", async () => {
      const requestNumber = ++sequence;

      ready = false;
      select.disabled = true;

      if (submit) submit.disabled = true;

      message.textContent =
        "Cargando catálogos del grupo...";

      preview();

      try {
        const entries = await fin.loadGroupEntries(
          select.value
        );

        if (
          requestNumber !== sequence ||
          !form.isConnected
        ) return;

        for (const [id, type] of catalogNames) {
          const target = $(`#${id}`, form);

          const filtered = entries.filter(
            e => e.entry_type === type
          );

          if (!target || !filtered.length) {
            throw new Error(
              `Falta configurar ${type} en este grupo.`
            );
          }

          target.innerHTML =
            '<option value="">Selecciona...</option>' +
            filtered.map(e => `
              <option value="${escape(e.id)}">
                ${escape(e.name)}
              </option>
            `).join("");
        }

        activeId = select.value;
        ready = true;
        message.textContent = "";

      } catch (error) {
        if (requestNumber !== sequence) return;

        message.textContent =
          error.message ||
          "No se pudieron cargar los catálogos.";

      } finally {
        if (requestNumber === sequence) {
          select.disabled = false;

          if (submit) {
            submit.disabled = !ready;
          }
        }
      }
    });

    form.addEventListener("submit", event => {
      if (!ready || select.value !== activeId) {
        event.preventDefault();
        event.stopImmediatePropagation();

        message.textContent =
          "Espera a que carguen los catálogos.";

        return;
      }

      if (!groups.some(
        g => g.group_id === activeId
      )) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      // La RPC original conserva el control de permisos.
      fin.state.currentGroupId = activeId;

      const globalSelect = $("#paymentGroupSelect");

      if (globalSelect) {
        globalSelect.value = activeId;
      }

    }, true);

    preview();
  }

  // ========================================
  // CONTROL FINANCIERO
  // ========================================

  function initControl(fin) {
    document.addEventListener(
      "ggfinance:control-ready",
      () => {
        if (!fin.state.isAdmin) return;

        configureFinancialQuarters(fin);
        configureCredits(fin);
        configureHrUsers(fin);
        normalizeReportTables();
      },
      { once: true }
    );
  }

  // ========================================
  // FILTRO POR TRIMESTRE
  // ========================================

  function configureFinancialQuarters(fin) {
    const year = $("#financeFinancialYear");
    const controls = year?.closest(
      ".finance-analysis-controls"
    );

    if (!year || !controls) return;

    const holder = document.createElement("label");
    holder.className = "gg-quarter-control";

    holder.innerHTML = `
      <span>Mostrar</span>
      <select id="financeQuarterChoice">
        <option value="all">Todos los trimestres</option>
        <option value="1">Trimestre 1 · Ene–Mar</option>
        <option value="2">Trimestre 2 · Abr–Jun</option>
        <option value="3">Trimestre 3 · Jul–Sep</option>
        <option value="4">Trimestre 4 · Oct–Dic</option>
      </select>
    `;

    controls.append(holder);

    const choice = $("#financeQuarterChoice");
    const byGroup = $("#financeFinancialByGroup");
    const monthlyTable = $("#financeFinancialMonthlyTable");
    const chart = $("#financeFinancialMonthlyChart");

    const months = [
      "ENE", "FEB", "MAR", "ABR",
      "MAY", "JUN", "JUL", "AGO",
      "SEP", "OCT", "NOV", "DIC"
    ];

    const total = values =>
      values.reduce(
        (n, r) => n + Number(r.actual_amount || 0),
        0
      );

    function render() {
      const q = choice.value;

      $("#financeQuarterCards")
        ?.querySelectorAll(".finance-quarter-card")
        .forEach((card, i) => {
          card.classList.toggle(
            "gg-quarter-active",
            q !== "all" && Number(q) === i + 1
          );
        });

      if (q === "all") return;

      const quarter = Number(q);
      const yr = Number(year.value);
      const start = (quarter - 1) * 3 + 1;

      const requests = (
        window.GGFinanceControl?.getRequests() || []
      ).filter(r =>
        r.payment_confirmed === true &&
        r.payment_date &&
        r.actual_amount != null &&
        Number(r.payment_year) === yr &&
        Number(r.payment_month) >= start &&
        Number(r.payment_month) < start + 3
      );

      const byId = new Map();

      for (const r of requests) {
        const key = String(r.group_id);

        if (!byId.has(key)) {
          byId.set(key, {
            name: r.group_name_snapshot || "Sin grupo",
            cost: 0,
            expense: 0,
            total: 0
          });
        }

        const v = Number(r.actual_amount || 0);
        const obj = byId.get(key);

        if (r.movement_type === "COSTO") {
          obj.cost += v;
        }

        if (r.movement_type === "GASTO") {
          obj.expense += v;
        }

        obj.total += v;
      }

      const groups = [...byId.values()]
        .sort((a, b) => b.total - a.total);

      byGroup.innerHTML = `
        <table class="finance-table compact-table">
          <thead>
            <tr>
              <th>Grupo</th>
              <th>Costo</th>
              <th>Gasto</th>
              <th>Total pagado</th>
            </tr>
          </thead>
          <tbody>
            ${groups.map(g => `
              <tr>
                <td>${escape(g.name)}</td>
                <td class="finance-money">${money(g.cost)}</td>
                <td class="finance-money">${money(g.expense)}</td>
                <td class="finance-money">${money(g.total)}</td>
              </tr>
            `).join("") || `
              <tr>
                <td colspan="4">
                  Sin pagos confirmados en el trimestre.
                </td>
              </tr>
            `}
          </tbody>
          <tfoot>
            <tr>
              <th>Total</th>
              <th class="finance-money">
                ${money(groups.reduce((n,g)=>n+g.cost,0))}
              </th>
              <th class="finance-money">
                ${money(groups.reduce((n,g)=>n+g.expense,0))}
              </th>
              <th class="finance-money">
                ${money(total(requests))}
              </th>
            </tr>
          </tfoot>
        </table>
      `;

      const rows = [start, start+1, start+2].map(
        month => {
          const records = requests.filter(
            r => Number(r.payment_month) === month
          );

          return {
            name: months[month-1],
            cost: total(records.filter(
              r => r.movement_type === "COSTO"
            )),
            expense: total(records.filter(
              r => r.movement_type === "GASTO"
            )),
            total: total(records)
          };
        }
      );

      monthlyTable.innerHTML = `
        <table class="finance-table compact-table">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Costo</th>
              <th>Gasto</th>
              <th>Total pagado</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${r.name}</td>
                <td class="finance-money">${money(r.cost)}</td>
                <td class="finance-money">${money(r.expense)}</td>
                <td class="finance-money">${money(r.total)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;

      const maximum = Math.max(
        1,
        ...rows.map(r => r.total),
        ...rows.map(r => r.cost),
        ...rows.map(r => r.expense)
      );

      chart.innerHTML = `
        <div class="gg-quarter-bars"
             role="img"
             aria-label="Costos, gastos y total pagado
                         del trimestre ${q}">
          ${rows.map(r => `
            <div class="gg-quarter-month">
              <div class="gg-quarter-barset">
                <div
                  class="gg-quarter-bar cost"
                  style="height:${100*r.cost/maximum}%"
                  title="Costos ${escape(money(r.cost))}">
                </div>
                <div
                  class="gg-quarter-bar expense"
                  style="height:${100*r.expense/maximum}%"
                  title="Gastos ${escape(money(r.expense))}">
                </div>
                <div
                  class="gg-quarter-bar total"
                  style="height:${100*r.total/maximum}%"
                  title="Total ${escape(money(r.total))}">
                </div>
              </div>
              <strong>${r.name}</strong>
              <small>${money(r.total)}</small>
            </div>
          `).join("")}
        </div>
      `;

      normalizeReportTables();
    }

    choice.addEventListener("change", () => {
      if (choice.value === "all") {
        year.dispatchEvent(
          new Event("change", { bubbles: true })
        );
      }
      render();
    });

    year.addEventListener("change", render);

    document.addEventListener(
      "ggfinance:requests-updated",
      render
    );
  }

  // ========================================
  // NUEVA PESTAÑA: COMPRAS A CREDITO
  // ========================================

  function configureCredits(fin) {
    const nav = $(
      ".control-finance-page .finance-tabbar"
    );

    const browser = $(
      ".control-finance-page .finance-browser"
    );

    if (!nav || !browser) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "finance-tab";
    button.dataset.financeTab = "creditos";

    button.innerHTML = `
      <span class="finance-tab-dot"></span>
      Compras a crédito
    `;

    nav.append(button);

    const panel = document.createElement("section");
    panel.className = "finance-panel";
    panel.dataset.financePanel = "creditos";

    panel.innerHTML = `
      <div class="finance-section-heading">
        <div>
          <span class="finance-kicker">
            PENDIENTES DE PAGO
          </span>
          <h2>Compras a crédito</h2>
          <p>
            Por grupo y proveedor. Solo solicitudes
            con método Crédito y pago no confirmado.
          </p>
        </div>

        <button class="finance-button"
                type="button"
                id="ggRefreshCredits">
          ↻ Actualizar
        </button>
      </div>

      <div class="gg-credit-summary"
           id="ggCreditSummary"></div>

      <div class="finance-table-scroll"
           id="ggCreditTable"></div>
    `;

    browser.append(panel);

    button.addEventListener("click", () => {
      nav.querySelectorAll("[data-finance-tab]")
        .forEach(el => el.classList.toggle(
          "active", el === button
        ));

      browser.querySelectorAll("[data-finance-panel]")
        .forEach(el => el.classList.toggle(
          "active", el === panel
        ));

      refresh();
    });

    $("#ggRefreshCredits").addEventListener(
      "click",
      refresh
    );

    document.addEventListener(
      "ggfinance:requests-updated",
      () => {
        if (panel.classList.contains("active")) {
          refresh();
        }
      }
    );

    let run = 0;

    async function refresh() {
      const seq = ++run;
      const host = $("#ggCreditTable");

      host.textContent =
        "Consultando solicitudes a crédito...";

      const { data, error } = await fin.db.rpc(
        "finance_credit_summary"
      );

      if (seq !== run) return;

      if (error) {
        host.textContent =
          "Error al consultar créditos: " +
          error.message;
        return;
      }

      const items = data || [];

      const amount = items.reduce(
        (n,r) => n + Number(r.total_amount || 0),
        0
      );

      const requests = items.reduce(
        (n,r) => n + Number(r.request_count || 0),
        0
      );

      $("#ggCreditSummary").innerHTML = `
        <div>
          <small>IMPORTE PENDIENTE</small>
          <strong>${money(amount)}</strong>
        </div>
        <div>
          <small>SOLICITUDES</small>
          <strong>${requests}</strong>
        </div>
        <div>
          <small>PROVEEDORES POR GRUPO</small>
          <strong>${items.length}</strong>
        </div>
      `;

      host.innerHTML = `
        <table class="finance-table gg-credit-table">
          <thead>
            <tr>
              <th>Empresa / grupo</th>
              <th>Proveedor</th>
              <th>Solicitudes</th>
              <th>Monto sin confirmar</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(r => `
              <tr>
                <td>${escape(r.group_name)}</td>
                <td>${escape(r.provider_name)}</td>
                <td class="finance-money">
                  ${Number(r.request_count)}
                </td>
                <td class="finance-money">
                  ${money(r.total_amount)}
                </td>
              </tr>
            `).join("") || `
              <tr>
                <td colspan="4">
                  No hay solicitudes a crédito
                  sin confirmar.
                </td>
              </tr>
            `}
          </tbody>
          <tfoot>
            <tr>
              <th colspan="2">TOTAL</th>
              <th class="finance-money">
                ${requests}
              </th>
              <th class="finance-money">
                ${money(amount)}
              </th>
            </tr>
          </tfoot>
        </table>
      `;

      normalizeReportTables();
    }
  }

  // ========================================
  // USUARIOS: NOMBRE Y AREA DESDE RH
  // ========================================

  function configureHrUsers(fin) {
    let directory = new Map();

    const decorate = host => {
      if (!host) return;

      host.querySelectorAll("label.finance-checkbox")
        .forEach(label => {
          const input = $(
            'input[type="checkbox"]',
            label
          );

          const current = input &&
            directory.get(input.value);

          label.querySelector(".gg-hr-label")
            ?.remove();

          if (!current) return;

          const block = document.createElement("span");
          block.className = "gg-hr-label";

          const name = document.createElement("strong");
          name.textContent = current.full_name;

          const area = document.createElement("small");
          area.textContent =
            current.area || "Sin puesto asignado";

          block.append(name, area);
          label.append(block);
        });
    };

    fin.db.rpc("finance_hr_user_directory")
      .then(({ data, error }) => {
        if (error) {
          console.warn(
            "Directorio RH:",
            error.message
          );
          return;
        }

        directory = new Map(
          (data || []).map(p => [p.user_id, p])
        );

        decorate($("#financeGroupUsers"));
      });

    const original = fin.openModal;

    fin.openModal = function(config) {
      if (!config?.body?.includes(
        'id="financeGroupUsers"'
      )) {
        return original(config);
      }

      const onOpen = config.onOpen;

      return original({
        ...config,

        onOpen(root) {
          onOpen?.(root);

          const host = $("#financeGroupUsers", root);
          if (!host) return;

          const observer = new MutationObserver(
            () => decorate(host)
          );

          observer.observe(host, {
            childList: true
          });

          decorate(host);

          root.querySelector(
            "[data-finance-close-modal]"
          )?.addEventListener(
            "click",
            () => observer.disconnect(),
            { once: true }
          );
        }
      });
    };
  }

  // ========================================
  // ALINEACION DE REPORTES
  // ========================================

  function normalizeReportTables() {
    document.querySelectorAll(
      ".finance-page .finance-table"
    ).forEach(table => {
      const rows = [...table.tBodies]
        .flatMap(body => [...body.rows]);

      if (!rows.length || !table.tHead?.rows[0]) {
        return;
      }

      [...table.tHead.rows[0].cells]
        .forEach((th, i) => {
          const cells = rows.map(
            row => row.cells[i]
          ).filter(Boolean);

          if (
            cells.length &&
            cells.filter(c =>
              c.classList.contains("finance-money")
            ).length / cells.length > 0.65
          ) {
            th.classList.add("gg-numeric-heading");
          }
        });
    });
  }
})();
/* GG FINANZAS V2 · PAGOS RELACIONADOS */
(() => {
 'use strict';
 const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(v)||0);
 const key=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const cents=v=>Math.round(Number(v)*100);
 document.addEventListener('ggfinance:ready',install,{once:true});
 function install(){
  const fin=window.GGFinance;if(!fin?.state.isAdmin||!document.body.classList.contains('control-finance-page'))return;
  const nav=$('.finance-tabbar'),browser=$('.finance-browser');if(!nav||!browser||$('#ggRelatedPanel'))return;
  const button=document.createElement('button');button.className='finance-tab';button.type='button';button.dataset.financeTab='related';button.innerHTML='<span class="finance-tab-dot"></span>Pagos relacionados';nav.append(button);
  const panel=document.createElement('section');panel.className='finance-panel';panel.dataset.financePanel='related';panel.id='ggRelatedPanel';
  panel.innerHTML=`<div class="finance-section-heading"><div><span class="finance-kicker">SEGUIMIENTO OPERATIVO</span><h2>Pagos relacionados</h2><p>Localiza pagos confirmados que todavía tienen saldo por aplicar, referencias sin factura y solicitudes pendientes de relación.</p></div><button type="button" class="finance-button" id="ggRelatedRefresh">↻ Actualizar</button></div><div class="gg-related-filters"><label>Buscar<input id="ggRelatedSearch" type="search" placeholder="Folio, proyecto, cotización, proveedor, responsable…"></label><label>Empresa<select id="ggRelatedCompany"><option value="">Todas</option><option>LO</option><option>ISGTZ</option><option>JD</option></select></label><label>Situación<select id="ggRelatedStatus"><option value="open">Pendientes / por aplicar</option><option value="noinvoice">Sin factura relacionada</option><option value="unused">Sin aplicar</option><option value="partial">Parcialmente aplicado</option><option value="unverified">No incluido en relación</option><option value="done">Aplicado completamente</option><option value="all">Todas</option></select></label><label>Pago desde<input id="ggRelatedFrom" type="date"></label><label>Hasta<input id="ggRelatedTo" type="date"></label></div><p id="ggRelatedMsg" role="status"></p><div id="ggRelatedResults"></div>`;
  browser.append(panel);let docs={},sources={},errors={},rows=[],run=0;
  const active=()=>panel.classList.contains('active');
  button.onclick=()=>{nav.querySelectorAll('[data-finance-tab]').forEach(b=>b.classList.toggle('active',b===button));browser.querySelectorAll('[data-finance-panel]').forEach(p=>p.classList.toggle('active',p===panel));refresh();};
  $('#ggRelatedRefresh').onclick=refresh;
  ['ggRelatedSearch','ggRelatedCompany','ggRelatedStatus','ggRelatedFrom','ggRelatedTo'].forEach(id=>$('#'+id).addEventListener('input',render));
  document.addEventListener('ggfinance:requests-updated',()=>{if(active())refresh()});
  async function refresh(){const seq=++run;$('#ggRelatedMsg').textContent='Consultando ambos sistemas…';$('#ggRelatedRefresh').disabled=true;const nextDocs={},nextSources={},nextErrors={};
   async function call(name,scope){const {data,error}=await fin.db.rpc(name,{p_scope:scope});if(error)throw error;return data;}
   await Promise.all(['LO','GG'].map(async area=>{const [d,s]=await Promise.allSettled([call('wf_invoices',area),call('wf_sources',area)]);if(d.status==='fulfilled'&&Array.isArray(d.value?.payments)&&Array.isArray(d.value?.invoices))nextDocs[area]=d.value;else nextErrors[area]='Relaciones: '+(d.reason?.message||'Respuesta no válida');if(s.status==='fulfilled'&&Array.isArray(s.value))nextSources[area]=s.value;else nextErrors[area]=(nextErrors[area]?nextErrors[area]+' · ':'')+'Referencias: '+(s.reason?.message||'Respuesta no válida');}));
   if(seq!==run)return;docs=nextDocs;sources=nextSources;errors=nextErrors;build();$('#ggRelatedRefresh').disabled=false;render();
  }
  function build(){const ctrl=window.GGFinanceControl;const requests=ctrl?.getRequests?.()||[],groups=ctrl?.getGroups?.()||[];const byId=new Map(requests.map(r=>[r.id,r]));const byGroup=new Map(groups.map(g=>[g.id,g.prefix]));rows=[];
   for(const area of ['LO','GG']){const d=docs[area];if(!d)continue;const seen=new Set();for(const p of d.payments){if(!['LO','ISGTZ','JD'].includes(p.group_code))continue;const r=byId.get(p.id);const actual=p.actual==null?NaN:cents(p.actual),used=p.used==null?NaN:cents(p.used);if(!Number.isFinite(actual)||!Number.isFinite(used))continue;seen.add(p.id);const inv=d.invoices.filter(i=>i.link&&i.group_code===p.group_code&&i.source_folio===p.project);const source=(sources[area]||[]).find(x=>String(x.folio)===String(p.project));let status=used>=actual?'done':!inv.length?'noinvoice':used>0?'partial':'unused';rows.push({area,code:p.group_code,project:p.project,source,p,r,inv,status,actual,used,available:Math.max(0,actual-used)});}
    // Confirmados visibles a Finanzas pero ausentes de la RPC de relaciones: no se supone un saldo.
    for(const r of requests){const code=String(byGroup.get(r.group_id)||'').toUpperCase();if(!r.payment_confirmed||seen.has(r.id)||!(area==='LO'?code==='LO':['ISGTZ','JD'].includes(code)))continue;const source=(sources[area]||[]).find(x=>String(x.folio)===String(r.project));rows.push({area,code,project:r.project,source,r,inv:[],status:'unverified',actual:r.actual_amount==null?NaN:cents(r.actual_amount),used:null,available:null});}
   }
  }
  const label={noinvoice:'Sin factura relacionada',unused:'Por aplicar',partial:'Aplicación parcial',unverified:'No incluido en relación · verificar',done:'Aplicado completamente'};
  function render(){const q=key($('#ggRelatedSearch').value),company=$('#ggRelatedCompany').value,status=$('#ggRelatedStatus').value,from=$('#ggRelatedFrom').value,to=$('#ggRelatedTo').value;const filtered=rows.filter(x=>{const r=x.r||{},date=String(r.payment_date||'').slice(0,10);return (!company||x.code===company)&&(status==='all'||(status==='open'?x.status!=='done':status===x.status))&&(!from||date&&date>=from)&&(!to||date&&date<=to)&&key([x.code,x.project,x.source?.title,x.source?.agent,x.source?.creator,r.request_folio,x.p?.folio,r.requester_name,r.provider_name,r.client_name,r.created_by_email,r.invoice_concept,...x.inv.map(i=>i.folio)].join(' ')).includes(q);});
   $('#ggRelatedMsg').textContent=filtered.length+' solicitudes visibles'+(Object.keys(errors).length?' · '+Object.entries(errors).map(([a,e])=>a+': '+e).join(' | '):'');
   const html=['LO','GG'].map(area=>{if(company&&(area==='LO'?company!=='LO':company==='LO'))return '';const visible=filtered.filter(x=>x.area===area);const grouped=new Map();for(const x of visible){const k=x.code+'|'+(x.project||'');if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(x);}return `<section class="gg-related-company"><h3>${area==='LO'?'LO · Proyectos':'JD e ISGTZ · Cotizaciones'} <small>${visible.length} solicitudes</small></h3>${!docs[area]?'<p>No se pudo consultar esta empresa; no se interpreta como saldo cero.</p>':!visible.length?'<p>No hay solicitudes que coincidan con estos filtros.</p>':[...grouped.values()].sort((a,b)=>Math.max(...b.map(x=>x.available??-1))-Math.max(...a.map(x=>x.available??-1))).map(group=>{const first=group[0],known=group.filter(x=>x.available!==null),total=known.reduce((s,x)=>s+x.available,0);return `<div class="gg-related-group"><header><div><small>${esc(first.code)} · ${esc(first.project||'Sin referencia de proyecto/cotización')}</small><h4>${esc(first.source?.title||first.project||'Referencia sin identificar')}</h4><small>${esc([first.source?.agent&&'Agente: '+first.source.agent,first.source?.creator&&'Creó: '+first.source.creator].filter(Boolean).join(' · '))}</small></div><strong>${known.length?'Por aplicar: '+money(total/100):'Saldo por verificar'}</strong></header>${group.map(x=>{const r=x.r||{},p=x.p||{};const fields=[['Solicitante',r.requester_name],['Proveedor',r.provider_name],['Cliente',r.client_name],['Capturó',r.created_by_email],['Concepto',r.invoice_concept],['Fecha de pago',r.payment_date],['Método',r.payment_method_requested],['Factura capturada',r.invoice_folio],['Comentarios',r.additional_comments]];return `<details class="gg-related-row"><summary><span><b>${esc(r.request_folio||p.folio||'Solicitud')}</b><small>${esc(r.requester_name||r.created_by_email||'Responsable no disponible')} · ${esc(r.provider_name||'')}</small></span><span class="gg-related-state" data-state="${x.status}">${label[x.status]}</span><span><small>Pago confirmado</small><b>${Number.isFinite(x.actual)?money(x.actual/100):'—'}</b></span><span><small>Por aplicar</small><b>${x.available===null?'Verificar':money(x.available/100)}</b></span></summary><div class="gg-related-detail">${fields.filter(f=>f[1]!=null&&f[1]!=='').map(f=>`<div><small>${esc(f[0])}</small><span>${esc(f[1])}</span></div>`).join('')}<div><small>Aplicado</small><span>${x.used===null?'Sin información':money(x.used/100)}</span></div><div><small>Facturas vinculadas a la referencia</small><span>${x.inv.length?x.inv.map(i=>esc(i.folio)+' · '+money(i.applied)+' / '+money(i.total)).join(' | '):'No identificadas en esta consulta'}</span></div></div></details>`;}).join('')}</div>`;}).join('')}</section>`;}).join('');$('#ggRelatedResults').innerHTML=html;
  }
 }
})();
