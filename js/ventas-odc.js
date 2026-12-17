(() => {
"use strict";

let s=null;
let orders=[];
let loadingOrders=false;
let statusRefresh=false;

document.addEventListener("ggsales:ready",async()=>{
    s=window.GGSales;
    renderPanel();
    await loadOrders();
    const refresh=()=>{if(!document.hidden && document.querySelector('[data-sales-panel="odc"]')?.classList.contains('active')) refreshShipping().catch(e=>console.warn('[Embarques]',e.message));};
    setInterval(refresh,20000);
    document.addEventListener('visibilitychange',refresh);
    document.addEventListener('click',e=>{if(e.target.closest('[data-sales-tab="odc"]'))setTimeout(refresh,0);});
});

async function shippingStatus(rows){
    const result={};
    for(let i=0;i<rows.length;i+=500){
        const {data,error}=await s.db.rpc('gg_ship_sales_status',{p_ids:rows.slice(i,i+500).map(o=>o.id)});
        if(error)throw error;
        Object.assign(result,data||{});
    }
    return rows.map(o=>({...o,legacy_status:o.legacy_status||o.status,status:result[o.id]||'unknown'}));
}
async function refreshShipping(){
    if(loadingOrders||statusRefresh||!orders.length)return;
    statusRefresh=true;
    try{const current=orders;const next=await shippingStatus(current);if(orders===current&&!loadingOrders){orders=next;renderList();}}
    finally{statusRefresh=false;}
}
async function loadOrders(){
    if(loadingOrders)return;
    loadingOrders=true;
    try{
        const rows=[];
        for(let off=0;;off+=500){
            const {data,error}=await s.db.from('sales_purchase_orders').select('*').order('order_date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(off,off+499);
            if(error)throw error;
            rows.push(...(data||[]));if((data||[]).length<500)break;
        }
        orders=await shippingStatus(rows);renderList();
    }catch(error){s.toast('No se pudieron actualizar las ODC: '+error.message,true);}
    finally{loadingOrders=false;}
}

function renderPanel(){
    const host=document.getElementById("salesOdcApp");
    if(!host||!s)return;

    host.innerHTML=`
        <div class="sales-section-head">
            <div>
                <span>COMPRAS · ABASTECIMIENTO</span>
                <h2>ODC´s</h2>
                <p>Órdenes de compra con proveedor, empresa emisora, agente y PDF formal.</p>
            </div>

            <div class="sales-actions">
                <button class="sales-btn" id="salesSuppliersBtn">Proveedores</button>
                <button class="sales-btn primary" id="salesNewOdcBtn">+ Nueva ODC</button>
            </div>
        </div>

        <div class="sales-toolbar five">
            <input id="salesOdcSearch" type="search" placeholder="Buscar folio, proveedor, usuario...">

            <select id="salesOdcStatus">
                <option value="">Todos los estatus</option>
                <option value="pending">Pendiente</option>
                <option value="partial_warehouse">Parcial / En Almacén</option>
                <option value="in_warehouse">En Almacén</option>
                <option value="completed">Completada</option>
                <option value="cancelled">Cancelada</option>
            </select>

            <select id="salesOdcAgent">
                <option value="">Todos los agentes</option>
                ${s.state.agents.map(a=>`<option value="${a.id}">${s.escapeHtml(a.name)}</option>`).join("")}
            </select>

            <input id="salesOdcFrom" type="date">
            <input id="salesOdcTo" type="date">
        </div>

        <div class="sales-surface">
            <div class="sales-surface-head">
                <div>
                    <span>ÓRDENES</span>
                    <strong id="salesOdcCount">0</strong>
                </div>
            </div>

            <div id="salesOdcList" class="sales-table-wrap"></div>
        </div>
    `;

    host.querySelector("#salesSuppliersBtn").onclick=openSuppliers;
    host.querySelector("#salesNewOdcBtn").onclick=()=>openOrderForm();

    [
        "salesOdcSearch",
        "salesOdcStatus",
        "salesOdcAgent",
        "salesOdcFrom",
        "salesOdcTo"
    ].forEach(id=>{
        const node=host.querySelector(`#${id}`);
        node.oninput=renderList;
        node.onchange=renderList;
    });

    host.querySelector("#salesOdcList").onclick=listClick;

    renderList();
}

function filtered(){
    const search=s.normalize(value("salesOdcSearch"));
    const status=value("salesOdcStatus");
    const agent=value("salesOdcAgent");
    const from=value("salesOdcFrom");
    const to=value("salesOdcTo");

    return orders.filter(order=>{
        if(status&&order.status!==status)return false;
        if(agent&&order.agent_id!==agent)return false;
        if(from&&order.order_date<from)return false;
        if(to&&order.order_date>to)return false;

        if(
            search
            &&
            !s.normalize(`
                ${order.folio}
                ${order.supplier_snapshot?.legal_name||""}
                ${order.agent_snapshot||""}
                ${order.created_by_email}
            `).includes(search)
        ){
            return false;
        }

        return true;
    });
}

function renderList(){
    const host=document.getElementById("salesOdcList");
    if(!host)return;

    const rows=filtered();

    const count=document.getElementById("salesOdcCount");

    if(count){
        count.textContent=
            `${rows.length} orden${rows.length===1?"":"es"}`;
    }

    host.innerHTML=rows.length
        ?`
        <table class="sales-table">
            <thead>
                <tr>
                    <th>Folio</th>
                    <th>Fecha</th>
                    <th>Proveedor</th>
                    <th>Empresa</th>
                    <th>Agente</th>
                    <th>Usuario</th>
                    <th>Estatus</th>
                    <th>Acciones</th>
                </tr>
            </thead>

            <tbody>
                ${rows.map(order=>`
                    <tr>
                        <td><strong>${s.escapeHtml(order.folio)}</strong></td>
                        <td>${s.date(order.order_date)}</td>
                        <td>${s.escapeHtml(order.supplier_snapshot?.legal_name||"—")}</td>
                        <td>${s.escapeHtml(order.company_snapshot?.name||"—")}</td>
                        <td>${s.escapeHtml(order.agent_snapshot||"—")}</td>
                        <td>${s.escapeHtml(order.created_by_email)}</td>
                        <td>
                            <span class="sales-status ${order.status}">
                                ${statusLabel(order.status)}
                            </span>${order.legacy_status==="supplied"&&order.status==="pending"?'<small title="Sin recepción física registrada">Marca anterior: Surtida</small>':""}
                        </td>
                        <td class="actions">
                            <button class="sales-mini gg4-eye" data-o-preview="${order.id}" title="Vista previa" aria-label="Vista previa">${GGSalesV5.eye}</button>
                            <button class="sales-mini" data-o-pdf="${order.id}">PDF</button>
                            ${order.status==="pending"?`<button class="sales-mini" data-o-edit="${order.id}">Editar</button>`:""}
                            ${
                                order.status==="pending"
                                    ?`<button class="sales-mini danger" data-o-cancel="${order.id}">Cancelar</button>`
                                    :""
                            }
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
        `
        :`<div class="sales-empty">Sin órdenes.</div>`;
}

async function listClick(event){
    const button=event.target.closest(
        "[data-o-preview],[data-o-pdf],[data-o-edit],[data-o-cancel]"
    );

    if(!button)return;

    const id=
        button.dataset.oPreview || button.dataset.oPdf
        ||
        button.dataset.oEdit
        ||
        button.dataset.oCancel;

    const order=orders.find(item=>item.id===id);

    if(!order)return;

    try{
        if(button.dataset.oPreview){await GGSalesPDF.preview(()=>GGSalesPDF.purchaseOrder(id,true));return;}
        if(button.dataset.oPdf){
            await GGSalesPDF.purchaseOrder(id);
            return;
        }

        if(button.dataset.oEdit){
            if(order.status!=="pending")throw Error("La ODC ya no se puede editar.");
            const items=await fetchItems(id);
            openOrderForm(order,items);
            return;
        }

        if(button.dataset.oCancel){
            if(order.status!=="pending")throw Error("La ODC ya no se puede cancelar.");
            if(confirm(`¿Cancelar ${order.folio}?`)){
                await setStatus(id,"cancelled");
            }
        }
    }catch(error){
        s.toast(error.message,true);
    }
}

async function fetchItems(id){
    const {data,error}=await s.db
        .from("sales_purchase_order_items")
        .select("*")
        .eq("purchase_order_id",id)
        .order("position");

    if(error)throw error;

    return data||[];
}

async function setStatus(id,status){
    const {error}=await s.db.rpc(
        "sales_set_purchase_order_status",
        {
            p_order_id:id,
            p_status:status
        }
    );

    if(error)throw error;

    await loadOrders();

    s.toast("Estatus actualizado.");
}

function openSuppliers(){
    s.openModal({
        title:"Proveedores",
        xwide:true,
        body:`
            <form id="salesSupplierForm">

                <input
                    type="hidden"
                    id="salesSupplierId"
                >

                <div class="sales-grid three">

                    ${field("Razón social *","salesSupplierName",true)}
                    ${field("RFC","salesSupplierRfc")}
                    ${field("Dirección","salesSupplierAddress")}
                    ${field("Correo","salesSupplierEmail")}
                    ${field("Teléfono","salesSupplierPhone")}
                    ${field("Contacto","salesSupplierContact")}
                    ${field("Puesto contacto","salesSupplierContactTitle")}
                    ${field("Teléfono contacto","salesSupplierContactPhone")}
                    ${field("Correo contacto","salesSupplierContactEmail")}

                </div>

                <div id="salesSupplierMsg" class="sales-form-msg"></div>

                <button class="sales-btn primary">
                    Guardar proveedor
                </button>

            </form>

            <div id="salesSupplierList" class="sales-list">
                ${
                    s.state.suppliers.map(supplier=>`
                        <article class="sales-list-row">

                            <div>
                                <strong>${s.escapeHtml(supplier.legal_name)}</strong>
                                <small>
                                    ${s.escapeHtml(supplier.rfc||"Sin RFC")}
                                    ·
                                    ${s.escapeHtml(supplier.email||"Sin correo")}
                                </small>
                            </div>

                            <div>
                                <button class="sales-mini" data-supplier-edit="${supplier.id}">Editar</button>
                                <button class="sales-mini danger" data-supplier-del="${supplier.id}">Eliminar</button>
                            </div>

                        </article>
                    `).join("")
                    ||
                    `<div class="sales-empty">Sin proveedores.</div>`
                }
            </div>
        `,
        onOpen:root=>{
            root.querySelector("#salesSupplierForm").onsubmit=saveSupplier;
            root.querySelector("#salesSupplierList").onclick=supplierListClick;
        }
    });
}

async function saveSupplier(event){
    event.preventDefault();

    const message=document.getElementById("salesSupplierMsg");

    try{
        const id=value("salesSupplierId");

        const payload={
            legal_name:value("salesSupplierName"),
            rfc:nullable(value("salesSupplierRfc")),
            address:nullable(value("salesSupplierAddress")),
            email:nullable(value("salesSupplierEmail")),
            phone:nullable(value("salesSupplierPhone")),
            contact_name:nullable(value("salesSupplierContact")),
            contact_title:nullable(value("salesSupplierContactTitle")),
            contact_phone:nullable(value("salesSupplierContactPhone")),
            contact_email:nullable(value("salesSupplierContactEmail"))
        };

        const query=id
            ?s.db.from("sales_suppliers").update(payload).eq("id",id)
            :s.db.from("sales_suppliers").insert(payload);

        const {error}=await query;

        if(error)throw error;

        await s.reload("suppliers");

        s.toast("Proveedor guardado.");

        openSuppliers();
    }catch(error){
        message.textContent=error.message;
    }
}

function supplierListClick(event){
    const edit=event.target.closest("[data-supplier-edit]");
    const remove=event.target.closest("[data-supplier-del]");

    if(edit){
        const supplier=s.byId("suppliers",edit.dataset.supplierEdit);

        [
            ["salesSupplierId","id"],
            ["salesSupplierName","legal_name"],
            ["salesSupplierRfc","rfc"],
            ["salesSupplierAddress","address"],
            ["salesSupplierEmail","email"],
            ["salesSupplierPhone","phone"],
            ["salesSupplierContact","contact_name"],
            ["salesSupplierContactTitle","contact_title"],
            ["salesSupplierContactPhone","contact_phone"],
            ["salesSupplierContactEmail","contact_email"]
        ].forEach(([id,key])=>{
            set(id,supplier[key]);
        });
    }

    if(remove){
        archive(
            "sales_suppliers",
            remove.dataset.supplierDel,
            "suppliers",
            openSuppliers
        );
    }
}

function openOrderForm(base=null,items=[]){
    s.openModal({
        title:base?`Editar ${base.folio}`:"Nueva ODC",
        xwide:true,
        body:`
            <form id="salesOrderForm">

                <div class="sales-grid three">

                    <div class="sales-field">
                        <label>Agente *</label>
                        <select id="salesOAgent" required>
                            ${options(s.state.agents,"name",base?.agent_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Empresa emisora *</label>
                        <select id="salesOCompany" required>
                            ${options(s.state.companies,"name",base?.company_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Proveedor *</label>
                        <select id="salesOSupplier" required>
                            ${options(s.state.suppliers,"legal_name",base?.supplier_id)}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Grupo de productos *</label>
                        <select id="salesOProductGroup" required>
                            ${options(s.state.productGroups,"name",base?.catalog_product_group_id)}
                            ${base?.catalog_product_group_id && !s.byId("productGroups",base.catalog_product_group_id)?`<option value="${s.escapeHtml(base.catalog_product_group_id)}" selected>Grupo histórico no disponible</option>`:""}
                        </select>
                    </div>

                    <div class="sales-field">
                        <label>Fecha *</label>
                        <input
                            id="salesODate"
                            type="date"
                            required
                            value="${base?.order_date||s.todayISO()}"
                        >
                    </div>

                    <div class="sales-field">
                        <label>Folio</label>
                        <input
                            readonly
                            value="${base?s.escapeHtml(base.folio):"ODC-AUTOMÁTICO"}"
                        >
                    </div>

                </div>

                <div class="sales-lines-head">
                    <div>
                        <strong>Partidas</strong>
                        <small>Lupa: busca, registra o edita productos del grupo. El precio base es editable en la ODC; las partidas anteriores conservan sus datos.</small>
                    </div>

                    <button
                        type="button"
                        class="sales-btn"
                        id="salesOAddLine"
                    >
                        + Partida
                    </button>
                </div>

                <div id="salesOItems"></div>

                <div class="sales-field">
                    <label>Instrucciones</label>

                    <textarea
                        id="salesOInstructions"
                        rows="6"
                    >${s.escapeHtml(base?.instructions||"")}</textarea>
                </div>

                <div id="salesOMsg" class="sales-form-msg"></div>

            </form>
        `,
        footer:`
            <button type="button" class="sales-btn gg4-eye" data-gg5-preview>${GGSalesV5.eye} Vista previa</button>
            <button class="sales-btn" data-close>
                Cancelar
            </button>

            <button
                class="sales-btn primary"
                form="salesOrderForm"
            >
                Guardar ODC
            </button>
        `,
        onOpen:root=>{
            GGSalesV5.bindPreview(root,"salesOrderForm",()=>GGSalesV5.orderDraft(base,collectOrder()));
            root.querySelector("[data-close]").onclick=s.closeModal;

            root.querySelector("#salesOAddLine").onclick=()=>addOrderLine();

            root.querySelector("#salesOItems").onclick=orderLineClick;

            root.querySelector("#salesOItems").addEventListener(
                "input",
                orderLineInput
            );

            root.querySelector("#salesOrderForm").onsubmit=event=>
                saveOrder(
                    event,
                    base?.id||null
                );

            if(items.length){
                items.forEach(addOrderLine);
            }else{
                addOrderLine();
            }

            const group=root.querySelector("#salesOProductGroup");
            let previousGroup=group.value;
            group.addEventListener("change",()=>{
                const linked=[...root.querySelectorAll("#salesOItems .sales-line")].filter(r=>r.dataset.catalogProductId && s.byId("products",r.dataset.catalogProductId)?.group_id!==group.value);
                if(linked.length&&!confirm("Cambiar el grupo desvinculará los productos de las partidas afectadas, pero conservará su clave, descripción y precio. ¿Continuar?")){group.value=previousGroup;return;}
                linked.forEach(r=>{r.dataset.catalogProductId="";r.dataset.productId="";});
                previousGroup=group.value;
            });
            root.querySelector("#salesOItems").addEventListener("change",event=>{
                if(event.target.matches("[data-o-code]"))lookupOrderCode(event.target.closest(".sales-line"));
            });
            root.querySelector("#salesOItems").addEventListener("keydown",event=>{
                if(event.key==="Enter"&&event.target.matches("[data-o-code]")){event.preventDefault();lookupOrderCode(event.target.closest(".sales-line"));}
            });
            GGSalesPlus.mount("odc", {
                base,
                addLine: addOrderLine
            });
        }
    });
}

function addOrderLine(item={}){
    const host=document.getElementById("salesOItems");

    host.insertAdjacentHTML(
        "beforeend",
        `
            <div
                class="sales-line odc"
                data-item-id="${item.id||""}"
                data-product-id="${s.escapeHtml(item.product_id||"")}"
                data-catalog-product-id="${s.escapeHtml(item.catalog_product_id||"")}"
            >

                <button
                    type="button"
                    class="sales-icon-btn"
                    data-o-find title="Buscar producto del catálogo" aria-label="Buscar producto del catálogo"
                >
                    ⌕
                </button>

                <input
                    data-o-qty
                    type="number"
                    min="0.001"
                    step="0.001"
                    value="${item.quantity??1}"
                    placeholder="Cant."
                >

                <input
                    data-o-code
                    value="${s.escapeHtml(item.code||"")}"
                    placeholder="Clave"
                >

                <textarea
                    data-o-desc
                    rows="2"
                    placeholder="Descripción"
                >${s.escapeHtml(item.description||"")}</textarea>

                <input
                    data-o-price
                    type="number"
                    min="0"
                    step="0.01"
                    value="${item.unit_price??""}"
                    placeholder="Precio"
                >

                <input
                    data-o-amount
                    readonly
                >

                <select data-o-currency>
                    <option value="M.N." ${item.currency!=="USD"?"selected":""}>M.N.</option>
                    <option value="USD" ${item.currency==="USD"?"selected":""}>USD</option>
                </select>

                <button
                    type="button"
                    class="sales-icon-btn danger"
                    data-o-remove
                >
                    −
                </button>

            </div>
        `
    );

    host.lastElementChild.dataset.linkedCode=item.code||"";
    calculateOrderLine(host.lastElementChild);
}

function orderLineClick(event){
    const row=event.target.closest(".sales-line");

    if(!row)return;

    if(event.target.closest("[data-o-remove]")){
        if(
            document.querySelectorAll("#salesOItems .sales-line").length>1
        ){
            row.remove();
        }

        return;
    }

    if(event.target.closest("[data-o-find]")){
        openCatalogProductLookup(row);
    }
}

function orderLineInput(event){
    const row=event.target.closest(".sales-line");

    if(row){
        if(event.target.matches("[data-o-code]")&&s.normalize(event.target.value)!==s.normalize(row.dataset.linkedCode||"")){
            row.dataset.catalogProductId="";
            row.dataset.productId="";
        }
        calculateOrderLine(row);
    }
}

function calculateOrderLine(row){
    row.querySelector("[data-o-amount]").value=
        (
            Number(row.querySelector("[data-o-qty]").value||0)
            *
            Number(row.querySelector("[data-o-price]").value||0)
        ).toFixed(2);
}

function applyCatalogProduct(row,p){
    if(!row?.isConnected || p.group_id!==value("salesOProductGroup"))return;
    row.dataset.productId=""; // Nunca enviar UUID del catálogo general a la FK histórica.
    row.dataset.catalogProductId=p.id;
    row.dataset.linkedCode=p.code||"";
    row.querySelector("[data-o-code]").value=p.code||"";
    row.querySelector("[data-o-desc]").value=p.description||"";
    row.querySelector("[data-o-price]").value=p.unit_price==null?"":Number(p.unit_price).toFixed(2);
    row.querySelector("[data-o-currency]").value=p.currency==="USD"?"USD":"M.N.";
    calculateOrderLine(row);
    row.querySelector("[data-o-price]").dispatchEvent(new Event("input",{bubbles:true}));
}
function lookupOrderCode(row){
    const code=row.querySelector("[data-o-code]").value.trim(), group=value("salesOProductGroup");
    if(!code||!group)return;
    if((row.dataset.catalogProductId||row.dataset.productId)&&s.normalize(code)===s.normalize(row.dataset.linkedCode||""))return;
    const matches=s.state.products.filter(p=>p.active!==false&&p.group_id===group&&s.normalize(p.code)===s.normalize(code));
    if(matches.length===1)applyCatalogProduct(row,matches[0]);
    else if(matches.length>1)s.toast("Hay claves duplicadas. Selecciona el producto con la lupa.",true);
}
function openCatalogProductLookup(row){
    const group=value("salesOProductGroup");
    if(!group||!s.byId("productGroups",group)){s.toast("Selecciona primero un grupo de productos activo.",true);return;}
    const products=()=>s.state.products.filter(p=>p.active!==false&&p.group_id===group);
    s.openNestedModal({
        kicker:"CATÁLOGO DE PRODUCTOS",title:"Buscar producto · ODC",wide:true,
        body:`<button type="button" class="sales-btn primary" data-odc-create>+ Nuevo producto</button>
          <input class="sales-modal-search" type="search" data-odc-search placeholder="Buscar clave o descripción...">
          <div class="sales-list" data-odc-results></div>`,
        onOpen(layer){
            const search=layer.querySelector("[data-odc-search]"),list=layer.querySelector("[data-odc-results]");
            function render(){
                const q=s.normalize(search.value);
                list.innerHTML=products().filter(p=>!q||s.normalize(`${p.code} ${p.description}`).includes(q)).map(p=>`<div class="ggv31-picker-item">
                    <button type="button" class="sales-pick-row" data-odc-pick="${s.escapeHtml(p.id)}"><strong>${s.escapeHtml(p.code||"—")}</strong><span>${s.escapeHtml(p.description||"")}</span><em>${p.unit_price==null?"Sin precio asignado":s.escapeHtml(s.money(p.unit_price,p.currency||"M.N."))}</em></button>
                    <button type="button" class="ggv31-edit-product" data-odc-edit="${s.escapeHtml(p.id)}">Editar</button></div>`).join("")||'<div class="sales-empty">Sin coincidencias.</div>';
            }
            search.oninput=render;
            layer.querySelector("[data-odc-create]").onclick=()=>GGSalesPlus.quickProduct(document.getElementById("salesOrderForm"),render,"salesOProductGroup");
            list.onclick=e=>{
                const edit=e.target.closest("[data-odc-edit]");
                if(edit){GGSalesQuoteV31.editProduct(edit.dataset.odcEdit,render);return;}
                const pick=e.target.closest("[data-odc-pick]");
                if(!pick)return;
                const p=products().find(p=>p.id===pick.dataset.odcPick);
                if(p&&row.isConnected&&value("salesOProductGroup")===group){applyCatalogProduct(row,p);s.closeNestedModal(layer);}
            };
            render();
            search.focus();
        }
    });
}

function collectOrder(){
    return [
        ...document.querySelectorAll("#salesOItems .sales-line")
    ].map((row,index)=>({
        id:row.dataset.itemId||null,
        product_id:row.dataset.productId||null,
        catalog_product_id:row.dataset.catalogProductId||null,
        position:index+1,
        quantity:Number(row.querySelector("[data-o-qty]").value||0),
        code:row.querySelector("[data-o-code]").value.trim(),
        description:row.querySelector("[data-o-desc]").value.trim(),
        unit_price:Number(row.querySelector("[data-o-price]").value||0),
        currency:row.querySelector("[data-o-currency]").value
    }));
}

async function saveOrder(event,id){
    event.preventDefault();

    const message=document.getElementById("salesOMsg");

    const items=collectOrder();
    if(!value("salesOProductGroup")){message.textContent="Selecciona un grupo de productos.";return;}
    if(
        !items.length || items.some(
            item=>
                item.quantity<=0
                ||
                !item.description || !Number.isFinite(item.unit_price) || item.unit_price<0 || !Number.isFinite(item.quantity)
        )
    ){
        message.textContent="Revisa las partidas.";
        return;
    }

    const form=event.currentTarget;
    if(form.dataset.saving==="1")return;
    form.dataset.saving="1";
    const save=document.querySelector('[form="salesOrderForm"]');
    if(save)save.disabled=true;
    let committed=false;
    try{
        const beganAt = new Date().toISOString();
        const {data,error}=await s.db.rpc("sales_save_purchase_order_catalog_v6",
            {
                p_order_id:id,
                p_header:{
                    agent_id:value("salesOAgent"),
                    company_id:value("salesOCompany"),
                    supplier_id:value("salesOSupplier"),
                    catalog_product_group_id:value("salesOProductGroup"),
                    pickup_address:value("salesPlusAddress"),
                    order_date:value("salesODate"),
                    instructions:document.getElementById("salesOInstructions").value.trim()
                },
                p_items:items
            }
        );

        if(error)throw error;
        committed=true;

        await GGSalesPlus.saved(
            "odc",
            data,
            id,
            beganAt,
            true // campos complementarios ya guardados atómicamente por la RPC V6
        );

        s.closeModal();

        await loadOrders();

        s.toast("ODC guardada.");
    }catch(error){
        message.textContent=committed?"ODC guardada. No la vuelvas a crear. "+error.message:error.message;
    }finally{
        if(!committed){delete form.dataset.saving;if(save)save.disabled=false;}
    }
}

async function archive(table,id,stateKey,callback){
    if(!confirm("¿Eliminar este registro?"))return;

    try{
        const {error}=await s.db
            .from(table)
            .update({active:false})
            .eq("id",id);

        if(error)throw error;

        await s.reload(stateKey);

        s.toast("Eliminado.");

        callback();
    }catch(error){
        s.toast(error.message,true);
    }
}

function field(label,id,required=false){
    return `
        <div class="sales-field">
            <label>${label}</label>
            <input id="${id}" ${required?"required":""}>
        </div>
    `;
}

function options(rows,label,selected=""){
    return `
        <option value="">Selecciona...</option>
        ${
            rows.map(row=>`
                <option
                    value="${row.id}"
                    ${row.id===selected?"selected":""}
                >
                    ${s.escapeHtml(row[label])}
                </option>
            `).join("")
        }
    `;
}

function statusLabel(status){
    return ({
        pending:"Pendiente",
        partial_warehouse:"Parcial / En Almacén",
        in_warehouse:"En Almacén",
        completed:"Completada",
        unknown:"Sin verificar",
        cancelled:"Cancelada"
    })[status]||status;
}

function value(id){
    return document.getElementById(id)?.value?.trim()||"";
}

function nullable(value){
    return value||null;
}

function set(id,value){
    const node=document.getElementById(id);
    if(node)node.value=value??"";
}

})();