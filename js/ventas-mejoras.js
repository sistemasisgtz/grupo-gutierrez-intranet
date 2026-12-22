
/*
  VENTAS - MEJORAS
  Productos, cotizaciones, remisiones y material.
  Este archivo reemplaza ventas-mejoras.js.
*/

(() => {
  "use strict";

  document.addEventListener("ggsales:ready", () => {
    const s = window.GGSales;
    if (!s) return;

    const money = n => new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN"
    }).format(Number(n));

    // ==========================================
    // ESTILOS
    // ==========================================

    if (!document.getElementById("gg-ventas-fixes-css")) {
      const style = document.createElement("style");
      style.id = "gg-ventas-fixes-css";

      style.textContent = `
        .gg-price-profit {
          display:flex;
          flex-direction:column;
          gap:5px;
          min-width:0;
        }

        .gg-price-profit [data-q-price] {
          width:100%;
          box-sizing:border-box;
        }

        .gg-profit-field {
          display:flex;
          align-items:center;
          gap:4px;
          padding:4px 5px;
          border:1px solid #a5b4fc;
          border-radius:7px;
          background:rgba(99,102,241,.10);
        }

        .gg-profit-field span {
          font-size:11px;
          font-weight:800;
          color:#9c91fa;
        }

        .gg-profit-field input {
          width:100%;
          min-width:0;
          border:0;
          outline:0;
          color:inherit;
          background:transparent;
          font-size:12px;
          padding:3px;
        }

        .gg-material-cost {
          white-space:nowrap;
          font-weight:700;
        }

        .sales-status.remissioned {
          background:rgba(59,130,246,.15);
          border:1px solid rgba(59,130,246,.35);
          color:#60a5fa;
        }
      `;

      document.head.appendChild(style);
    }

    // ==========================================
    // ELIMINAR PESTAÑA PRECIOS
    // ==========================================

    document.querySelector(
      '[data-sales-tab="prices"]'
    )?.remove();

    document.querySelector(
      '[data-sales-panel="prices"]'
    )?.remove();

    // Mantener el grupo de precios internamente.
    // Las RPC antiguas todavía lo necesitan.

    function hideInternalPriceGroup(selectId, groupId) {
      const select = document.getElementById(selectId);
      const group = document.getElementById(groupId)?.value;

      if (!select) return;

      const field = select.closest(".sales-field");

      if (field && field.style.display !== "none") {
        field.style.display = "none";
      }

      if (!select.value && group) {
        const first = s.state.priceGroups.find(
          p => p.product_group_id === group
        );

        if (
          first &&
          select.querySelector(
            `option[value="${first.id}"]`
          )
        ) {
          select.value = first.id;
        }
      }
    }

    // ==========================================
    // PORCENTAJE DE GANANCIA EN COTIZACIONES
    // ==========================================

    function prepareQuoteRows() {
      document.querySelectorAll(
        "#salesQItems .sales-line"
      ).forEach(row => {
        if (row.querySelector("[data-q-profit]")) return;

        const price = row.querySelector("[data-q-price]");
        if (!price) return;

        row.dataset.ggBasePrice = row.dataset.gg4SavedBase ?? (Number(row.dataset.ggv31CatalogPrice)>0 ? row.dataset.ggv31CatalogPrice : price.value);

        const wrap = document.createElement("div");
        wrap.className = "gg-price-profit";

        price.parentNode.insertBefore(wrap, price);
        wrap.appendChild(price);
        const label = document.createElement("label");
        label.className = "gg-profit-field";
        label.title =
          "Aumento sobre precio unitario. Ejemplo: 20 = 20%.";

        const text = document.createElement("span");
        text.textContent = "%";

        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.max = "10000";
        input.step = "0.01";
        input.placeholder = "Ganancia";
        input.dataset.qProfit = "";
        // Al reabrir una cotización, reconstruir el porcentaje desde el
        // precio original guardado, sin modificar el precio final histórico.
        const catalogBase = Number(row.dataset.ggv31CatalogPrice);
        const finalPrice = Number(price.value);
        if (row.dataset.productId && Number.isFinite(catalogBase) && catalogBase>0 &&
            Number.isFinite(finalPrice) && finalPrice>=catalogBase) {
          const pct = (finalPrice/catalogBase - 1)*100;
          if(pct>0)input.value=pct.toFixed(2);
        }

        if(row.dataset.gg4SavedProfit!=null) input.value=row.dataset.gg4SavedProfit;
        delete row.dataset.gg4SavedProfit; delete row.dataset.gg4SavedBase;
        label.append(text, input);
        wrap.appendChild(label);
        window.GGSalesQuoteV3?.lockCatalogRow?.(row);

        input.addEventListener("input", () => {
          if (input.disabled || row.classList.contains('ggv3-catalog-locked')) return;
          const percentage = input.value === ""
            ? 0
            : Number(input.value);

          if (
            !Number.isFinite(percentage) ||
            percentage < 0 ||
            percentage > 10000
          ) {
            input.setCustomValidity(
              "Porcentaje inválido (0 a 10000)."
            );
            input.reportValidity();
            return;
          }

          input.setCustomValidity("");

          const baseText = row.dataset.ggBasePrice;

          if (baseText === "" || baseText == null) {
            return;
          }

          const base = Number(baseText);

          if (!Number.isFinite(base)) return;

          price.value = (
            Math.round(
              (base * (1 + percentage / 100)
                + Number.EPSILON) * 100
            ) / 100
          ).toFixed(2);

          row.dataset.ggSettingPrice = "yes";

          price.dispatchEvent(
            new Event("input", { bubbles: true })
          );

          delete row.dataset.ggSettingPrice;
        });

        price.addEventListener("input", () => {
          if (row.dataset.ggSettingPrice || price.readOnly) return;

          row.dataset.ggBasePrice = price.value;
          input.value = "";
        });
      });
    }

    function prepareUI() {
      hideInternalPriceGroup(
        "salesQPriceGroup",
        "salesQProductGroup"
      );

      hideInternalPriceGroup(
        "salesRPriceGroup",
        "salesRGroup"
      );

      prepareQuoteRows();
    }

    let pending = false;

    const observer = new MutationObserver(() => {
      if (pending) return;

      pending = true;

      queueMicrotask(() => {
        pending = false;
        prepareUI();
      });
    });

    observer.observe(
      document.getElementById("salesModalRoot") ||
        document.body,
      {
        subtree: true,
        childList: true
      }
    );

    prepareUI();

    document.addEventListener("change", e => {
      if (
        e.target?.id === "salesQProductGroup" ||
        e.target?.id === "salesRGroup"
      ) {
        queueMicrotask(prepareUI);
      }
    });

    // ==========================================
    // LUPA PRODUCTOS - COTIZACIONES Y REMISIONES
    // ==========================================

    document.addEventListener("click", event => {
      const button = event.target.closest(
        "#salesQItems [data-find-product], " +
        "#salesQItems [data-find-price], " +
        "#salesRItems [data-r-find]"
      );

      if (!button) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      const quote = !!button.closest("#salesQItems");
      const row = button.closest(".sales-line");

      const group = document.getElementById(
        quote ? "salesQProductGroup" : "salesRGroup"
      )?.value;

      if (!group) {
        s.toast(
          "Selecciona primero el grupo de productos.",
          true
        );
        return;
      }

      const products = () => s.state.products.filter(
        p => p.active !== false && p.group_id === group
      );

      s.openNestedModal({
        kicker: "CATÁLOGO DE PRODUCTOS",
        title: "Buscar producto",
        wide: true,

        body: `
          <button type="button" class="sales-btn primary" data-gg-create-product>+ Nuevo producto</button>
          <input
            class="sales-modal-search"
            type="search"
            data-gg-search
            placeholder="Buscar clave o descripción..."
          >
          <div
            class="sales-list"
            data-gg-results
          ></div>
        `,

        onOpen(layer) {
          const search = layer.querySelector(
            "[data-gg-search]"
          );

          const list = layer.querySelector(
            "[data-gg-results]"
          );

          function render() {
            const filter = s.normalize(search.value);

            const matches = products().filter(p =>
              !filter ||
              s.normalize(
                `${p.code || ""} ${p.description || ""}`
              ).includes(filter)
            );

            list.innerHTML = matches.map(p => {
              const priceGroup = document.getElementById('salesQPriceGroup')?.value;
              const selectedGroupPrice = quote ? s.state.prices.find(x =>
                x.price_group_id === priceGroup && x.product_id === p.id
              ) : null;
              const displayPrice = selectedGroupPrice || p;
              return `
              <div class="ggv31-picker-item">
              <button
                type="button"
                class="sales-pick-row"
                data-gg-pick="${p.id}"
              >
                <strong>
                  ${s.escapeHtml(p.code || "—")}
                </strong>

                <span>
                  ${s.escapeHtml(p.description || "")}
                </span>

                <em>
                  ${
                    displayPrice.unit_price == null
                      ? "Sin precio asignado"
                      : `${s.escapeHtml(
                          s.money(
                            Number(displayPrice.unit_price),
                            displayPrice.currency || "M.N."
                          )
                        )} ${s.escapeHtml(
                          displayPrice.currency || "M.N."
                        )}`
                  }
                </em>
              </button>
              <button type="button" class="ggv31-edit-product" data-gg-edit="${p.id}" title="Editar este producto sin salir del documento">Editar</button>
              </div>
            `;
            }).join("") ||
              '<div class="sales-empty">Sin coincidencias.</div>';
          }

          layer.querySelector("[data-gg-create-product]")?.addEventListener("click",()=>{
            GGSalesPlus.quickProduct(
              document.getElementById(quote?"salesQuoteForm":"salesRForm"),
              ()=>{
                if(!layer.isConnected)return;
                if(!quote)search.value="";
                render();
              },
              quote?"salesQProductGroup":"salesRGroup"
            );
          });
          search.addEventListener("input", render);

          list.addEventListener("click", e => {
            const edit = e.target.closest('[data-gg-edit]');
            if(edit){
              e.preventDefault();
              window.GGSalesQuoteV31?.editProduct?.(edit.dataset.ggEdit,render);
              return;
            }
            const pick = e.target.closest(
              "[data-gg-pick]"
            );

            if (!pick || !row.isConnected) return;

            const p = products().find(
              x => x.id === pick.dataset.ggPick
            );

            if (!p) return;
            if (quote) {
              window.GGSalesQuoteV31.applyProduct(row,p);
              s.closeNestedModal(layer);
              return;
            }

            const unit = s.state.units.find(
              x => x.id === p.unit_id
            );

            const prefix = quote ? "q" : "r";

            const set = (field, value) => {
              const input = row.querySelector(
                `[data-${prefix}-${field}]`
              );

              if (input) input.value = value;

              return input;
            };

            row.dataset.productId = p.id;

            set(
              "unit",
              unit?.abbreviation || ""
            );

            set("code", p.code || "");
            set("desc", p.description || "");

            const priceGroup = document.getElementById('salesQPriceGroup')?.value;
            const groupPrice = quote ? s.state.prices.find(x =>
              x.price_group_id === priceGroup && x.product_id === p.id
            ) : null;
            const selectedPrice = groupPrice || p;
            const priceText = selectedPrice.unit_price == null
              ? ""
              : Number(selectedPrice.unit_price).toFixed(2);

            const inputPrice = set(
              "price",
              priceText
            );

            set(
              "currency",
              selectedPrice.currency === "USD" ? "USD" : "M.N."
            );

            if (quote) {
              row.dataset.ggBasePrice = priceText;

              const percent = row.querySelector(
                "[data-q-profit]"
              );

              if (percent) {
                percent.value = "";
                percent.setCustomValidity("");
              }
            }

            inputPrice?.dispatchEvent(
              new Event("input", { bubbles: true })
            );

            if (quote) {
              row.dataset.ggBasePrice = priceText;
              GGSalesQuoteV3.lockCatalogRow(row);
              setTimeout(() => GGSalesQuoteV3.lockCatalogRow(row), 0);
            }

            s.closeNestedModal(layer);
          });

          render();
          search.focus();
        }
      });
    }, true);

    // ==========================================
    // COSTO EN SOLICITUD DE MATERIAL
    // ==========================================

    const originalModal = s.openModal;

    s.openModal = function(config) {
      if (
        !config?.body?.includes(
          'id="salesMatForm"'
        )
      ) {
        return originalModal(config);
      }

      const originalOnOpen = config.onOpen;

      return originalModal({
        ...config,

        onOpen(root) {
          originalOnOpen?.(root);

          const table = root.querySelector(
            "#salesMatProducts"
          )?.closest("table");

          const tbody = root.querySelector(
            "#salesMatProducts"
          );

          if (!table || !tbody) return;

          const headings = table.querySelectorAll(
            "thead th"
          );

          const column = document.createElement("th");
          column.textContent = "Costo unitario";

          headings[headings.length - 1]?.before(column);

          const costMap = new Map();

          const applyCosts = () => {
            tbody.querySelectorAll(
              "tr[data-mat-product]"
            ).forEach(tr => {
              if (tr.querySelector(".gg-material-cost")) {
                return;
              }

              const td = document.createElement("td");
              td.className = "gg-material-cost";

              const cost = costMap.get(
                tr.dataset.matProduct
              );

              td.textContent = cost == null
                ? "—"
                : money(cost);

              tr.lastElementChild?.before(td);
            });
          };

          let queued = false;

          const costObserver = new MutationObserver(() => {
            if (queued) return;

            queued = true;

            queueMicrotask(() => {
              queued = false;
              applyCosts();
            });
          });

          costObserver.observe(tbody, {
            childList: true
          });

          applyCosts();

          (async () => {
            for (let page = 0; page < 50; page++) {
              const { data, error } = await s.db
                .from("warehouse_products")
                .select("id,unit_cost")
                .eq("active", true)
                .range(
                  page * 1000,
                  (page + 1) * 1000 - 1
                );

              if (error) throw error;

              (data || []).forEach(p => {
                costMap.set(p.id, p.unit_cost);
              });

              if (!data || data.length < 1000) {
                break;
              }
            }

            tbody.querySelectorAll(
              ".gg-material-cost"
            ).forEach(cell => cell.remove());

            applyCosts();
          })().catch(err => {
            console.error(
              "No se pudieron cargar los costos:",
              err
            );

            s.toast(
              "No se pudieron consultar los costos de Almacén.",
              true
            );
          });
        }
      });
    };

    // ==========================================
    // PDF DE SOLICITUD DE MATERIAL CON COSTOS
    // ==========================================

    if (window.GGSalesPDF) {
      window.GGSalesPDF.materialRequest = async function(id) {
        const [{data:req,error:err1},{data:items,error:err2}]=await Promise.all([
          s.db.from("sales_material_requests").select("*").eq("id",id).single(),
          s.db.from("sales_material_request_items").select("*").eq("request_id",id).order("position")
        ]);
        if(err1||err2)throw err1||err2;
        const doc=await window.GGMaterialPDF.make(req,items||[],s.db);
        doc.save(`${String(req.folio??'solicitud').replace(/[^\w-]/g,'_')}.pdf`);
      };
    }
  });
})();
