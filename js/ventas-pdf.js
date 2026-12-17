(() => {

    "use strict";


    let s =
        null;


    let libPromise =
        null;


    // =========================================================
    // PALETA CORPORATIVA
    // =========================================================

    const C = {

        navy:
            [
                43,
                61,
                75
            ],

        steel:
            [
                70,
                94,
                111
            ],

        pale:
            [
                236,
                241,
                244
            ],

        paleBlue:
            [
                226,
                234,
                239
            ],

        line:
            [
                199,
                209,
                216
            ],

        text:
            [
                40,
                48,
                54
            ],

        muted:
            [
                104,
                117,
                126
            ],

        white:
            [
                255,
                255,
                255
            ]

    };


    // =========================================================
    // API PÚBLICA
    // =========================================================

    window.GGSalesPDF = {

        quote,
        quoteDraft,

        remission,
        remissionDraft,
        purchaseOrderDraft,
        preview: showPreview,

        purchaseOrder,

        materialRequest

    };


    document.addEventListener(

        "ggsales:ready",

        () => {

            s =
                window.GGSales;

        }

    );


    // Contexto mínimo para reutilizar el PDF de ODC desde Almacén, sin iniciar Ventas.
    document.addEventListener("ggwarehouse:ready",()=>{
        const wh=window.GGWarehouse;
        s={db:wh.db,date:value=>wh.formatDate(/^\d{4}-\d{2}-\d{2}$/.test(value)?value+"T12:00:00":value),assetDataUrl:async path=>{
            const {data,error}=await wh.db.storage.from("sales-assets").download(path);
            if(error)throw error;
            return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(data);});
        }};
    });

    // =========================================================
    // JSPDF
    // =========================================================

    async function ensureLib() {


        if (
            window.jspdf
            ?.jsPDF
        ) {

            return;

        }


        if (
            !libPromise
        ) {

            libPromise =
                new Promise(

                    (
                        resolve,
                        reject
                    ) => {


                        const src =
                            "https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js";


                        const old =
                            document.querySelector(

                                `script[src="${src}"]`

                            );


                        if (
                            old
                        ) {

                            old.addEventListener(

                                "load",

                                resolve,

                                {
                                    once:
                                        true
                                }

                            );


                            old.addEventListener(

                                "error",

                                reject,

                                {
                                    once:
                                        true
                                }

                            );


                            return;

                        }


                        const script =
                            document.createElement(
                                "script"
                            );


                        script.src =
                            src;


                        script.async =
                            true;


                        script.onload =
                            resolve;


                        script.onerror =
                            reject;


                        document.head.appendChild(
                            script
                        );

                    }

                );

        }


        await libPromise;


        if (
            !window.jspdf
            ?.jsPDF
        ) {

            throw new Error(
                "No se pudo cargar jsPDF."
            );

        }

    }


    // =========================================================
    // DOCUMENTO CARTA
    // =========================================================

    function createDoc() {


        const {
            jsPDF
        } =
            window.jspdf;


        return new jsPDF({

            orientation:
                "portrait",

            unit:
                "mm",

            format:
                "letter",

            compress:
                true

        });

    }


    function layout(
        doc
    ) {


        const width =
            doc.internal
                .pageSize
                .getWidth();


        const height =
            doc.internal
                .pageSize
                .getHeight();


        const margin =
            12;


        return {

            width,

            height,

            margin,


            contentWidth:

                width
                -
                margin
                *
                2,


            contentBottom:

                height
                -
                15

        };

    }


    // =========================================================
    // COTIZACIÓN
    // =========================================================

    async function quote(
        id, preview=false
    ) {


        await ensureLib();


        const {
            data: q,
            error
        } =
            await s.db
                .from(
                    "sales_quotes"
                )
                .select(
                    "*"
                )
                .eq(
                    "id",
                    id
                )
                .single();


        if (
            error
        ) {

            throw error;

        }


        const {
            data: items,
            error: itemError
        } =
            await s.db
                .from(
                    "sales_quote_items"
                )
                .select(
                    "*"
                )
                .eq(
                    "quote_id",
                    id
                )
                .order(
                    "position"
                );


        if (
            itemError
        ) {

            throw itemError;

        }


        const { data: salesV3, error: extrasError } = await s.db
            .from('sales_quote_extras_v3')
            .select('*')
            .eq('quote_id', id)
            .maybeSingle();
        if (extrasError) throw new Error('Datos adicionales de cotización: ' + extrasError.message);

        return await renderCommercialPdf({

            preview,
            salesV3,

            kind:
                "COTIZACIÓN",

            folio:
                q.folio,

            date:
                q.quote_date,

            status:
                q.status,

            agent:
                q.agent_snapshot,

            client:
                q.client_snapshot,

            company:
                q.company_snapshot,

            companyDetails:
                GGSalesPlus.companyDetails(
                    q.format_id,
                    q.company_id || q.company_snapshot?.id,
                    q.company_snapshot
                ),

            remissionDetail:
                q.remission_detail || "",

            format:
                q.format_snapshot,

            items:
                items
                ||
                [],

            ivaEnabled:
                q.iva_enabled,

            ivaRate:
                q.iva_rate,

            source:
                null,

            filename:
                `${q.folio}.pdf`

        });

    }


    async function quoteDraft(data){
        await ensureLib();
        return renderCommercialPdf({...data, kind:"COTIZACIÓN", preview:true});
    }

    // =========================================================
    // REMISIÓN
    // =========================================================

    async function remissionDraft(data){
        await ensureLib();
        return renderCommercialPdf({...data, kind:"REMISIÓN", preview:true});
    }
    async function purchaseOrderDraft(order,items){
        await ensureLib();
        return renderPurchaseOrderPdf(order,items,true);
    }
    async function showPreview(makeBlob){
        const dialog=document.createElement('dialog');
        dialog.className='gg4-preview';
        dialog.innerHTML='<header><div><strong>Vista previa del PDF</strong><small>Sin descargar ni guardar cambios</small></div><button type="button" class="sales-btn">Cerrar ×</button></header><div class="gg4-preview-body" role="status">Generando PDF…</div>';
        document.body.append(dialog); let url;
        dialog.querySelector('button').onclick=()=>dialog.close();
        dialog.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);dialog.remove();},{once:true});
        try{dialog.showModal();const blob=await makeBlob();if(!dialog.isConnected||!dialog.open)return;
            url=URL.createObjectURL(blob);const frame=document.createElement('iframe');frame.title='Vista previa del PDF';frame.src=url;
            dialog.querySelector('.gg4-preview-body').replaceChildren(frame);
        }catch(e){if(dialog.open)dialog.close();else dialog.remove();throw e;}
    }

    async function remission(
        id, preview=false
    ) {


        await ensureLib();


        const {
            data: r,
            error
        } =
            await s.db
                .from(
                    "sales_remissions"
                )
                .select(
                    "*"
                )
                .eq(
                    "id",
                    id
                )
                .single();


        if (
            error
        ) {

            throw error;

        }


        const {
            data: items,
            error: itemError
        } =
            await s.db
                .from(
                    "sales_remission_items"
                )
                .select(
                    "*"
                )
                .eq(
                    "remission_id",
                    id
                )
                .order(
                    "position"
                );


        if (
            itemError
        ) {

            throw itemError;

        }


        return await renderCommercialPdf({
            preview,
            deliveryRecipient: r.delivery_recipient || "",
            kind:
                "REMISIÓN",

            folio:
                r.folio,

            date:
                r.remission_date,

            status:
                r.status,

            agent:
                r.agent_snapshot,

            client:
                r.client_snapshot,

            company:
                r.company_snapshot,

            companyDetails:
                GGSalesPlus.companyDetails(
                    r.format_id,
                    r.company_id,
                    r.company_snapshot
                ),

            deliveryAddress:
                r.delivery_address || "",

            format:
                r.format_snapshot,

            items:
                items
                ||
                [],

            ivaEnabled:
                r.iva_enabled,

            ivaRate:
                r.iva_rate,

            source:
                r.source_quote_folio
                ||
                null,

            filename:
                `${r.folio}.pdf`

        });

    }


    // =========================================================
    // ODC
    // =========================================================

    async function purchaseOrder(
        id, preview=false
    ) {


        await ensureLib();


        const {
            data: order,
            error
        } =
            await s.db
                .from(
                    "sales_purchase_orders"
                )
                .select(
                    "*"
                )
                .eq(
                    "id",
                    id
                )
                .single();


        if (
            error
        ) {

            throw error;

        }


        const {
            data: items,
            error: itemError
        } =
            await s.db
                .from(
                    "sales_purchase_order_items"
                )
                .select(
                    "*"
                )
                .eq(
                    "purchase_order_id",
                    id
                )
                .order(
                    "position"
                );


        if (
            itemError
        ) {

            throw itemError;

        }


        const {data: shipping,error: shippingError}=await s.db.rpc('gg_ship_sales_status',{p_ids:[id]});
        if(shippingError)throw shippingError;
        return await renderPurchaseOrderPdf(

            {...order,status:shipping?.[id]||'unknown'},

            items
            ||
            [], preview

        );

    }


    // =========================================================
    // PDF COTIZACIÓN / REMISIÓN
    // =========================================================

    async function renderCommercialPdf(
        data
    ) {


        const doc =
            createDoc();


        const l =
            layout(
                doc
            );


        const logo =
            await asset(

                data.company
                    ?.logo_path

            );


        const signature =
            await asset(

                data.format
                    ?.signature_path

            );


        let y =
            drawMainHeader(

                doc,

                l,

                data,

                logo

            );



        if (data.kind === 'COTIZACIÓN' && data.salesV3?.show_requisition && data.salesV3.requisition) {
            y = drawCompactNote(doc, l, data, y, 'REQUISICIÓN', data.salesV3.requisition);
        }
        if (data.kind === 'COTIZACIÓN' && data.salesV3?.show_dependency && data.salesV3.dependency_snapshot) {
            const dep = data.salesV3.dependency_snapshot;
            const value = [dep.name, dep.quote_text].filter(Boolean).join(' · ');
            if (value) y = drawCompactNote(doc, l, data, y, 'DEPENDENCIA', value);
        }

        if (data.deliveryAddress || data.deliveryRecipient) {
            y = drawCompactNote(
                doc, l, data, y,
                "DIRECCIÓN DE ENTREGA",
                data.deliveryAddress || "", data.deliveryRecipient || ""
            );
        }

        y =
            drawCommercialInfo(

                doc,

                l,

                data,

                y

            );


        if (
            data.kind === "REMISIÓN" &&
            data.format?.remission_text
        ) {

            y =
                drawCompactNote(

                    doc,

                    l,

                    data,

                    y,

                    "REFERENCIA / REMISIÓN",

                    data.format
                        .remission_text

                );

        }


        y =
            drawSectionTitle(

                doc,

                l,

                data,

                y,

                "PARTIDAS"

            );


        y =
            drawItemsTable(

                doc,

                l,

                data,

                data.items,

                data.format
                    ?.line_fields

                ||

                defaultFields(),

                y

            );


        y =
            drawTotals(

                doc,

                l,

                data,

                data.items,

                data.ivaEnabled,

                data.ivaRate,

                y

            );


        if (
            data.format
                ?.conditions
        ) {

            y =
                drawLongTextSection(

                    doc,

                    l,

                    data,

                    y,

                    "   ",

                    data.format
                        .conditions

                );

        }


        drawSignatureAtBottom(

            doc,

            l,

            data,

            signature,

            y

        );


        addFooters(

            doc,

            l,

            data.kind,

            data.folio

        );


        if(data.preview) return doc.output("blob");
        doc.save(
            data.filename
        );

    }


    // =========================================================
    // PDF ODC
    // =========================================================

    async function renderPurchaseOrderPdf(
        order,
        items, preview=false
    ) {


        const doc =
            createDoc();


        const l =
            layout(
                doc
            );


        // GG ODC V6.1: datos fiscales en cabecera e IVA en el PDF.
        const data = {

            kind:
                "ORDEN DE COMPRA",

            folio:
                order.folio,

            company:
                order.company_snapshot,

            companyDetails: window.GGSalesPlus ? GGSalesPlus.companyDetails(null, order.company_id, order.company_snapshot) : (order.shipping_company_details || order.company_snapshot?.company_details || ""),

            status:
                order.status

        };


        const logo =
            await asset(

                order.company_snapshot
                    ?.logo_path

            );


        let y =
            drawMainHeader(

                doc,

                l,

                data,

                logo

            );

        if (order.pickup_address) {
            y = drawCompactNote(
                doc, l, data, y,
                "DIRECCIÓN DE RECOGER",
                order.pickup_address
            );
        }

        y =
            drawPurchaseOrderInfo(

                doc,

                l,

                order,

                y

            );


        y =
            drawSectionTitle(

                doc,

                l,

                data,

                y,

                "PARTIDAS"

            );


        y =
            drawItemsTable(

                doc,

                l,

                data,

                items,

                {

                    quantity:
                        true,

                    unit:
                        false,

                    code:
                        true,

                    description:
                        true,

                    unit_price:
                        true,

                    amount:
                        true,

                    currency:
                        true

                },

                y

            );


        y =
            drawTotals(

                doc,

                l,

                data,

                items,

                true,

                0.16,

                y

            );


        if (
            order.instructions
        ) {

            y =
                drawLongTextSection(

                    doc,

                    l,

                    data,

                    y,

                    "INSTRUCCIONES",

                    order.instructions

                );

        }


        // Firma manuscrita: se reserva espacio al final, sin invadir instrucciones ni totales.
        const signatureTop=l.height-54;
        if(y>signatureTop-5){doc.addPage();drawContinuationHeader(doc,l,data);}
        const center=l.width/2;
        doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(...C.text);
        doc.text("AUTORIZACIÓN FINANZAS",center,signatureTop,{align:"center"});
        doc.setDrawColor(...C.steel);doc.setLineWidth(.35);
        doc.line(center-42,signatureTop+19,center+42,signatureTop+19);

        addFooters(

            doc,

            l,

            data.kind,

            data.folio

        );


        if(preview) return doc.output("blob");
        doc.save(
            `${order.folio}.pdf`
        );

    }


    // =========================================================
    // HEADER PRINCIPAL
    // =========================================================

    function drawMainHeader(
        doc,
        l,
        data,
        logo
    ) {


        doc.setFillColor(
            ...C.navy
        );


        doc.rect(

            0,

            0,

            l.width,

            4,

            "F"

        );


        const logoX =
            l.margin;


        const logoY =
            8;


        const logoW =
            45;


        const logoH =
            21;


        doc.setFillColor(
            ...C.pale
        );


        doc.setDrawColor(
            ...C.line
        );


        doc.roundedRect(

            logoX,

            logoY,

            logoW,

            logoH,

            2,

            2,

            "FD"

        );


        if (
            logo
        ) {

            drawImageContain(

                doc,

                logo,

                logoX
                +
                2,

                logoY
                +
                2,

                logoW
                -
                4,

                logoH
                -
                4

            );

        }

        else {

            doc.setTextColor(
                ...C.steel
            );


            doc.setFont(
                "helvetica",
                "bold"
            );


            doc.setFontSize(
                9
            );


            doc.text(

                "GG",

                logoX
                +
                logoW
                /
                2,

                logoY
                +
                10.8,

                {
                    align:
                        "center"
                }

            );

        }


        // GG V5.4: datos fiscales en el encabezado comercial.
        let headerRuleY = 30;
        let overflowCompany = [];
        const commercial = data.kind === "COTIZACIÓN" || data.kind === "REMISIÓN" || data.kind === "ORDEN DE COMPRA";
        if (commercial) {
            const x = logoX + logoW + 5;
            const right = l.width - l.margin;
            // Reservar el ancho real del tipo de documento, folio y estado.
            doc.setFont("helvetica", "bold");
            doc.setFontSize(14);
            const kindW = doc.getTextWidth(text(data.kind));
            doc.setFontSize(9.5);
            const folioW = doc.getTextWidth(text(data.folio));
            const maxW = Math.max(20, right - Math.max(32, kindW, folioW) - 5 - x);
            doc.setFontSize(10.5);
            doc.setTextColor(...C.text);
            const nameLines = wrapPreservingBreaks(doc, data.company?.name || "EMPRESA", maxW);
            let nameY = 14;
            for (const line of nameLines) {
                doc.text(line, x, nameY);
                nameY += 4.1;
            }
            let subtitleY = nameY + 0.9;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.3);
            doc.setTextColor(...C.muted);
            for (const line of wrapPreservingBreaks(doc, "GRUPO GUTIERREZ · DOCUMENTO COMERCIAL", maxW)) {
                doc.text(line, x, subtitleY);
                subtitleY += 2.8;
            }
            const details = text(data.companyDetails).trim();
            if (details) {
                doc.setFontSize(6.3);
                doc.setTextColor(...C.text);
                const lines = wrapPreservingBreaks(doc, details, maxW);
                let detailY = subtitleY + 1.1;
                // Normalmente cabe en el hueco actual. Si es extenso, crecer
                // hasta 75 mm; contenido excepcional continúa en una sección paginada.
                for (let i = 0; i < lines.length; i++) {
                    if (detailY > 72) { overflowCompany = lines.slice(i); break; }
                    doc.text(lines[i], x, detailY);
                    headerRuleY = Math.max(headerRuleY, detailY + 2.8);
                    detailY += 2.8;
                }
            }
            headerRuleY = Math.max(headerRuleY, subtitleY + 0.3);
        } else {
            doc.setTextColor(
                ...C.text
            );


            doc.setFont(
                "helvetica",
                "bold"
            );


            doc.setFontSize(
                10.5
            );


            doc.text(

                text(

                    data.company
                        ?.name

                    ||

                    "EMPRESA"

                ),

                logoX
                +
                logoW
                +
                5,

                14

            );


            doc.setFont(
                "helvetica",
                "normal"
            );


            doc.setFontSize(
                6.3
            );


            doc.setTextColor(
                ...C.muted
            );


            doc.text(

                "GRUPO GUTIERREZ · DOCUMENTO COMERCIAL",

                logoX
                +
                logoW
                +
                5,

                19

            );
        }

        doc.setTextColor(
            ...C.navy
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            14
        );


        doc.text(

            data.kind,

            l.width
            -
            l.margin,

            13,

            {
                align:
                    "right"
            }

        );


        doc.setFontSize(
            9.5
        );


        doc.setTextColor(
            ...C.steel
        );


        doc.text(

            data.folio,

            l.width
            -
            l.margin,

            19,

            {
                align:
                    "right"
            }

        );


        drawStatusChip(

            doc,

            statusLabel(
                data.status
            ),

            l.width
            -
            l.margin
            -
            32,

            22,

            32

        );


        doc.setDrawColor(
            ...C.line
        );


        doc.setLineWidth(
            .35
        );


        doc.line(

            l.margin,

            headerRuleY,

            l.width
            -
            l.margin,

            headerRuleY

        );

        let nextY = headerRuleY + 5;
        if (overflowCompany.length) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.2);
            nextY = drawLongTextSection(doc, l, data, nextY,
                "DATOS DE LA EMPRESA · CONTINUACIÓN", overflowCompany.join("\n"));
        }
        return nextY;

    }


    // =========================================================
    // HEADER PÁGINAS SIGUIENTES
    // =========================================================

    function drawContinuationHeader(
        doc,
        l,
        data
    ) {


        doc.setFillColor(
            ...C.navy
        );


        doc.rect(

            0,

            0,

            l.width,

            4,

            "F"

        );


        doc.setTextColor(
            ...C.text
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            9
        );


        doc.text(

            `${data.kind} · ${data.folio}`,

            l.margin,

            12

        );


        doc.setFont(
            "helvetica",
            "normal"
        );


        doc.setFontSize(
            6.2
        );


        doc.setTextColor(
            ...C.muted
        );


        doc.text(

            text(

                data.company
                    ?.name

                ||

                "GRUPO GUTIERREZ"

            ),

            l.width
            -
            l.margin,

            12,

            {
                align:
                    "right"
            }

        );


        doc.setDrawColor(
            ...C.line
        );


        doc.line(

            l.margin,

            16,

            l.width
            -
            l.margin,

            16

        );


        return 21;

    }


    // =========================================================
    // ESTATUS
    // =========================================================

    function drawStatusChip(
        doc,
        label,
        x,
        y,
        width
    ) {


        doc.setFillColor(
            ...C.paleBlue
        );


        doc.roundedRect(

            x,

            y,

            width,

            5.5,

            2.75,

            2.75,

            "F"

        );


        doc.setTextColor(
            ...C.steel
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            5.5
        );


        doc.text(

            text(
                label
            )
                .toUpperCase(),

            x
            +
            width
            /
            2,

            y
            +
            3.7,

            {
                align:
                    "center"
            }

        );

    }


    // =========================================================
    // DATOS COTIZACIÓN / REMISIÓN
    // USUARIO / CORREO NO SE IMPRIME
    // =========================================================

    function drawCommercialInfo(
        doc,
        l,
        data,
        y
    ) {


        const fields =
            data.format
                ?.client_fields

            ||

            {};


        const client =
            data.client

            ||

            {};


        const left =
            [];


        if (
            fields.legal_name !==
            false
        ) {

            left.push([
                "Cliente",
                client.legal_name
                ||
                "—"
            ]);

        }


        if (
            fields.rfc
        ) {

            left.push([
                "RFC",
                client.rfc
                ||
                "—"
            ]);

        }


        if (
            fields.address
        ) {

            left.push([
                "Dirección",
                client.address
                ||
                "—"
            ]);

        }


        if (
            fields.email
        ) {

            left.push([
                "Correo",
                client.email
                ||
                "—"
            ]);

        }


        if (
            fields.phone
        ) {

            left.push([
                "Teléfono",
                client.phone
                ||
                "—"
            ]);

        }


        const c = data.salesV3
            ? data.salesV3.contact_snapshot
            : client.contacts?.[0];
        if (c && (fields.contact || data.salesV3)) {
            left.push([
                'Contacto',
                [c.name,c.title,c.phone,c.email].filter(Boolean).join(' · ')
            ]);
        }


        // IMPORTANTE:
        // NO mostramos usuario ni correo del creador.

        const right = [

            [
                "Fecha",

                s.date(
                    data.date
                )
            ],

            [
                "Agente",

                data.agent
                ||
                "—"
            ],

            [
                "Interno",

                statusLabel(
                    data.status
                )
            ]

        ];


        if (
            data.source
        ) {

            right.push([
                "Cotización",
                data.source
            ]);

        }


        return drawTwoCards(

            doc,

            l,

            data,

            y,

            "DATOS DEL CLIENTE",

            left,

            "DATOS DEL DOCUMENTO",

            right

        );

    }


    // =========================================================
    // DATOS ODC
    // USUARIO / CORREO NO SE IMPRIME
    // =========================================================

    function drawPurchaseOrderInfo(
        doc,
        l,
        order,
        y
    ) {


        const supplier =
            order.supplier_snapshot

            ||

            {};


        const left = [

            [
                "Proveedor",

                supplier.legal_name
                ||
                "—"
            ],

            [
                "RFC",

                supplier.rfc
                ||
                "—"
            ],

            [
                "Dirección",

                supplier.address
                ||
                "—"
            ],

            [
                "Contacto",

                [
                    supplier.contact_name,
                    supplier.contact_phone,
                    supplier.contact_email
                ]
                    .filter(
                        Boolean
                    )
                    .join(
                        " · "
                    )

                ||

                "—"
            ]

        ];


        // IMPORTANTE:
        // NO mostramos correo del usuario creador.

        const right = [

            [
                "Fecha",

                s.date(
                    order.order_date
                )
            ],

            [
                "Agente",

                order.agent_snapshot
                ||
                "—"
            ],

            [
                "Estatus",

                statusLabel(
                    order.status
                )
            ]

        ];


        return drawTwoCards(

            doc,

            l,

            {

                kind:
                    "ORDEN DE COMPRA",

                folio:
                    order.folio,

                company:
                    order.company_snapshot

            },

            y,

            "DATOS DEL PROVEEDOR",

            left,

            "DATOS DE LA ORDEN",

            right

        );

    }


    // =========================================================
    // TARJETAS DE INFORMACIÓN
    // =========================================================

    function drawTwoCards(
        doc,
        l,
        data,
        y,
        leftTitle,
        leftEntries,
        rightTitle,
        rightEntries
    ) {


        const gap =
            4;


        const leftWidth =
            118;


        const rightWidth =

            l.contentWidth
            -
            leftWidth
            -
            gap;


        const height =
            Math.max(

                measureCard(

                    doc,

                    leftEntries,

                    leftWidth

                ),

                measureCard(

                    doc,

                    rightEntries,

                    rightWidth

                )

            );


        if (
            y
            +
            height
            >
            l.contentBottom
        ) {

            doc.addPage();


            y =
                drawContinuationHeader(

                    doc,

                    l,

                    data

                );

        }


        drawInfoCard(

            doc,

            l.margin,

            y,

            leftWidth,

            height,

            leftTitle,

            leftEntries

        );


        drawInfoCard(

            doc,

            l.margin
            +
            leftWidth
            +
            gap,

            y,

            rightWidth,

            height,

            rightTitle,

            rightEntries

        );


        return y
            +
            height
            +
            5;

    }


    // GG_VENTAS_2026_V2: datos compactos, conserva todos los campos.
    function measureCard(doc, entries, width) {
        doc.setFont('helvetica','normal');
        doc.setFontSize(6.1);
        let height = 9;
        for (const [,value] of entries) {
            const lines = doc.splitTextToSize(text(value),Math.max(18,width-31));
            height += Math.max(3.25, lines.length*2.75+0.35);
        }
        return Math.max(15,height+2.4);
    }

    function drawInfoCard(doc,x,y,width,height,title,entries) {
        doc.setFillColor(...C.pale);
        doc.setDrawColor(...C.line);
        doc.roundedRect(x,y,width,height,1.4,1.4,'FD');
        doc.setFillColor(...C.paleBlue);
        doc.rect(x+.15,y+.15,width-.3,5,'F');
        doc.setFont('helvetica','bold');
        doc.setTextColor(...C.navy);
        doc.setFontSize(6);
        doc.text(title,x+2.5,y+3.7);
        let rowY=y+8.1;
        for(const [label,value] of entries){
            doc.setFont('helvetica','normal');
            doc.setFontSize(6.1);
            const lines=doc.splitTextToSize(text(value),Math.max(18,width-31));
            doc.setFont('helvetica','bold');
            doc.setFontSize(5.55);
            doc.setTextColor(...C.muted);
            doc.text(String(label)+':',x+2.5,rowY);
            doc.setFont('helvetica','normal');
            doc.setFontSize(6.1);
            doc.setTextColor(...C.text);
            doc.text(lines,x+28,rowY);
            rowY+=Math.max(3.25,lines.length*2.75+0.35);
        }
    }

    // =========================================================
    // REFERENCIA / REMISIÓN
    // =========================================================

    // GG_VENTAS_2026_V2: una franja breve para las referencias.
    function drawCompactNote(doc,l,data,y,title,value,boldFirst="") {
        doc.setFont('helvetica','normal');
        doc.setFontSize(6.2);
        const lines=wrapPreservingBreaks(doc,value,l.contentWidth-46);
        doc.setFont('helvetica','bold');
        const first=boldFirst?wrapPreservingBreaks(doc,boldFirst,l.contentWidth-46):[];
        const height=Math.max(8.1,4.8+(lines.length+first.length)*2.9);
        if(y+height>l.contentBottom){
            doc.addPage(); y=drawContinuationHeader(doc,l,data);
        }
        doc.setFillColor(...C.pale);
        doc.setDrawColor(...C.line);
        doc.roundedRect(l.margin,y,l.contentWidth,height,1.4,1.4,'FD');
        doc.setFont('helvetica','bold');doc.setFontSize(5.6);
        doc.setTextColor(...C.steel);
        doc.text(title,l.margin+2.5,y+4);
        doc.setFont('helvetica','normal');doc.setFontSize(6.2);
        doc.setTextColor(...C.text);
        if(first.length){doc.setFont('helvetica','bold');doc.text(first,l.margin+43,y+4);doc.setFont('helvetica','normal');}
        doc.text(lines,l.margin+43,y+4+first.length*2.9);
        return y+height+2.2;
    }

    // =========================================================
    // CONDICIONES / INSTRUCCIONES
    // =========================================================

    function drawLongTextSection(
        doc,
        l,
        data,
        y,
        title,
        value
    ) {


        const lines =
            wrapPreservingBreaks(

                doc,

                value,

                l.contentWidth
                -
                8

            );


        let index =
            0;


        while (
            index
            <
            lines.length
        ) {


            y =
                drawSectionTitle(

                    doc,

                    l,

                    data,

                    y,

                    index ===
                    0

                        ?

                        title

                        :

                        `${title} · CONTINUACIÓN`

                );


            const available =

                l.contentBottom
                -
                y
                -
                2;


            const maxLines =
                Math.max(

                    1,

                    Math.floor(

                        (
                            available
                            -
                            7
                        )
                        /
                        3.15

                    )

                );


            const chunk =
                lines.slice(

                    index,

                    index
                    +
                    maxLines

                );


            const boxHeight =

                7
                +
                chunk.length
                *
                3.15;


            doc.setFillColor(
                ...C.pale
            );


            doc.setDrawColor(
                ...C.line
            );


            doc.roundedRect(

                l.margin,

                y,

                l.contentWidth,

                boxHeight,

                2,

                2,

                "FD"

            );


            doc.setTextColor(
                ...C.text
            );


            doc.setFont(
                "helvetica",
                "normal"
            );


            doc.setFontSize(
                6.2
            );


            doc.text(

                chunk,

                l.margin
                +
                4,

                y
                +
                5

            );


            y +=
                boxHeight
                +
                5;


            index +=
                chunk.length;


            if (
                index
                <
                lines.length
            ) {

                doc.addPage();


                y =
                    drawContinuationHeader(

                        doc,

                        l,

                        data

                    );

            }

        }


        return y;

    }


    // =========================================================
    // TÍTULO DE SECCIÓN
    // =========================================================

    function drawSectionTitle(
        doc,
        l,
        data,
        y,
        title
    ) {


        if (
            y
            +
            22
            >
            l.contentBottom
        ) {

            doc.addPage();


            y =
                drawContinuationHeader(

                    doc,

                    l,

                    data

                );

        }


        doc.setFillColor(
            ...C.navy
        );


        doc.roundedRect(

            l.margin,

            y,

            42,

            6.5,

            1.5,

            1.5,

            "F"

        );


        doc.setTextColor(
            ...C.white
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            5.8
        );


        doc.text(

            title,

            l.margin
            +
            3,

            y
            +
            4.4

        );


        doc.setDrawColor(
            ...C.line
        );


        doc.line(

            l.margin
            +
            46,

            y
            +
            3.25,

            l.width
            -
            l.margin,

            y
            +
            3.25

        );


        return y
            +
            9;

    }


    // =========================================================
    // CAMPOS DEFAULT
    // =========================================================

    function defaultFields() {


        return {

            quantity:
                true,

            unit:
                true,

            code:
                true,

            description:
                true,

            unit_price:
                true,

            amount:
                true,

            currency:
                true

        };

    }


    // =========================================================
    // COLUMNAS
    // =========================================================

    function buildColumns(
        fields,
        totalWidth
    ) {


        const definitions = [
            {key:"part_number",label:"PART.",enabled:true,width:10,align:"center"},

            {

                key:
                    "quantity",

                label:
                    "CANT.",

                enabled:
                    fields.quantity !==
                    false,

                width:
                    14,

                align:
                    "right"

            },

            {

                key:
                    "unit_text",

                label:
                    "UNID.",

                enabled:
                    Boolean(
                        fields.unit
                    ),

                width:
                    15,

                align:
                    "left"

            },

            {

                key:
                    "code",

                label:
                    "CLAVE",

                enabled:
                    Boolean(
                        fields.code
                    ),

                width:
                    21,

                align:
                    "left"

            },

            {

                key:
                    "description",

                label:
                    "DESCRIPCIÓN",

                enabled:
                    fields.description !==
                    false,

                width:
                    0,

                flex:
                    true,

                align:
                    "left"

            },

            {

                key:
                    "unit_price",

                label:
                    "P. UNIT.",

                enabled:
                    Boolean(
                        fields.unit_price
                    ),

                width:
                    25,

                align:
                    "right"

            },

            {

                key:
                    "line_total",

                label:
                    "IMPORTE",

                enabled:
                    Boolean(
                        fields.amount
                    ),

                width:
                    27,

                align:
                    "right"

            },

            {

                key:
                    "currency",

                label:
                    "MON.",

                enabled:
                    Boolean(
                        fields.currency
                    ),

                width:
                    14,

                align:
                    "center"

            }

        ];


        const columns =
            definitions.filter(

                column =>
                    column.enabled

            );


        const flex =
            columns.filter(

                column =>
                    column.flex

            );


        const fixed =
            columns
                .filter(

                    column =>
                        !column.flex

                )
                .reduce(

                    (
                        sum,
                        column
                    ) =>
                        sum
                        +
                        column.width,

                    0

                );


        if (
            flex.length
        ) {


            const each =

                Math.max(

                    12,

                    totalWidth
                    -
                    fixed

                )
                /
                flex.length;


            flex.forEach(

                column => {

                    column.width =
                        each;

                }

            );

        }

        else {


            const factor =

                totalWidth
                /
                (
                    fixed
                    ||
                    1
                );


            columns.forEach(

                column => {

                    column.width *=
                        factor;

                }

            );

        }


        return columns;

    }


    // =========================================================
    // TABLA PARTIDAS
    // =========================================================

    function drawItemsTable(
        doc,
        l,
        data,
        items,
        fields,
        y
    ) {


        const columns =
            buildColumns(

                fields,

                l.contentWidth

            );


        y =
            drawTableHeader(

                doc,

                l,

                columns,

                y

            );


        items.forEach(

            (
                item,
                index
            ) => {


                const prepared =
                    prepareRow(

                        doc,

                        columns,

                        {...item,part_number:index+1}

                    );


                // GG_QUOTE_PDF_DELIVERY_V1
                // Solo cotizaciones.

                const deliveryDays=
                    data.kind==="COTIZACIÓN" &&
                    item.delivery_days!=null &&
                    Number.isInteger(
                        Number(item.delivery_days)
                    ) &&
                    Number(item.delivery_days)>=1

                    ?Number(item.delivery_days)
                    :null;

                const rowHeight =
                    Math.max(

                        6.3,

                        prepared.maxLines
                        *
                        3
                        +
                        2

                    )+(deliveryDays!==null?4.5:0);


                if (
                    y
                    +
                    rowHeight
                    >
                    l.contentBottom
                ) {

                    doc.addPage();


                    y =
                        drawContinuationHeader(

                            doc,

                            l,

                            data

                        );


                    y =
                        drawTableHeader(

                            doc,

                            l,

                            columns,

                            y

                        );

                }


                if (
                    index
                    %
                    2 ===
                    0
                ) {

                    doc.setFillColor(

                        247,

                        249,

                        250

                    );


                    doc.rect(

                        l.margin,

                        y,

                        l.contentWidth,

                        rowHeight,

                        "F"

                    );

                }


                doc.setTextColor(
                    ...C.text
                );


                doc.setFont(
                    "helvetica",
                    "normal"
                );


                doc.setFontSize(
                    6.15
                );


                let x =
                    l.margin;


                prepared.cells.forEach(

                    cell => {


                        const column =
                            cell.column;


                        const textX =

                            column.align ===
                            "right"

                                ?

                                x
                                +
                                column.width
                                -
                                2

                                :

                                column.align ===
                                "center"

                                    ?

                                    x
                                    +
                                    column.width
                                    /
                                    2

                                    :

                                    x
                                    +
                                    2;


                        doc.text(

                            cell.lines,

                            textX,

                            y
                            +
                            4.1,

                            {
                                align:
                                    column.align
                            }

                        );


                        x +=
                            column.width;

                    }

                );


                if(deliveryDays!==null){

                    doc.setTextColor(...C.muted);

                    doc.setFont(
                        "helvetica",
                        "normal"
                    );

                    doc.setFontSize(5.4);

                    doc.text(
                        "Tiempo de entrega: " +
                        deliveryDays +
                        (
                            deliveryDays===1
                                ?" día"
                                :" días"
                        ),

                        l.margin+2,

                        y+rowHeight-1.7
                    );
                }

                doc.setDrawColor(
                    ...C.line
                );


                doc.setLineWidth(
                    .18
                );


                doc.line(

                    l.margin,

                    y
                    +
                    rowHeight,

                    l.width
                    -
                    l.margin,

                    y
                    +
                    rowHeight

                );


                y +=
                    rowHeight;

            }

        );


        return y
            +
            4;

    }


    // =========================================================
    // HEADER TABLA
    // =========================================================

    function drawTableHeader(
        doc,
        l,
        columns,
        y
    ) {


        doc.setFillColor(
            ...C.navy
        );


        doc.rect(

            l.margin,

            y,

            l.contentWidth,

            7,

            "F"

        );


        doc.setTextColor(
            ...C.white
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            5.7
        );


        let x =
            l.margin;


        columns.forEach(

            column => {


                const textX =

                    column.align ===
                    "right"

                        ?

                        x
                        +
                        column.width
                        -
                        2

                        :

                        column.align ===
                        "center"

                            ?

                            x
                            +
                            column.width
                            /
                            2

                            :

                            x
                            +
                            2;


                doc.text(

                    column.label,

                    textX,

                    y
                    +
                    4.65,

                    {
                        align:
                            column.align
                    }

                );


                x +=
                    column.width;

            }

        );


        return y
            +
            7;

    }


    // =========================================================
    // RENGLÓN
    // =========================================================

    function prepareRow(
        doc,
        columns,
        item
    ) {


        let maxLines =
            1;


        const cells =
            columns.map(

                column => {


                    const raw =
                        cellValue(

                            item,

                            column.key

                        );


                    const lines =

                        column.key ===
                        "description"

                            ?

                            doc.splitTextToSize(

                                raw,

                                Math.max(

                                    18,

                                    column.width
                                    -
                                    4

                                )

                            )

                            :

                            [
                                raw
                            ];


                    maxLines =
                        Math.max(

                            maxLines,

                            lines.length

                        );


                    return {

                        column,

                        lines

                    };

                }

            );


        return {

            cells,

            maxLines

        };

    }


    function cellValue(
        item,
        key
    ) {


        if (
            key ===
            "quantity"
        ) {

            return formatQuantity(
                item.quantity
            );

        }


        if (
            key ===
            "unit_price"
        ) {

            return "$" + formatNumber(
                item.unit_price
            );

        }


        if (
            key ===
            "line_total"
        ) {


            const total =

                item.line_total

                ??

                (
                    Number(
                        item.quantity
                        ||
                        0
                    )
                    *
                    Number(
                        item.unit_price
                        ||
                        0
                    )
                );


            return "$" + formatNumber(
                total
            );

        }


        return text(

            item[
                key
            ]

            ||

            ""

        );

    }


    // =========================================================
    // TOTALES
    // =========================================================

    // GG_VENTAS_2026_V2: importe en letras, MXN y USD.
    function wordsAmount(value,currency){
        const units=['CERO','UNO','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE'];
        const teens=['DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE'];
        const tens=['','','VEINTE','TREINTA','CUARENTA','CINCUENTA','SESENTA','SETENTA','OCHENTA','NOVENTA'];
        const hundreds=['','CIENTO','DOSCIENTOS','TRESCIENTOS','CUATROCIENTOS','QUINIENTOS','SEISCIENTOS','SETECIENTOS','OCHOCIENTOS','NOVECIENTOS'];
        function integer(n){
            n=Math.floor(n);
            if(n<10)return units[n];
            if(n<20)return teens[n-10];
            if(n<30)return n===20?'VEINTE':['VEINTE','VEINTIUNO','VEINTIDÓS','VEINTITRÉS','VEINTICUATRO','VEINTICINCO','VEINTISÉIS','VEINTISIETE','VEINTIOCHO','VEINTINUEVE'][n-20];
            if(n<100)return tens[Math.floor(n/10)]+(n%10?' Y '+integer(n%10):'');
            if(n===100)return 'CIEN';
            if(n<1000)return hundreds[Math.floor(n/100)]+(n%100?' '+integer(n%100):'');
            if(n<1000000){const k=Math.floor(n/1000);return (k===1?'MIL':integer(k)+' MIL')+(n%1000?' '+integer(n%1000):'');}
            if(n<1000000000){const k=Math.floor(n/1000000);return (k===1?'UN MILLÓN':integer(k)+' MILLONES')+(n%1000000?' '+integer(n%1000000):'');}
            return String(n);
        }
        function apocope(t){return t.replace(/VEINTIUNO$/,'VEINTIÚN').replace(/ Y UNO$/,' Y UN').replace(/ UNO$/,' UN').replace(/^UNO$/,'UN');}
        const cents=Math.round((Math.abs(Number(value)||0)+1e-8)*100);
        const whole=Math.floor(cents/100), fraction=cents%100;
        const isUSD=currency==='USD';
        const unit=whole===1?(isUSD?'DÓLAR':'PESO'):(isUSD?'DÓLARES':'PESOS');
        const centsUnit=fraction===1?'CENTAVO':'CENTAVOS';
        return apocope(integer(whole))+' '+unit+' CON '+apocope(integer(fraction))+' '+centsUnit;
    }

    function drawTotals(
        doc,
        l,
        data,
        items,
        ivaEnabled,
        ivaRate,
        y
    ) {


        const currencies = [

            ...new Set(

                items.map(

                    item =>
                        item.currency
                        ||
                        "M.N."

                )

            )

        ];


        for (
            const currency
            of currencies
        ) {


            const subtotal =
                items
                    .filter(

                        item =>

                            (
                                item.currency
                                ||
                                "M.N."
                            )
                            ===
                            currency

                    )
                    .reduce(

                        (
                            sum,
                            item
                        ) => {


                            return sum
                                +
                                Number(

                                    item.line_total

                                    ??

                                    (
                                        Number(
                                            item.quantity
                                            ||
                                            0
                                        )
                                        *
                                        Number(
                                            item.unit_price
                                            ||
                                            0
                                        )
                                    )

                                );

                        },

                        0

                    );


            const iva =

                ivaEnabled

                    ?

                    subtotal
                    *
                    Number(
                        ivaRate
                        ||
                        0
                    )

                    :

                    0;


            const total =
                subtotal
                +
                iva;


            const words=wordsAmount(total,currency);
            const boxWidth=118;
            doc.setFont('helvetica','normal');
            doc.setFontSize(6.1);
            const wordLines=doc.splitTextToSize(words,boxWidth-9);
            const baseHeight=ivaEnabled?26:20;
            const boxHeight=baseHeight+7+wordLines.length*3.1;


            if (
                y
                +
                boxHeight
                >
                l.contentBottom
            ) {

                doc.addPage();


                y =
                    drawContinuationHeader(

                        doc,

                        l,

                        data

                    );

            }


            const x =

                l.width
                -
                l.margin
                -
                boxWidth;


            doc.setFillColor(
                ...C.pale
            );


            doc.setDrawColor(
                ...C.line
            );


            doc.roundedRect(

                x,

                y,

                boxWidth,

                boxHeight,

                2,

                2,

                "FD"

            );


            doc.setFillColor(
                ...C.paleBlue
            );


            doc.roundedRect(

                x,

                y,

                boxWidth,

                6,

                2,

                2,

                "F"

            );


            doc.rect(

                x,

                y
                +
                3,

                boxWidth,

                3,

                "F"

            );


            doc.setTextColor(
                ...C.navy
            );


            doc.setFont(
                "helvetica",
                "bold"
            );


            doc.setFontSize(
                5.8
            );


            doc.text(

                `RESUMEN ${currency}`,

                x
                +
                3,

                y
                +
                4.2

            );


            let rowY =
                y
                +
                11;


            drawMoneyRow(

                doc,

                x,

                rowY,

                boxWidth,

                "Subtotal",

                subtotal,

                currency,

                false

            );


            rowY +=
                5;


            if (
                ivaEnabled
            ) {

                drawMoneyRow(

                    doc,

                    x,

                    rowY,

                    boxWidth,

                    `IVA ${
                        (
                            Number(
                                ivaRate
                                ||
                                0
                            )
                            *
                            100
                        )
                        .toFixed(
                            0
                        )
                    }%`,

                    iva,

                    currency,

                    false

                );


                rowY +=
                    5;

            }


            drawMoneyRow(

                doc,

                x,

                rowY,

                boxWidth,

                "TOTAL",

                total,

                currency,

                true

            );


            doc.setTextColor(...C.steel);
            doc.setFont('helvetica','normal');
            doc.setFontSize(6.1);
            doc.text(wordLines,x+4,y+baseHeight+3.2);
            y += boxHeight+3;

        }


        return y;

    }


    function drawMoneyRow(
        doc,
        x,
        y,
        width,
        label,
        value,
        currency,
        bold
    ) {


        doc.setFont(

            "helvetica",

            bold

                ?

                "bold"

                :

                "normal"

        );


        doc.setFontSize(

            bold

                ?

                7

                :

                6.2

        );


        doc.setTextColor(

            ...(

                bold

                    ?

                    C.navy

                    :

                    C.muted

            )

        );


        doc.text(

            label,

            x
            +
            4,

            y

        );


        doc.setTextColor(
            ...C.text
        );


        doc.text(

            `$${formatNumber(value)} ${currency}`,

            x
            +
            width
            -
            4,

            y,

            {
                align:
                    "right"
            }

        );

    }


    // =========================================================
    // FIRMA CENTRADA HASTA ABAJO
    // =========================================================

    function drawSignatureAtBottom(
        doc,
        l,
        data,
        signature,
        currentY
    ) {


        if(data.kind==='REMISIÓN'){
            // GG V5.2: encabezado arriba y una sola línea por persona.
            const top=l.height-58;
            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}
            const w=(l.contentWidth-12)/2;
            for(const [idx,label] of ['ENTREGÓ (nombre y firma)','RECIBIÓ (nombre y firma)'].entries()){
                const x=l.margin+idx*(w+12), center=x+w/2;
                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);
                doc.text(label,center,top,{align:'center'});
                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);
                doc.line(x+4,top+20,x+w-4,top+20);
            }
            return;
        }
        const name =
            data.format
                ?.signer_name

            ||

            "";


        const title =
            data.format
                ?.signer_title

            ||

            "";


        if (
            !signature

            &&

            !name

            &&

            !title
        ) {

            return;

        }


        const top =

            l.height
            -
            60;


        // Si ya hay contenido ocupando el lugar
        // de la firma, creamos una hoja limpia.

        if (
            currentY
            >
            top
            -
            5
        ) {

            doc.addPage();


            drawContinuationHeader(

                doc,

                l,

                data

            );

        }


        const center =

            l.width
            /
            2;


        doc.setTextColor(
            ...C.muted
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            5.7
        );


        doc.text(

            "FIRMA",

            center,

            top,

            {
                align:
                    "center"
            }

        );


        if (
            signature
        ) {

            drawImageContain(

                doc,

                signature,

                center
                -
                32,

                top
                +
                3,

                64,

                21

            );

        }


        const lineY =

            top
            +
            27;


        doc.setDrawColor(
            ...C.steel
        );


        doc.setLineWidth(
            .35
        );


        doc.line(

            center
            -
            31,

            lineY,

            center
            +
            31,

            lineY

        );


        doc.setTextColor(
            ...C.text
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            7
        );


        doc.text(

            name,

            center,

            lineY
            +
            4.8,

            {
                align:
                    "center"
            }

        );


        doc.setTextColor(
            ...C.muted
        );


        doc.setFont(
            "helvetica",
            "normal"
        );


        doc.setFontSize(
            6
        );


        doc.text(

            title,

            center,

            lineY
            +
            8.6,

            {
                align:
                    "center"
            }

        );

    }


    // =========================================================
    // FOOTER
    // =========================================================

    function addFooters(
        doc,
        l,
        kind,
        folio
    ) {


        const total =
            doc.getNumberOfPages();


        for (
            let page =
                1;

            page <=
            total;

            page++
        ) {


            doc.setPage(
                page
            );


            const y =

                l.height
                -
                8;


            doc.setDrawColor(
                ...C.line
            );


            doc.setLineWidth(
                .25
            );


            doc.line(

                l.margin,

                y
                -
                3,

                l.width
                -
                l.margin,

                y
                -
                3

            );


            doc.setTextColor(
                ...C.muted
            );


            doc.setFont(
                "helvetica",
                "normal"
            );


            doc.setFontSize(
                5.4
            );


            doc.text(

                `${kind} · ${folio}`,

                l.margin,

                y

            );


            doc.text(

                "GRUPO GUTIERREZ · DOCUMENTO COMERCIAL",

                l.width
                /
                2,

                y,

                {
                    align:
                        "center"
                }

            );


            doc.text(

                `Página ${page} de ${total}`,

                l.width
                -
                l.margin,

                y,

                {
                    align:
                        "right"
                }

            );

        }

    }


    // =========================================================
    // IMÁGENES
    // =========================================================

    async function asset(
        path
    ) {


        if (
            !path
        ) {

            return null;

        }


        try {


            const data =
                await s.assetDataUrl(
                    path
                );


            return await normalizeImage(
                data
            );

        }

        catch (
            error
        ) {


            console.warn(

                "No se pudo cargar imagen PDF:",

                error

            );


            return null;

        }

    }


    // =========================================================
    // NORMALIZAR IMAGEN
    // JPG / PNG / WEBP → PNG
    // =========================================================

    function normalizeImage(
        dataUrl
    ) {


        return new Promise(

            resolve => {


                if (
                    !dataUrl
                ) {

                    resolve(
                        null
                    );

                    return;

                }


                const image =
                    new Image();


                image.onload =
                    () => {


                        const maxSize =
                            1800;


                        const scale =
                            Math.min(

                                1,

                                maxSize
                                /
                                Math.max(

                                    image.naturalWidth,

                                    image.naturalHeight

                                )

                            );


                        const canvas =
                            document.createElement(
                                "canvas"
                            );


                        canvas.width =
                            Math.max(

                                1,

                                Math.round(

                                    image.naturalWidth
                                    *
                                    scale

                                )

                            );


                        canvas.height =
                            Math.max(

                                1,

                                Math.round(

                                    image.naturalHeight
                                    *
                                    scale

                                )

                            );


                        const context =
                            canvas.getContext(
                                "2d"
                            );


                        context.drawImage(

                            image,

                            0,

                            0,

                            canvas.width,

                            canvas.height

                        );


                        resolve(

                            canvas.toDataURL(
                                "image/png"
                            )

                        );

                    };


                image.onerror =
                    () => {

                        resolve(
                            dataUrl
                        );

                    };


                image.src =
                    dataUrl;

            }

        );

    }


    // =========================================================
    // IMAGEN PROPORCIONAL
    // =========================================================

    function drawImageContain(
        doc,
        dataUrl,
        x,
        y,
        maxWidth,
        maxHeight
    ) {


        try {


            const properties =
                doc.getImageProperties(
                    dataUrl
                );


            const ratio =
                Math.min(

                    maxWidth
                    /
                    properties.width,

                    maxHeight
                    /
                    properties.height

                );


            const width =
                properties.width
                *
                ratio;


            const height =
                properties.height
                *
                ratio;


            doc.addImage(

                dataUrl,

                "PNG",


                x
                +
                (
                    maxWidth
                    -
                    width
                )
                /
                2,


                y
                +
                (
                    maxHeight
                    -
                    height
                )
                /
                2,


                width,

                height,


                undefined,

                "FAST"

            );

        }

        catch (
            error
        ) {


            console.warn(

                "No se pudo colocar imagen en PDF:",

                error

            );

        }

    }


    // =========================================================
    // RESPETAR SALTOS DE LÍNEA
    // =========================================================

    function wrapPreservingBreaks(
        doc,
        value,
        maxWidth
    ) {


        const source =
            text(
                value
            )
                .replace(
                    /\r\n/g,
                    "\n"
                )
                .replace(
                    /\r/g,
                    "\n"
                );


        const output =
            [];


        source
            .split(
                "\n"
            )
            .forEach(

                line => {


                    if (
                        line ===
                        ""
                    ) {

                        output.push(
                            ""
                        );

                        return;

                    }


                    output.push(

                        ...doc.splitTextToSize(

                            line,

                            maxWidth

                        )

                    );

                }

            );


        return output.length

            ?

            output

            :

            [
                ""
            ];

    }


    // =========================================================
    // HELPERS
    // =========================================================

    function text(
        value
    ) {


        return String(

            value
            ??
            ""

        );

    }


    function formatNumber(
        value
    ) {


        return Number(

            value
            ||
            0

        )
            .toLocaleString(

                "es-MX",

                {

                    minimumFractionDigits:
                        2,

                    maximumFractionDigits:
                        2

                }

            );

    }


    function formatQuantity(
        value
    ) {


        return Number(

            value
            ||
            0

        )
            .toLocaleString(

                "es-MX",

                {

                    minimumFractionDigits:
                        0,

                    maximumFractionDigits:
                        3

                }

            );

    }


    function statusLabel(
        status
    ) {


        return ({

            pending:
                "Pendiente",

            approved:
                "Aprobada",

            rejected:
                "Rechazada",

            cancelled:
                "Cancelada",

            active:
                "Activa",

            supplied:
                "Surtida",
            partial_warehouse: "Parcial / En Almacén",
            in_warehouse: "En Almacén",
            completed: "Completada",
            unknown: "Sin verificar",

            separated:
                "Separado"

        })[
            status
        ]

        ||

        status

        ||

        "—";

    }


    // =========================================================
    // SOLICITUD DE MATERIAL
    // ESTA SE CONSERVA COMO ESTABA
    // =========================================================

    async function materialRequest(
        id
    ) {


        await ensureLib();


        const {
            data: request,
            error
        } =
            await s.db
                .from(
                    "sales_material_requests"
                )
                .select(
                    "*"
                )
                .eq(
                    "id",
                    id
                )
                .single();


        if (
            error
        ) {

            throw error;

        }


        const {
            data: items,
            error: itemError
        } =
            await s.db
                .from(
                    "sales_material_request_items"
                )
                .select(
                    "*"
                )
                .eq(
                    "request_id",
                    id
                )
                .order(
                    "position"
                );


        if (
            itemError
        ) {

            throw itemError;

        }


        const {
            jsPDF
        } =
            window.jspdf;


        const doc =
            new jsPDF({

                unit:
                    "mm",

                format:
                    "letter"

            });


        const width =
            doc.internal
                .pageSize
                .getWidth();


        const height =
            doc.internal
                .pageSize
                .getHeight();


        const margin =
            12;


        let y =
            12;


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.setFontSize(
            17
        );


        doc.text(

            "GRUPO GUTIERREZ",

            margin,

            y

        );


        doc.setFontSize(
            13
        );


        doc.text(

            "SOLICITUD DE MATERIAL",

            width
            -
            margin,

            y,

            {
                align:
                    "right"
            }

        );


        doc.setFontSize(
            9
        );


        doc.text(

            request.folio,

            width
            -
            margin,

            y
            +
            6,

            {
                align:
                    "right"
            }

        );


        y +=
            18;


        doc.setDrawColor(
            210
        );


        doc.roundedRect(

            margin,

            y,

            width
            -
            margin
            *
            2,

            24,

            1.5,

            1.5

        );


        legacyPair(

            doc,

            "Solicitado por",

            request.created_by_email,

            margin
            +
            3,

            y
            +
            5

        );


        legacyPair(

            doc,

            "Fecha",

            s.date(
                request.request_date
            ),

            margin
            +
            3,

            y
            +
            11

        );


        legacyPair(

            doc,

            "Estatus",

            String(
                request.status
            )
                .toUpperCase(),

            margin
            +
            100,

            y
            +
            5

        );


        if (
            request.resolved_by_email
        ) {

            legacyPair(

                doc,

                "Almacén",

                request.resolved_by_email,

                margin
                +
                100,

                y
                +
                11

            );

        }


        y +=
            30;


        y =
            drawMaterialTable(

                doc,

                items
                ||
                [],

                y,

                margin,

                width,

                height

            );


        doc.setFontSize(
            7
        );


        doc.text(

            `Documento generado: ${
                s.dateTime(
                    new Date()
                        .toISOString()
                )
            }`,

            margin,

            height
            -
            8

        );


        doc.save(
            `${request.folio}.pdf`
        );

    }


    // =========================================================
    // TABLA SOLICITUD MATERIAL
    // =========================================================

    function drawMaterialTable(
        doc,
        items,
        y,
        margin,
        width,
        height
    ) {


        const drawHeader =
            () => {


                doc.setFillColor(

                    31,

                    42,

                    53

                );


                doc.rect(

                    margin,

                    y,

                    width
                    -
                    margin
                    *
                    2,

                    7,

                    "F"

                );


                doc.setTextColor(
                    255
                );


                doc.setFont(
                    "helvetica",
                    "bold"
                );


                doc.setFontSize(
                    6.7
                );


                doc.text(

                    "CANT.",

                    margin
                    +
                    2,

                    y
                    +
                    4.6

                );


                doc.text(

                    "UNID.",

                    margin
                    +
                    24,

                    y
                    +
                    4.6

                );


                doc.text(

                    "CLAVE",

                    margin
                    +
                    48,

                    y
                    +
                    4.6

                );


                doc.text(

                    "DESCRIPCIÓN",

                    margin
                    +
                    78,

                    y
                    +
                    4.6

                );


                doc.setTextColor(
                    25
                );


                y +=
                    7;

            };


        drawHeader();


        for (
            const item
            of items
        ) {


            const lines =
                doc.splitTextToSize(

                    text(
                        item.description_snapshot
                    ),

                    width
                    -
                    margin
                    *
                    2
                    -
                    82

                );


            const rowHeight =
                Math.max(

                    7,

                    lines.length
                    *
                    3.1
                    +
                    2

                );


            if (
                y
                +
                rowHeight
                >
                height
                -
                14
            ) {

                doc.addPage();


                y =
                    12;


                drawHeader();

            }


            doc.setFont(
                "helvetica",
                "normal"
            );


            doc.setFontSize(
                6.6
            );


            doc.text(

                formatQuantity(
                    item.requested_quantity
                ),

                margin
                +
                2,

                y
                +
                4

            );


            doc.text(

                text(
                    item.unit_snapshot
                ),

                margin
                +
                24,

                y
                +
                4

            );


            doc.text(

                text(
                    item.code_snapshot
                ),

                margin
                +
                48,

                y
                +
                4

            );


            doc.text(

                lines,

                margin
                +
                78,

                y
                +
                4

            );


            doc.setDrawColor(
                225
            );


            doc.line(

                margin,

                y
                +
                rowHeight,

                width
                -
                margin,

                y
                +
                rowHeight

            );


            y +=
                rowHeight;

        }


        return y;

    }


    function legacyPair(
        doc,
        label,
        value,
        x,
        y
    ) {


        doc.setFontSize(
            6.8
        );


        doc.setFont(
            "helvetica",
            "bold"
        );


        doc.text(

            `${label}:`,

            x,

            y

        );


        doc.setFont(
            "helvetica",
            "normal"
        );


        doc.text(

            doc.splitTextToSize(

                text(
                    value
                ),

                72

            )[
                0
            ]

            ||

            "",

            x
            +
            18,

            y

        );

    }

})();