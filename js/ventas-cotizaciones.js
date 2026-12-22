(() => {

"use strict";

let s=null;
let quotes=[];

document.addEventListener(
    "ggsales:ready",
    async ()=>{
        s=window.GGSales;
        renderPanel();
        await loadQuotes();
    }
);

async function loadQuotes(){
    const {data,error}=await window.GGPage15.fetchAll(()=>s.db.from("sales_quotes").select("*").order("quote_date",{ascending:false}).order("created_at",{ascending:false}).order("id"));

    if(error){
        s.toast(error.message,true);
        return;
    }

    quotes=data||[];

    renderList();
}

function renderPanel(){
    const host=document.getElementById("salesQuotesApp");

    if(!host||!s)return;

    host.innerHTML=`
        <div class="sales-section-head">

            <div>
                <span>INGRESOS · PROPUESTAS</span>
                <h2>Cotizaciones</h2>
                <p>Genera, edita, copia, autoriza y descarga cotizaciones comerciales.</p>
            </div>

            <div class="sales-actions">
                <button class="sales-btn" id="salesClientsBtn">Clientes</button>
                <button class="sales-btn" id="salesAgentsBtn">Agentes</button>
                <button class="sales-btn" id="salesDependenciesBtn">Dependencias</button>
                <button class="sales-btn" id="salesCompaniesBtn">Empresas</button>
                <button class="sales-btn" id="salesQuoteFormatsBtn">Formatos</button>
                <button class="sales-btn" id="salesCancelledBtn">Canceladas</button>
                <button class="sales-btn primary" id="salesNewQuoteBtn">+ Nueva cotización</button>
            </div>

        </div>

        <div class="sales-toolbar six">

            <input
                id="salesQuoteSearch"
                type="search"
                placeholder="Buscar folio, cliente, agente, usuario..."
            >

            <select id="salesQuoteAgentFilter">
                <option value="">Todos los agentes</option>
                ${
                    s.state.agents.map(agent=>`
                        <option value="${agent.id}">
                            ${s.escapeHtml(agent.name)}
                        </option>
                    `).join("")
                }
            </select>

<select id="salesQuoteStatusFilter">
    <option value="">Todos los estatus</option>
    <option value="pending">Pendiente</option>
    <option value="remissioned">Remisionado</option>
    <option value="cancelled">Cancelada</option>
</select>

            <select id="salesQuoteClientFilter">
                <option value="">Todos los clientes</option>
                ${
                    s.state.clients.map(client=>`
                        <option value="${client.id}">
                            ${s.escapeHtml(client.legal_name)}
                        </option>
                    `).join("")
                }
            </select>

            <input id="salesQuoteFrom" type="date">

            <input id="salesQuoteTo" type="date">

        </div>

        <div class="sales-surface">

            <div class="sales-surface-head">
                <div>
                    <span>CONCENTRADO</span>
                    <strong id="salesQuoteCount">0 cotizaciones</strong>
                </div>
            </div>

            <div
                id="salesQuoteList"
                class="sales-table-wrap"
            >
            </div>

        </div>
    `;

    host.querySelector("#salesClientsBtn").onclick=
        ()=>GGSalesCatalogs.openClients();

    host.querySelector("#salesAgentsBtn").onclick=
        ()=>GGSalesCatalogs.openAgents();

    host.querySelector("#salesDependenciesBtn").onclick=
        ()=>GGSalesQuoteV3.openDependencies();

    host.querySelector("#salesCompaniesBtn").onclick=
        ()=>GGSalesCatalogs.openCompanies();

    host.querySelector("#salesQuoteFormatsBtn").onclick=
        ()=>GGSalesCatalogs.openFormats("quote");

    host.querySelector("#salesCancelledBtn").onclick=
        openCancelled;

    host.querySelector("#salesNewQuoteBtn").onclick=
        ()=>openQuoteForm();

    [
        "salesQuoteSearch",
        "salesQuoteAgentFilter",
        "salesQuoteStatusFilter",
        "salesQuoteClientFilter",
        "salesQuoteFrom",
        "salesQuoteTo"
    ].forEach(id=>{
        const node=host.querySelector(`#${id}`);
        node.oninput=renderList;
        node.onchange=renderList;
    });

    host.querySelector("#salesQuoteList").onclick=listClick;

    renderList();
}

function filtered(){
    const search=s.normalize(value("salesQuoteSearch"));
    const agent=value("salesQuoteAgentFilter");
    const status=value("salesQuoteStatusFilter");
    const client=value("salesQuoteClientFilter");
    const from=value("salesQuoteFrom");
    const to=value("salesQuoteTo");

    return quotes.filter(quote=>{

        if(
            agent
            &&
            quote.agent_id!==agent
        ){
            return false;
        }

if (
    status &&
    quoteDisplayStatus(quote) !== status
) {
    return false;
}

        if(
            client
            &&
            quote.client_id!==client
        ){
            return false;
        }

        if(
            from
            &&
            quote.quote_date<from
        ){
            return false;
        }

        if(
            to
            &&
            quote.quote_date>to
        ){
            return false;
        }

        if(search){
            const haystack=s.normalize(
                `
                    ${quote.folio}
                    ${quote.agent_snapshot}
                    ${quote.client_snapshot?.legal_name||""}
                    ${quote.created_by_email}
                `
            );

            if(!haystack.includes(search)){
                return false;
            }
        }

        return true;
    });
}

function renderList(){
    const host=document.getElementById("salesQuoteList");
    if(!host)return;

    const rows=filtered();

    const count=document.getElementById("salesQuoteCount");

    if(count){
        count.textContent=
            `${rows.length} cotización${rows.length===1?"":"es"}`;
    }

    host.innerHTML=rows.length
        ?`
        <table class="sales-table">

            <thead>
                <tr>
                    <th>Folio</th>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Agente</th>
                    <th>Usuario</th>
                    <th>Estatus</th>
                    <th>Total</th>
                    <th>Acciones</th>
                </tr>
            </thead>

            <tbody>

                ${rows.map(quote=>`
                    <tr>

                        <td>
                            <strong>
                                ${s.escapeHtml(quote.folio)}
                            </strong>
                        </td>

                        <td>
                            ${s.date(quote.quote_date)}
                        </td>

                        <td>
                            ${s.escapeHtml(quote.client_snapshot?.legal_name||"—")}
                        </td>

                        <td>
                            ${s.escapeHtml(quote.agent_snapshot||"—")}
                        </td>

                        <td>
                            ${s.escapeHtml(quote.created_by_email)}
                        </td>

                        <td>
                            <span class="sales-status ${quoteDisplayStatus(quote)}">
    ${statusLabel(quoteDisplayStatus(quote))}
</span>
                        </td>

                        <td class="money">
                            ${totalsSummary(quote.totals)}
                        </td>

                        <td class="actions">

                            <button class="sales-mini gg4-eye" data-q-preview="${quote.id}" title="Vista previa" aria-label="Vista previa"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button>
                            <button
                                class="sales-mini"
                                data-q-pdf="${quote.id}"
                            >
                                PDF
                            </button>

                            <button
                                class="sales-mini"
                                data-q-edit="${quote.id}"
                            >
                                Editar
                            </button>

                            <button
                                class="sales-mini"
                                data-q-copy="${quote.id}"
                            >
                                Copiar
                            </button>


                            ${
                                quote.status!=="cancelled"

                                    ?

                                    `
                                        <button
                                            class="sales-mini danger"
                                            data-q-cancel="${quote.id}"
                                        >
                                            Cancelar
                                        </button>
                                    `

                                    :

                                    `
                                        <button
                                            class="sales-mini danger"
                                            data-q-delete="${quote.id}"
                                        >
                                            Eliminar
                                        </button>
                                    `
                            }

                        </td>

                    </tr>
                `).join("")}

            </tbody>

        </table>
        `
        :
        `
            <div class="sales-empty">
                No hay cotizaciones con estos filtros.
            </div>
        `;
}

async function listClick(event){
    const button=event.target.closest(
        `
            [data-q-preview],
            [data-q-pdf],
            [data-q-edit],
            [data-q-copy],
            [data-q-status],
            [data-q-cancel],
            [data-q-delete]
        `
    );

    if(!button)return;

    const id=
        button.dataset.qPreview || button.dataset.qPdf
        ||
        button.dataset.qEdit
        ||
        button.dataset.qCopy
        ||
        button.dataset.qStatus
        ||
        button.dataset.qCancel
        ||
        button.dataset.qDelete;

    const quote=quotes.find(item=>item.id===id);

    if(!quote)return;

    try{

        if(button.dataset.qPreview){
            await showQuotePreview(()=>GGSalesPDF.quote(id,true));
            return;
        }
        if(button.dataset.qPdf){
            await GGSalesPDF.quote(id);
            return;
        }

        if(button.dataset.qEdit){
            const items=await fetchItems(id);

            openQuoteForm(
                quote,
                items,
                false
            );

            return;
        }

        if(button.dataset.qCopy){
            const items=await fetchItems(id);

            openQuoteForm(
                quote,
                items,
                true
            );

            return;
        }

        if(button.dataset.qStatus){
            openStatus(quote);
            return;
        }

        if(button.dataset.qCancel){
            if(
                confirm(
                    `¿Cancelar ${quote.folio}?`
                )
            ){
                await updateStatus(
                    id,
                    "cancelled"
                );
            }

            return;
        }

        if(button.dataset.qDelete){
            if(
                confirm(
                    `¿Eliminar ${quote.folio}? Quedará en el registro de Canceladas sin PDF.`
                )
            ){
                const {
                    error
                }=await s.db.rpc(
                    "sales_delete_quote",
                    {
                        p_quote_id:id
                    }
                );

                if(error)throw error;

                await loadQuotes();

                s.toast(
                    "Cotización eliminada y archivada."
                );
            }
        }

    }catch(error){
        console.error(error);
        s.toast(error.message,true);
    }
}

async function fetchItems(id){
    const {
        data,
        error
    }=await s.db
        .from("sales_quote_items")
        .select("*")
        .eq("quote_id",id)
        .order("position");

    if(error)throw error;

    return data||[];
}

function openStatus(quote){
    s.openModal({
        kicker:quote.folio,
        title:"Estatus de cotización",
        body:`
            <div class="sales-field">
                <label>Estatus</label>

                <select id="salesQuoteStatus">

                    <option
                        value="pending"
                        ${quote.status==="pending"?"selected":""}
                    >
                        Pendiente
                    </option>

                    <option
                        value="approved"
                        ${quote.status==="approved"?"selected":""}
                    >
                        Aprobada
                    </option>

                    <option
                        value="rejected"
                        ${quote.status==="rejected"?"selected":""}
                    >
                        Rechazada
                    </option>

                </select>

            </div>

            <div
                id="salesQuoteStatusMsg"
                class="sales-form-msg"
            >
            </div>
        `,
        footer:`
            <button class="sales-btn" data-close-status>
                Cancelar
            </button>

            <button class="sales-btn primary" data-save-status>
                Guardar
            </button>
        `,
        onOpen:root=>{
            root.querySelector("[data-close-status]").onclick=s.closeModal;

            root.querySelector("[data-save-status]").onclick=async()=>{
                try{
                    await updateStatus(
                        quote.id,
                        value("salesQuoteStatus")
                    );

                    s.closeModal();
                }catch(error){
                    document.getElementById("salesQuoteStatusMsg").textContent=error.message;
                }
            };
        }
    });
}

async function updateStatus(id,status){
    const {
        error
    }=await s.db.rpc(
        "sales_set_quote_status",
        {
            p_quote_id:id,
            p_status:status
        }
    );

    if(error)throw error;

    await loadQuotes();

    s.toast(
        "Estatus actualizado."
    );
}

async function openCancelled(){
    const {
        data:archived,
        error
    }=await s.db
        .from("sales_deleted_quotes")
        .select("*")
        .order(
            "deleted_at",
            {
                ascending:false
            }
        );

    if(error){
        s.toast(error.message,true);
        return;
    }

    const active=quotes.filter(
        quote=>quote.status==="cancelled"
    );

    s.openModal({
        title:"Canceladas",
        wide:true,
        body:`
            <div class="sales-list">

                <div class="sales-subtitle">
                    CANCELADAS AÚN EN CONCENTRADO
                </div>

                ${
                    active.map(quote=>`
                        <article class="sales-list-row">
                            <div>
                                <strong>${s.escapeHtml(quote.folio)}</strong>
                                <small>
                                    ${s.escapeHtml(quote.client_snapshot?.legal_name||"")}
                                    ·
                                    ${s.date(quote.quote_date)}
                                </small>
                            </div>

                            <span class="sales-status cancelled">
                                Cancelada
                            </span>
                        </article>
                    `).join("")
                    ||
                    `<div class="sales-empty">Ninguna.</div>`
                }

                <div class="sales-subtitle">
                    ELIMINADAS · SIN PDF
                </div>

                ${
                    (archived||[]).map(item=>`
                        <article class="sales-list-row">
                            <div>
                                <strong>${s.escapeHtml(item.folio)}</strong>
                                <small>
                                    Eliminada
                                    ${s.dateTime(item.deleted_at)}
                                    ·
                                    ${s.escapeHtml(item.deleted_by_email||"")}
                                </small>
                            </div>

                            <span>
                                Registro histórico
                            </span>
                        </article>
                    `).join("")
                    ||
                    `<div class="sales-empty">Ninguna eliminada.</div>`
                }

            </div>
        `
    });
}

function openQuoteForm(base=null,items=[],copy=false){
    const editing=Boolean(base)&&!copy;
    const previousCompany=base?.company_id || base?.company_snapshot?.id || s.state.companies.find(c=>c.name===base?.company_snapshot?.name)?.id || s.state.formats.find(f=>f.id===base?.format_id)?.company_id;
    const companies=s.state.companies.filter(c=>c.active!==false || c.id===previousCompany);
    if(previousCompany && !companies.some(c=>c.id===previousCompany) && base?.company_snapshot) companies.push({...base.company_snapshot,id:previousCompany});

    const title=copy
        ?`Copiar ${base.folio}`
        :editing
            ?`Editar ${base.folio}`
            :"Nueva cotización";

    s.openModal({
        title,
        xwide:true,
        body:`
            <form id="salesQuoteForm">

                ${
                    !base
                        ?`
                            <div
                                class="sales-actions"
                                style="margin-bottom:10px"
                            >
                                <button
                                    type="button"
                                    class="sales-btn"
                                    id="salesQCopyPicker"
                                >
                                    Copiar otra cotización
                                </button>
                            </div>
                        `
                        :""
                }

                <section class="gg4-section gg4-header"><div class="gg4-section-title">01 · Datos de la cotización</div>
                <div class="sales-grid three gg4-grid">

                    <div class="sales-field">
                        <label>Agente *</label>
                        <select id="salesQAgent" required>
                            ${options(s.state.agents,"name",base?.agent_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Empresa emisora *</label>
                        <select id="salesQCompany" required ${editing?'disabled':''}>
                            ${options(companies,"name",previousCompany)}
                        </select>
                    </div>
                    <div class="sales-field">
                        <label>Grupo de productos *</label>
                        <select id="salesQProductGroup" required>
                            ${options(s.state.productGroups,"name",base?.product_group_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Grupo de precios *</label>
                        <select id="salesQPriceGroup" required></select>
                    </div>

                    <div class="sales-field">
                        <label>Cliente *</label>
                        <select id="salesQClient" required>
                            ${options(s.state.clients,"legal_name",base?.client_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Formato *</label>
                        <select id="salesQFormat" required>
                            ${
                                options(
                                    s.state.formats.filter(
                                        format=>format.document_type==="quote"
                                    ),
                                    "name",
                                    base?.format_id
                                )
                            }
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Fecha *</label>
                        <input
                            id="salesQDate"
                            type="date"
                            required
                            value="${
                                copy
                                    ?s.todayISO()
                                    :(base?.quote_date||s.todayISO())
                            }"
                        >
                    </div>

                    <div class="sales-field">
                        <label>Folio</label>
                        <input
                            id="salesQFolioPreview" readonly
                            value="${
                                copy||!base
                                    ?"Al guardar"
                                    :s.escapeHtml(base.folio)
                            }"
                        >
                    </div>

                    <label class="sales-toggle">
                        <input
                            id="salesQIva"
                            type="checkbox"
                            ${base?.iva_enabled===false?"":"checked"}
                        >
                        <span></span>
                        IVA 16%
                    </label>

                    <div class="sales-field ggv3-field">
                        <label>Contacto para esta cotización</label>
                        <select id="ggv3Contact">
                            <option value="">Sin contacto en el PDF</option>
                        </select>
                        <small>Solo aparecerá el contacto elegido.</small>
                    </div>

                    <div class="sales-field ggv3-field">
                        <label class="ggv3-option"><input id="ggv3UseDependency" type="checkbox"> Incluir dependencia en PDF</label>
                        <select id="ggv3Dependency" disabled><option value="">Selecciona dependencia...</option></select>
                    </div>

                    <div class="sales-field ggv3-field">
                        <label class="ggv3-option"><input id="ggv3UseRequisition" type="checkbox"> Mostrar requisición en PDF</label>
                        <input id="ggv3Requisition" placeholder="Requisición (opcional)" maxlength="160" disabled>
                    </div>

                    <div class="ggv3-form-note" id="ggv3QuoteNotice" role="status"></div>

                </div></section>


                <!-- Plazos opcionales por partida · GG_VENTAS_2026_V2 -->

                <section class="gg4-section gg4-lines"><div class="gg4-section-title">02 · Conceptos y precios</div>
                <div class="sales-lines-head">

                    <div>
                        <strong>Partidas</strong>
                        <small>
                            Usa las lupas para traer producto o precio.
                        </small>
                    </div>

                    <button
                        type="button"
                        class="sales-btn"
                        id="salesQAddLine"
                    >
                        + Partida
                    </button>

                </div>


                <div id="salesQItems"></div></section>

                <section class="gg4-section" style="margin-top:12px">
                    <div class="sales-lines-head" style="align-items:center;flex-wrap:wrap">
                        <label for="salesQConditions"><strong>Condiciones y comentarios</strong></label>
                        <button type="button" class="sales-btn" id="salesQResetConditions">Restablecer desde formato</button>
                    </div>
                    <div class="sales-field">
                        <textarea id="salesQConditions" rows="5" style="width:100%;resize:vertical;min-height:100px" placeholder="Selecciona un formato para cargar sus condiciones."></textarea>
                        <small>Los cambios se guardan solo en esta cotización y aparecen en su PDF.</small>
                    </div>
                </section>

                <div
                    id="salesQTotals"
                    class="sales-doc-totals"
                >
                </div>

                <div
                    id="salesQMsg"
                    class="sales-form-msg"
                >
                </div>

            </form>
        `,
        footer:`
            <button class="sales-btn gg4-eye" type="button" data-q-draft-preview><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg> Vista previa</button>
            <button class="sales-btn" data-q-close>
                Cancelar
            </button>

            <button
                class="sales-btn primary"
                type="submit"
                form="salesQuoteForm"
            >
                ${editing?"Guardar cambios":"Enviar cotización"}
            </button>
        `,
        onOpen:root=>{

            root.querySelector("[data-q-close]").onclick=s.closeModal;
            const form=root.querySelector('#salesQuoteForm');
            bindQuoteConditions(form,base);
            const refreshFolio=()=>{
                if(editing)return;
                const company=s.state.companies.find(c=>c.id===value('salesQCompany'));
                root.querySelector('#salesQFolioPreview').value=company?.folio_prefix ? company.folio_prefix+'-PENDIENTE' : 'Al guardar';
            };
            root.querySelector('#salesQCompany').addEventListener('change',refreshFolio);
            form.addEventListener('ggv3:draftrestored',refreshFolio);
            refreshFolio();
            root.querySelector('[data-q-draft-preview]').onclick=async()=>{
                if(!form.reportValidity())return;
                try{await showQuotePreview(()=>draftQuotePdf(base,editing));}
                catch(e){s.toast(e.message,true);}
            };

            if(root.querySelector("#salesQCopyPicker")){
                root.querySelector("#salesQCopyPicker").onclick=openCopySelector;
            }

            root.querySelector("#salesQProductGroup").onchange=()=>{
                refreshPriceGroupOptions();
                clearLinesProducts();
            };

            root.querySelector("#salesQAddLine").onclick=()=>addLine();

            root.querySelector("#salesQItems").onclick=lineClick;

            root.querySelector("#salesQItems").addEventListener(
                "input",
                lineInput
            );

            root.querySelector("#salesQItems").addEventListener(
                "change",
                lineInput
            );

            root.querySelector("#salesQIva").onchange=renderTotals;

            root.querySelector("#salesQuoteForm").onsubmit=event=>
                saveQuote(
                    event,
                    editing?base.id:null
                );

            refreshPriceGroupOptions(
                base?.price_group_id
            );

            if(items.length){
                items.forEach(item=>
                    addLine(
                        copy
                            ?{
                                ...item,
                                id:null,
                                ggv32Copy:true
                            }
                            :item
                    )
                );
            }else{
                addLine();
            }

            renderTotals();

            GGSalesPlus.mount("quote", {
                base: editing ? base : null,
                isCopy: copy,
                addLine
            });
            form.dataset.gg4Loading="1";
            GGSalesQuoteV3.mountQuote(root,base,copy).catch(error=>{
                const note=root.querySelector('#ggv3QuoteNotice');
                if(note)note.textContent='Error de campos adicionales: '+error.message;
                const form=root.querySelector('#salesQuoteForm');
                if(form)form.dataset.ggv3LoadError='1';
            }).finally(()=>{delete form.dataset.gg4Loading;});
        }
    });
}

// GG_VENTAS_V11: el texto particular pertenece a la cotización, no a sales_formats.
function bindQuoteConditions(form,base){
    const select=form.querySelector('#salesQFormat'), input=form.querySelector('#salesQConditions');
    const reset=form.querySelector('#salesQResetConditions');
    const fromFormat=()=>String(s.state.formats.find(f=>f.id===select.value)?.conditions??'');
    const hasSnapshot=base?.format_snapshot && Object.prototype.hasOwnProperty.call(base.format_snapshot,'conditions');
    let lastFormat=select.value;
    input.value=hasSnapshot?String(base.format_snapshot.conditions??''):fromFormat();
    select.addEventListener('change',()=>{
        // Seleccionar otro formato carga sus textos. Un cambio de etiqueta o la
        // edición del mismo formato no borra el texto particular.
        if(select.value===lastFormat)return;
        lastFormat=select.value;
        input.value=fromFormat();
        input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    reset.addEventListener('click',()=>{
        lastFormat=select.value;
        input.value=fromFormat();
        input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    form.addEventListener('ggv3:draftrestored',e=>{
        lastFormat=select.value;
        // Borradores anteriores a V11 no contienen este textarea.
        if(!Object.prototype.hasOwnProperty.call(e.detail?.fields||{},'salesQConditions'))input.value=fromFormat();
    });
}
function quoteConditions(){
    return document.getElementById('salesQConditions').value;
}

function openCopySelector(){
    s.openModal({
        title:"Copiar cotización",
        wide:true,
        body:`
            <input
                id="salesQCopySearch"
                class="sales-modal-search"
                placeholder="Buscar folio o cliente..."
            >

            <div
                id="salesQCopyRows"
                class="sales-list"
            >
            </div>
        `,
        onOpen:root=>{

            const render=()=>{
                const search=s.normalize(
                    root.querySelector("#salesQCopySearch").value
                );

                root.querySelector("#salesQCopyRows").innerHTML=
                    quotes
                        .filter(
                            quote=>
                                quote.status!=="cancelled"
                                &&
                                (
                                    !search
                                    ||
                                    s.normalize(
                                        `${quote.folio} ${quote.client_snapshot?.legal_name||""}`
                                    ).includes(search)
                                )
                        )
                        .map(quote=>`
                            <button
                                type="button"
                                class="sales-pick-row"
                                data-copy-quote="${quote.id}"
                            >
                                <strong>${s.escapeHtml(quote.folio)}</strong>
                                <span>${s.escapeHtml(quote.client_snapshot?.legal_name||"")}</span>
                                <em>
                                    ${s.date(quote.quote_date)}
                                    ·
                                    ${s.escapeHtml(quote.agent_snapshot||"")}
                                </em>
                            </button>
                        `)
                        .join("")
                        ||
                        `<div class="sales-empty">Sin cotizaciones.</div>`;
            };

            root.querySelector("#salesQCopySearch").oninput=render;

            root.querySelector("#salesQCopyRows").onclick=async event=>{
                const button=event.target.closest("[data-copy-quote]");

                if(!button)return;

                const quote=quotes.find(
                    item=>item.id===button.dataset.copyQuote
                );

                const items=await fetchItems(quote.id);

                openQuoteForm(
                    quote,
                    items,
                    true
                );
            };

            render();
        }
    });
}

function refreshPriceGroupOptions(selected=""){
    const group=value("salesQProductGroup");

    const select=document.getElementById("salesQPriceGroup");

    if(!select)return;

    const rows=s.state.priceGroups.filter(
        item=>item.product_group_id===group
    );

    select.innerHTML=options(
        rows,
        "name",
        selected
    );
    if(!select.value && rows.length)select.value=rows[0].id;
}

function addLine(item={}){
    const host=document.getElementById("salesQItems");

    if(!host)return;

    const unit=item.unit_text||"";
    const currency=item.currency||"M.N.";

    const initialDays=item.delivery_days??"";
    const enabled=initialDays!=="" && initialDays!==null;

    host.insertAdjacentHTML(
        "beforeend",
        `
            <div
                class="sales-line"
                data-item-id="${item.id||""}"
                data-product-id="${item.product_id||""}"
                data-delivery-manual="1"
            >

                <button
                    type="button"
                    class="sales-icon-btn"
                    title="Buscar producto"
                    data-find-product
                >
                    ⌕
                </button>

                <input
                    data-q-qty
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="Cant."
                    value="${item.quantity??1}"
                >

                <input
                    data-q-unit
                    placeholder="Unid."
                    value="${s.escapeHtml(unit)}"
                >

                <input
                    data-q-code
                    placeholder="Clave"
                    value="${s.escapeHtml(item.code||"")}"
                >

                <textarea
                    data-q-desc
                    rows="2"
                    placeholder="Descripción"
                >${s.escapeHtml(item.description||"")}</textarea>

                <button
                    type="button"
                    class="sales-icon-btn"
                    title="Buscar precio"
                    data-find-price
                >
                    ⌕
                </button>

                <input
                    data-q-price
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="P. Unit."
                    value="${item.unit_price??""}"
                >

                <input
                    data-q-amount
                    readonly
                    placeholder="Importe"
                >

                <select data-q-currency>

                    <option
                        value="M.N."
                        ${currency!=="USD"?"selected":""}
                    >
                        M.N.
                    </option>

                    <option
                        value="USD"
                        ${currency==="USD"?"selected":""}
                    >
                        USD
                    </option>

                </select>

                <button
                    type="button"
                    class="sales-icon-btn danger"
                    data-remove-line
                >
                    −
                </button>

                <div class="gg-q-line-delivery gg-v2-delivery">
                    <label class="gg-v2-check">
                        <input type="checkbox" data-q-delivery-enabled ${enabled?'checked':''}>
                        <span>Esta partida tiene tiempo de entrega</span>
                    </label>
                    <label class="gg-v2-days" ${enabled?'':'hidden'}>
                        <span>Días de entrega</span>
                        <input data-q-delivery type="number" min="1" max="3650"
                            step="1" inputmode="numeric" placeholder="Ej. 5"
                            value="${s.escapeHtml(String(initialDays))}" ${enabled?'':'disabled'}>
                    </label>
                </div>

            </div>
        `
    );

    calcLine(
        host.lastElementChild
    );

    const row=host.lastElementChild;
    if(item.profit_percent!=null){
        row.dataset.gg4SavedProfit=String(item.profit_percent);
        row.dataset.gg4SavedBase=String(item.profit_base_price ?? item.unit_price);
    }
    if(item.ggv32Copy && item.product_id){
        const info=window.GGSalesQuoteV31?.catalogInfo(item.product_id);
        if(info && (info.price>0 || Number(item.catalog_base_price_at_quote)>0)){
            delete row.dataset.gg4SavedProfit; delete row.dataset.gg4SavedBase;
            window.GGSalesQuoteV31.applyProduct(row,info.product);
        }else{
            GGSalesQuoteV3.decorateRow(row,{...item,catalog_base_price_at_quote:null,catalog_base_currency_at_quote:null});
        }
    }else{
        GGSalesQuoteV3.decorateRow(row,item);
    }
    renderTotals();
}

function lineClick(event){
    const row=event.target.closest(".sales-line");

    if(!row)return;

    if(event.target.closest("[data-remove-line]")){
        if(
            document.querySelectorAll(
                "#salesQItems .sales-line"
            ).length>1
        ){
            row.remove();
        }

        renderTotals();
        return;
    }

    if(event.target.closest("[data-find-product]")){
        openProductLookup(
            row,
            false
        );
    }

    if(event.target.closest("[data-find-price]")){
        openProductLookup(
            row,
            true
        );
    }
}

function lineInput(event){
    const row=event.target.closest(".sales-line");

    if(row){

        if(event.target.matches("[data-q-delivery-enabled]")){
            const checked=event.target.checked;
            const input=row.querySelector("[data-q-delivery]");
            const box=row.querySelector(".gg-v2-days");
            input.disabled=!checked;
            if(!checked)input.value="";
            box.hidden=!checked;
            return;
        }
        if(event.target.matches("[data-q-delivery]")) return;

        calcLine(row);
        renderTotals();
    }
}

function calcLine(row){
    const quantity=Number(
        row.querySelector("[data-q-qty]").value||0
    );

    const price=Number(
        row.querySelector("[data-q-price]").value||0
    );

    row.querySelector("[data-q-amount]").value=
        (quantity*price).toFixed(2);
}

function renderTotals(){
    const host=document.getElementById("salesQTotals");

    if(!host)return;

    const iva=document.getElementById("salesQIva")?.checked;

    const totals={};

    document
        .querySelectorAll(
            "#salesQItems .sales-line"
        )
        .forEach(row=>{
            const currency=row.querySelector("[data-q-currency]").value;
            const amount=Number(row.querySelector("[data-q-amount]").value||0);

            totals[currency]=(totals[currency]||0)+amount;
        });

    host.innerHTML=Object.entries(totals).map(([currency,subtotal])=>`
        <div>
            <span>Subtotal ${currency}</span>
            <strong>${s.money(subtotal,currency)}</strong>

            ${
                iva
                    ?`
                        <span>IVA 16%</span>
                        <strong>${s.money(subtotal*.16,currency)}</strong>
                    `
                    :""
            }

            <span>Total ${currency}</span>
            <strong>${s.money(subtotal*(iva?1.16:1),currency)}</strong>
        </div>
    `).join("");
}

function openProductLookup(
    row,
    withPrice
) {


    const group =
        value(
            "salesQProductGroup"
        );


    if (
        !group
    ) {

        s.toast(
            "Selecciona el grupo de productos.",
            true
        );

        return;

    }


    const priceGroup =
        value(
            "salesQPriceGroup"
        );


    if (
        withPrice

        &&

        !priceGroup
    ) {

        s.toast(
            "Selecciona el grupo de precios.",
            true
        );

        return;

    }


    const products =
        s.state.products.filter(

            item =>
                item.group_id ===
                group

        );


    s.openNestedModal({

        kicker:

            withPrice

                ?

                "GRUPO DE PRECIOS"

                :

                "GRUPO DE PRODUCTOS",


        title:

            withPrice

                ?

                "Seleccionar producto y precio"

                :

                "Seleccionar producto",


        wide:
            true,


        body: `

            <input
                id="salesLookupSearch"
                class="sales-modal-search"
                type="search"
                placeholder="Buscar clave o descripción..."
            >


            <div
                id="salesLookupRows"
                class="sales-list"
            >
            </div>

        `,


        onOpen:
            layer => {


                const render =
                    () => {


                        const search =
                            s.normalize(

                                layer
                                    .querySelector(
                                        "#salesLookupSearch"
                                    )
                                    .value

                            );


                        layer
                            .querySelector(
                                "#salesLookupRows"
                            )
                            .innerHTML =

                            products
                                .filter(

                                    product =>

                                        !search

                                        ||

                                        s.normalize(

                                            `
                                                ${product.code}
                                                ${product.description}
                                            `

                                        )
                                        .includes(
                                            search
                                        )

                                )
                                .map(

                                    product => {


                                        const price =
                                            s.state.prices.find(

                                                item =>

                                                    item.price_group_id ===
                                                    priceGroup

                                                    &&

                                                    item.product_id ===
                                                    product.id

                                            );


                                        if (
                                            withPrice

                                            &&

                                            !price
                                        ) {

                                            return "";

                                        }


                                        return `

                                            <button
                                                type="button"
                                                class="sales-pick-row"
                                                data-pick-product="${product.id}"
                                            >

                                                <strong>
                                                    ${
                                                        s.escapeHtml(
                                                            product.code
                                                        )
                                                    }
                                                </strong>

                                                <span>
                                                    ${
                                                        s.escapeHtml(
                                                            product.description
                                                        )
                                                    }
                                                </span>

                                                ${
                                                    withPrice

                                                        ?

                                                        `
                                                            <em>

                                                                ${
                                                                    s.money(
                                                                        price.unit_price,
                                                                        price.currency
                                                                    )
                                                                }

                                                                ${
                                                                    price.currency
                                                                }

                                                            </em>
                                                        `

                                                        :

                                                        ""
                                                }

                                            </button>

                                        `;

                                    }

                                )
                                .join(
                                    ""
                                )

                            ||

                            `
                                <div class="sales-empty">
                                    Sin coincidencias.
                                </div>
                            `;

                    };


                layer
                    .querySelector(
                        "#salesLookupSearch"
                    )
                    .oninput =
                    render;


                layer
                    .querySelector(
                        "#salesLookupRows"
                    )
                    .onclick =
                    event => {


                        const button =
                            event.target.closest(
                                "[data-pick-product]"
                            );


                        if (
                            !button
                        ) {

                            return;

                        }


                        const product =
                            s.byId(

                                "products",

                                button.dataset
                                    .pickProduct

                            );


                        const unit =
                            s.byId(

                                "units",

                                product.unit_id

                            );


                        row.dataset.productId =
                            product.id;


                        row
                            .querySelector(
                                "[data-q-unit]"
                            )
                            .value =
                            unit?.abbreviation
                            ||
                            "";


                        row
                            .querySelector(
                                "[data-q-code]"
                            )
                            .value =
                            product.code;


                        row
                            .querySelector(
                                "[data-q-desc]"
                            )
                            .value =
                            product.description;


                        if (
                            withPrice
                        ) {


                            const price =
                                s.state.prices.find(

                                    item =>

                                        item.price_group_id ===
                                        priceGroup

                                        &&

                                        item.product_id ===
                                        product.id

                                );


                            row
                                .querySelector(
                                    "[data-q-price]"
                                )
                                .value =
                                price?.unit_price
                                ??
                                "";


                            row
                                .querySelector(
                                    "[data-q-currency]"
                                )
                                .value =
                                price?.currency
                                ||
                                "M.N.";

                        }


                        calcLine(
                            row
                        );


                        renderTotals();


                        // IMPORTANTE:
                        // Solo cerramos la lupa.
                        //
                        // La cotización de abajo sigue viva.

                        s.closeNestedModal(
                            layer
                        );

                    };


                render();

            }

    });

}

function clearLinesProducts(){
    document
        .querySelectorAll(
            "#salesQItems .sales-line"
        )
        .forEach(row=>{
            row.dataset.productId="";
            delete row.dataset.ggv3OriginalPrice;
            delete row.dataset.ggv3OriginalCurrency;
            GGSalesQuoteV3.lockCatalogRow(row);
            row.querySelector("[data-q-unit]").value="";
            row.querySelector("[data-q-code]").value="";
            row.querySelector("[data-q-desc]").value="";
            row.querySelector("[data-q-price]").value="";
            row.dataset.ggBasePrice="";
            const profit=row.querySelector("[data-q-profit]");
            if(profit){profit.value="";profit.setCustomValidity("");}
            calcLine(row);
        });

    renderTotals();
}

function ggQuoteDays(raw){

    const value=String(raw??"").trim();

    if(value==="")return null;

    if(!/^[0-9]+$/.test(value))return NaN;

    const n=Number(value);

    return Number.isSafeInteger(n)
        && n>=1
        && n<=3650
            ?n
            :NaN;
}

async function showQuotePreview(makeBlob){
    const dialog=document.createElement('dialog');
    dialog.className='gg4-preview';
    dialog.innerHTML='<header><div><strong>Vista previa del PDF</strong><small>Sin descargar ni guardar cambios</small></div><button class="sales-btn" type="button" aria-label="Cerrar vista previa">Cerrar ×</button></header><div class="gg4-preview-body" role="status">Generando PDF…</div>';
    document.body.append(dialog);
    let url;
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);dialog.remove();},{once:true});
    try{
        dialog.showModal();
        const blob=await makeBlob();
        if(!dialog.isConnected)return;
        url=URL.createObjectURL(blob);
        const frame=document.createElement('iframe');frame.title='Vista previa de cotización';frame.src=url;
        dialog.querySelector('.gg4-preview-body').replaceChildren(frame);
    }catch(e){if(dialog.open)dialog.close();else dialog.remove();throw e;}
}
async function draftQuotePdf(base,editing){
    if(document.getElementById('salesQuoteForm').dataset.gg4Loading)throw Error('Espera a que se carguen los datos adicionales.');
    const items=collectQuoteItems();
    if(!items.length || items.some(i=>i.quantity<=0 || !i.description || !Number.isFinite(i.unit_price) || i.unit_price<0 || Number.isNaN(i.delivery_days)))throw Error('Revisa las partidas y los plazos.');
    await GGSalesQuoteV3.validateBeforeSave(items,editing?base.id:null);
    const company=s.state.companies.find(c=>c.id===value('salesQCompany'));
    const selected=editing?base.company_snapshot:company;
    const format=s.state.formats.find(f=>f.id===value('salesQFormat'));
    const client=s.state.clients.find(c=>c.id===value('salesQClient'));
    const agent=s.state.agents.find(a=>a.id===value('salesQAgent'));
    if(!selected || !format || !client || !agent)throw Error('Completa empresa, formato, cliente y agente.');
    if(!editing && !company?.folio_prefix)throw Error('Configura primero el folio de la empresa.');
    const salesV3=await GGSalesQuoteV3.previewExtras();
    return GGSalesPDF.quoteDraft({salesV3,folio:editing?base.folio:company.folio_prefix+'-PENDIENTE',date:value('salesQDate'),status:editing?base.status:'pending',agent:agent.name,client,company:selected,companyDetails:GGSalesPlus.companyDetails(format.id,company?.id || selected?.id,selected),format:{...format,conditions:quoteConditions()},items:items.map(i=>({...i,line_total:Math.round(i.quantity*i.unit_price*100)/100})),ivaEnabled:document.getElementById('salesQIva').checked,ivaRate:.16,source:null,remissionDetail:editing?base.remission_detail||'':''});
}
function collectQuoteItems(){
    return [
        ...document.querySelectorAll(
            "#salesQItems .sales-line"
        )
    ].map((row,index)=>({
        id:row.dataset.itemId||null,
        product_id:row.dataset.productId||null,
        position:index+1,
        quantity:Number(row.querySelector("[data-q-qty]").value||0),
        unit_text:row.querySelector("[data-q-unit]").value.trim(),
        code:row.querySelector("[data-q-code]").value.trim(),
        description:row.querySelector("[data-q-desc]").value.trim(),
        unit_price:Number(row.querySelector("[data-q-price]").value||0),
        currency:row.querySelector("[data-q-currency]").value,
        profit_percent: row.querySelector('[data-q-profit]')?.value!=='' && row.querySelector('[data-q-profit]') ? Number(row.querySelector('[data-q-profit]').value) : (row.dataset.gg4SavedProfit==null?null:Number(row.dataset.gg4SavedProfit)),
        profit_base_price: row.dataset.ggBasePrice==='' || row.dataset.ggBasePrice==null ? (row.dataset.gg4SavedBase==null?null:Number(row.dataset.gg4SavedBase)) : Number(row.dataset.ggBasePrice),
        delivery_days:ggQuoteDays(row.querySelector('[data-q-delivery]').value)
    }));
}

async function saveQuote(event,id){
    event.preventDefault();

    const message=document.getElementById("salesQMsg");
    const submit=document.querySelector('[type="submit"][form="salesQuoteForm"]');
    if(submit?.disabled)return;
    let persisted=false;

    const items=collectQuoteItems();

    if(
        items.some(
            item=>
                item.quantity<=0
                ||
                !item.description
        )
    ){
        message.textContent=
            "Revisa cantidades y descripciones de las partidas.";

        return;
    }

    const defaultDays=null; // Sin días generales. Solo partidas elegidas.

    const deliveryLines=[
        ...document.querySelectorAll(
            "#salesQItems .sales-line"
        )
    ].map((row,index)=>({

        position:index+1,

        delivery_days:ggQuoteDays(
            row.querySelector(
                "[data-q-delivery]"
            ).value
        )

    }));

    if(
        Number.isNaN(defaultDays)
        ||
        deliveryLines.some(
            line=>Number.isNaN(line.delivery_days)
        )
    ){
        message.textContent=
            "Tiempo de entrega: escribe días enteros " +
            "del 1 al 3650 o deja el campo vacío.";

        return;
    }

    try{
        if(submit)submit.disabled=true;
        if(document.getElementById('salesQuoteForm').dataset.gg4Loading)throw Error('Espera a que se carguen los datos adicionales.');
        if(!value('salesQCompany'))throw Error('Selecciona la empresa emisora.');
        if(!id && !s.state.companies.find(c=>c.id===value('salesQCompany'))?.folio_prefix)throw Error('Configura el FOLIO de esta empresa antes de guardar.');
        await GGSalesQuoteV3.validateBeforeSave(items,id);
        const beganAt = new Date().toISOString();
        const {data,error}=await s.db.rpc("sales_save_quote_v11",
            {
                p_quote_id:id,
                p_header:{
                    company_id:value("salesQCompany"),
                    agent_id:value("salesQAgent"),
                    product_group_id:value("salesQProductGroup"),
                    price_group_id:value("salesQPriceGroup"),
                    format_id:value("salesQFormat"),
                    client_id:value("salesQClient"),
                    quote_date:value("salesQDate"),
                    iva_enabled:document.getElementById("salesQIva").checked,
                    iva_rate:.16
                },
                p_items:items,
                p_conditions:quoteConditions()
            }
        );

        if(error)throw error;
        persisted=true;

        // GGSalesPlus devuelve el ID exacto
        // de la cotización que acaba de guardar.

        const savedQuoteId=await GGSalesPlus.saved(
            "quote",
            data,
            id,
            beganAt
        );

        const deliveryResult=await s.db.rpc(
            "sales_quote_delivery_save",
            {
                p_quote_id:savedQuoteId,
                p_default_days:defaultDays,
                p_lines:deliveryLines
            }
        );

        if(deliveryResult.error){

            message.textContent=
                "ATENCIÓN: la cotización principal " +
                "YA SE GUARDÓ, pero falló el plazo: " +
                deliveryResult.error.message +
                ". NO la crees otra vez. Actualiza " +
                "el listado y edita esa cotización " +
                "para completar los días.";

            await loadQuotes();

            return;
        }

        try {
            await GGSalesQuoteV3.saveExtras(savedQuoteId);
        } catch (extraError) {
            message.textContent = extraError.message +
                ' Abre esta misma cotización desde el listado para completar los datos; NO crees otra.';
            const sendButton=document.querySelector('[type="submit"][form="salesQuoteForm"]');
            if(sendButton){
                sendButton.disabled=true;
                sendButton.textContent='Guardado parcial · revisa el listado';
            }
            await loadQuotes();
            return;
        }

        s.closeModal();

        await loadQuotes();

        s.toast(
            id
                ?"Cotización actualizada."
                :"Cotización creada."
        );

    }catch(error){
        console.error(error);
        message.textContent=error.message+(persisted?" · La cotización ya se guardó. Reabre desde el listado; no dupliques.":"");
        if(persisted)await loadQuotes();
    }finally{if(submit && !persisted)submit.disabled=false;}
}

function options(rows,label,selected=""){
    return `
        <option value="">Selecciona...</option>
        ${
            rows.map(item=>`
                <option
                    value="${item.id}"
                    ${item.id===selected?"selected":""}
                >
                    ${s.escapeHtml(item[label])}
                </option>
            `).join("")
        }
    `;
}

function totalsSummary(totals){
    if(!totals)return "—";

    return Object.entries(totals).map(([currency,value])=>
        `${s.money(value.total||value,currency)} ${currency}`
    ).join(" · ");
}

function quoteDisplayStatus(quote) {
    if (quote.status === "cancelled") {
        return "cancelled";
    }

    return quote.has_remission
        ? "remissioned"
        : "pending";
}

function statusLabel(status){
    return ({
        pending:"Pendiente",
        approved:"Aprobada",
        rejected:"Rechazada",
        remissioned: "Remisionado",
        cancelled:"Cancelada"
    })[status]||status;
}

function value(id){
    return document.getElementById(id)?.value?.trim()||"";
}

document.addEventListener(
    "ggsales:refresh-quotes",
    () => {
        if (s) loadQuotes();
    }
);

})();