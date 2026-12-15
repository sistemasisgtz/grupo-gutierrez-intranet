// =========================================================
// GRUPO GUTIERREZ
// ALMACÉN · MOVIMIENTOS
// =========================================================

(() => {

    "use strict";


    let wh;

    let selectedProductId =
        null;


    ready(
        init
    );


    function ready(
        callback
    ) {

        if (
            window.GGWarehouse
                ?.state
                ?.ready
        ) {

            callback();

        }

        else {

            document.addEventListener(
                "ggwarehouse:ready",
                callback,
                {
                    once:
                        true
                }
            );

        }

    }


    function init() {


        wh =
            window.GGWarehouse;


        bindEvents();

        renderRecentMovements();


        document.addEventListener(
            "ggwarehouse:movements",
            renderRecentMovements
        );


        document.addEventListener(
            "ggwarehouse:refresh",
            renderRecentMovements
        );

    }


    function bindEvents() {


        document
            .getElementById(
                "openIncomeMovement"
            )
            ?.addEventListener(

                "click",

                () =>
                    openMovementModal(
                        "ingreso"
                    )

            );


        document
            .getElementById(
                "openOutcomeMovement"
            )
            ?.addEventListener(

                "click",

                () =>
                    openMovementModal(
                        "egreso"
                    )

            );

    }


    function renderRecentMovements() {


        if (
            !wh
        ) {

            return;

        }


        const host =
            document.getElementById(
                "warehouseRecentMovements"
            );


        const count =
            document.getElementById(
                "warehouseRecentMovementCount"
            );


        if (
            !host
        ) {

            return;

        }


        const items =
            wh.state.recentMovements
            ||
            [];


        if (
            count
        ) {

            count.textContent =

                `${items.length} ${
                    items.length ===
                    1
                        ?
                        "registro"
                        :
                        "registros"
                }`;

        }


        if (
            !items.length
        ) {

            host.innerHTML = `

                <div class="warehouse-empty">
                    Todavía no hay movimientos de almacén.
                </div>

            `;

            return;

        }


        host.innerHTML =
            items
                .map(
                    item => {


                        const product =
                            wh.state.products
                                .find(
                                    p =>
                                        p.id ===
                                        item.product_id
                                );


                        const isIn =
                            item.movement_type ===
                            "ingreso";


                        return `

                            <article class="warehouse-feed-item">

                                <span
                                    class="
                                        warehouse-feed-badge
                                        ${
                                            isIn
                                                ?
                                                "in"
                                                :
                                                "out"
                                        }
                                    "
                                >
                                    ${
                                        isIn
                                            ?
                                            "INGRESO"
                                            :
                                            "EGRESO"
                                    }
                                </span>


                                <div class="warehouse-feed-copy">

                                    <strong>
                                        ${
                                            wh.escapeHtml(

                                                product

                                                    ?

                                                    `${product.folio} · ${product.description_main}`

                                                    :

                                                    "Producto"

                                            )
                                        }
                                    </strong>

                                    <small>

                                        ${
                                            isIn
                                                ?
                                                "+"
                                                :
                                                "−"
                                        }

                                        ${
                                            wh.formatQty(
                                                item.quantity
                                            )
                                        }

                                        ${
                                            wh.escapeHtml(
                                                product?.unit
                                                ||
                                                ""
                                            )
                                        }

                                        · Stock

                                        ${
                                            wh.formatQty(
                                                item.stock_before
                                            )
                                        }

                                        →

                                        ${
                                            wh.formatQty(
                                                item.stock_after
                                            )
                                        }

                                    </small>

                                </div>


                                <div class="warehouse-feed-meta">

                                    ${
                                        wh.escapeHtml(
                                            item.requested_by_email
                                            ||
                                            "Usuario"
                                        )
                                    }

                                    <br>

                                    ${
                                        wh.formatDateTime(
                                            item.created_at
                                        )
                                    }

                                </div>


                            </article>

                        `;

                    }
                )
                .join(
                    ""
                );

    }


    function openMovementModal(type) {
        const ingreso=type==='ingreso', esc=wh.escapeHtml, lines=new Map();
        let busy=false,batch=null,lastPayload=null,uncertain=false;
        wh.openModal({title:ingreso?'Ingreso de material':'Salida de material',kicker:'ALMACÉN · MOVIMIENTO POR PARTIDAS',wide:true,
          body:`<form id="ggWhMoveBatch"><div class="ggwh-move-meta">${ingreso?'<label>Proveedor *<input name="supplier" required></label><label>Factura *<input name="invoice" required></label>':'<label>Cliente<input name="customer"></label><label>Remisión<input name="remision"></label>'}<label>Motivo ${ingreso?'(opcional)':'*'}<input name="reason" ${ingreso?'':'required'}></label></div><div class="ggwh-move-search"><label>Buscar producto<input id="ggWhMoveSearch" placeholder="Código, folio o descripción" autocomplete="off"></label><div id="ggWhMoveResults"></div></div><div class="ggwh-scroll"><table class="ggwh-table"><thead><tr><th>Partida / producto</th><th>Existencia</th><th>Cantidad</th><th></th></tr></thead><tbody id="ggWhMoveRows"></tbody></table></div><p id="ggWhMoveMessage" role="status"></p></form>`,
          footer:'<button type="submit" class="module-button module-button-primary" form="ggWhMoveBatch" id="ggWhMoveSave">Registrar movimiento</button>',onOpen(root){
           const $=s=>root.querySelector(s),form=$('#ggWhMoveBatch'),search=$('#ggWhMoveSearch'),results=$('#ggWhMoveResults'),body=$('#ggWhMoveRows'),msg=$('#ggWhMoveMessage'),save=$('#ggWhMoveSave');
           const products=wh.state.products.filter(p=>p.active);
           function showSearch(){const q=wh.normalize(search.value.trim());const found=q?products.filter(p=>wh.normalize([p.code,p.folio,p.description_main,p.description_long].join(' ')).includes(q)).slice(0,12):[];results.innerHTML=found.map(p=>`<button type="button" data-add="${esc(p.id)}"><strong>${esc(p.code)}</strong> ${esc(p.description_main)} <small>Stock: ${esc(p.stock)} ${esc(p.unit)}</small></button>`).join('')||(q?'<small>Sin coincidencias</small>':'');}
           function render(){body.innerHTML=lines.size?[...lines.values()].map((l,i)=>`<tr><td><strong>${i+1}. ${esc(l.p.code)}</strong><small>${esc(l.p.description_main)}</small></td><td>${esc(l.p.stock)} ${esc(l.p.unit)}</td><td><input aria-label="Cantidad ${esc(l.p.code)}" type="number" min="0.001" step="any" required data-qty="${esc(l.p.id)}" value="${esc(l.qty)}"></td><td><button type="button" data-remove="${esc(l.p.id)}" title="Quitar partida">×</button></td></tr>`).join(''):'<tr><td colspan="4">Busca y agrega los productos del movimiento.</td></tr>';save.disabled=busy||!lines.size;save.textContent=`Registrar ${lines.size} partida(s)`;}
           function lock(b){busy=b;form.querySelectorAll('input,button').forEach(x=>x.disabled=b||uncertain);save.disabled=b||!lines.size;save.textContent=b?'Registrando lote…':uncertain?'Reintentar mismo lote':`Registrar ${lines.size} partida(s)`;}
           search.oninput=showSearch;results.onclick=e=>{const b=e.target.closest('[data-add]');if(!b||busy||uncertain)return;const p=products.find(x=>x.id===b.dataset.add);if(!p)return;if(lines.has(p.id)){body.querySelector(`[data-qty="${p.id}"]`)?.focus();return;}if(lines.size>=100){msg.textContent='Máximo 100 partidas.';return;}lines.set(p.id,{p,qty:1});search.value='';showSearch();render();body.querySelector(`[data-qty="${p.id}"]`)?.focus();};
           body.oninput=e=>{const l=lines.get(e.target.dataset.qty);if(l&&!busy&&!uncertain)l.qty=e.target.value;};body.onclick=e=>{const b=e.target.closest('[data-remove]');if(b&&!busy&&!uncertain){lines.delete(b.dataset.remove);render();}};
           root.querySelector('.warehouse-modal').addEventListener('click',e=>{if((busy||uncertain)&&e.target.closest('[data-wh-close-modal]')){e.preventDefault();e.stopImmediatePropagation();}},true);
           form.onsubmit=async e=>{e.preventDefault();if(busy||!lines.size)return;let payload;if(uncertain)payload=lastPayload;else{const get=n=>form.elements[n]?.value.trim()||null;const items=[...lines.values()].map(l=>({product_id:l.p.id,quantity:Number(l.qty)}));if(items.some(i=>!Number.isFinite(i.quantity)||i.quantity<=0)){msg.textContent='Todas las cantidades deben ser mayores a cero.';return;}if(!ingreso&&items.some(i=>i.quantity>Number(lines.get(i.product_id).p.stock))){msg.textContent='Una partida supera la existencia disponible.';return;}if(ingreso&&(!get('supplier')||!get('invoice'))||!ingreso&&!get('reason')){msg.textContent='Completa los campos obligatorios.';return;}payload={p_type:type,p_items:items,p_supplier:get('supplier'),p_invoice:get('invoice'),p_customer:get('customer'),p_remision:get('remision'),p_reason:get('reason')};if(JSON.stringify(payload)!==JSON.stringify(lastPayload))batch=crypto.randomUUID();lastPayload=payload;if(!confirm(`Registrar ${items.length} partidas de ${type}?`))return;}
            lock(true);msg.textContent='Aplicando movimiento completo…';try{const {data,error}=await wh.db.rpc('gg_wh_movements_v1',{p_batch_id:batch,...payload});if(error)throw error;uncertain=false;wh.closeModal();wh.toast(`${data.count} partidas registradas; stock actualizado.`);try{await Promise.all([wh.reloadProducts(),wh.reloadRecentMovements()]);document.dispatchEvent(new CustomEvent('ggwarehouse:history-refresh'));}catch(err){wh.toast('Movimiento guardado; actualiza el módulo: '+err.message,true);}}
            catch(err){uncertain=!err.code||err.code==='FETCH_ERROR'||['PGRST000','PGRST001','PGRST002','PGRST003'].includes(err.code);msg.textContent=(uncertain?'Respuesta no confirmada. Reintenta el mismo lote: ':'No se aplicó ninguna partida: ')+err.message;}finally{lock(false);}};
           render();
          }});
    }
})();
