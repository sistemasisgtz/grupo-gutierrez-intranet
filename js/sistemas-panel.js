
(() => {
  "use strict";

  const db = window.ggSupabase;
  const $ = id => document.getElementById(id);

  const levels = [
    ["acceso","Acceso"],
    ["padre","Padres"],
    ["subpadre","Sub-Padres"],
    ["hijo","Hijos"]
  ];

  let snapshot = {users:[],roles:[],requests:[]};
  let edited = false;
  let loaded = false;
  let active = $("sysModule").value;

  function note(message) {
    $("sysMessage").textContent = message;
  }

  function selections(module,role) {
    return new Set(
      snapshot.roles
        .filter(r =>
          r.module === module && r.role === role
        )
        .map(r => r.user_id)
    );
  }

  /* GG_TEC_SISTEMAS_V1 */
  async function loadTechRoles() {
    const {data,error}=await db.rpc("gg_tec_roles_snapshot");
    if(error){note("Tecnologías: "+error.message);return;}
    snapshot.roles=snapshot.roles.filter(r=>r.module!=="tecnologias")
      .concat(Array.isArray(data)?data:[]);
    render();
  }


  /* GG_PAYROLL_SYSTEMS_V1 */
  async function loadPayrollRoles() {
    const {data,error} = await db.rpc(
      "gg_payroll_roles_snapshot"
    );

    if (error) {
      note("Nómina: " + error.message);
      return;
    }

    snapshot.roles = snapshot.roles.filter(
      role => role.module !== "nomina"
    ).concat(data || []);

    render();
  }

  // DISPATCH_ROUTES_V1
  let dispatchRolesReady = false;
  let dispatchLoad = 0;
  async function loadDispatchRoles() {
    const token = ++dispatchLoad;
    dispatchRolesReady = false;
    $("sysSave").disabled = true;
    $("sysRoles").replaceChildren();
    note("Consultando permisos de Embarques...");
    const {data,error}=await db.rpc("gg_dispatch_roles");
    if(token!==dispatchLoad || $("sysModule").value!=="embarques-rutas")return;
    if(error){note("Embarques: "+error.message);return;}
    snapshot.roles=snapshot.roles.filter(r=>r.module!=="embarques-rutas").concat(data||[]);
    dispatchRolesReady=true;
    $("sysSave").disabled=false;
    render();
    note("Permisos de Embarques sincronizados.");
  }
  function render() {
    if (!loaded) return;

    const module = $("sysModule").value;
    if(module==="embarques-rutas"&&!dispatchRolesReady)return;
    const search = $("sysSearch").value
      .trim().toLowerCase();

    const users = snapshot.users.filter(
      u => u.email?.toLowerCase().includes(search)
    );

    const root = $("sysRoles");
    root.replaceChildren();

    for (const [role,title] of (module==="embarques-rutas"?[levels[0]]:levels)) {
      const panel = document.createElement("section");
      panel.className = "sys-role";

      const heading = document.createElement("h3");
      heading.textContent = title;

      const count = document.createElement("small");
      const chosen = selections(module,role);

      count.textContent =
        chosen.size + " seleccionados";

      panel.append(heading,count);

      const list = document.createElement("div");
      list.className = "sys-users";

      for (const user of users) {
        const row = document.createElement("label");
        row.className = "sys-user";

        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = chosen.has(user.id);

        check.onchange = () => {
          edited = true;

          snapshot.roles = snapshot.roles.filter(
            r => !(
              r.module === module &&
              r.role === role &&
              r.user_id === user.id
            )
          );

          if (check.checked) {
            snapshot.roles.push({
              module,
              role,
              user_id:user.id
            });
          }

          count.textContent =
            selections(module,role).size +
            " seleccionados";

          note("Cambios sin guardar.");
        };

        const email = document.createElement("span");
        email.textContent = user.email;

        row.append(check,email);
        list.append(row);
      }

      panel.append(list);
      root.append(panel);
    }
  }

  function renderRequests() {
    const root = $("sysRequests");
    root.replaceChildren();

    if (!snapshot.requests.length) {
      const empty = document.createElement("p");
      empty.textContent =
        "No hay solicitudes pendientes.";
      root.append(empty);
      return;
    }

    for (const request of snapshot.requests) {
      const row = document.createElement("article");
      row.className = "sys-request";

      const detail = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = request.email;

      const meta = document.createElement("small");
      meta.textContent =
        request.module + " · " +
        new Date(request.requested_at)
          .toLocaleString("es-MX");

      detail.append(name,meta);

      const actions = document.createElement("div");

      for (const [title,decision] of [
        ["Aprobar","approved"],
        ["Rechazar","rejected"]
      ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = title;

        button.onclick = async () => {
          if (!confirm(
            title + " acceso de " +
            request.email + " a " +
            request.module + "?"
          )) return;

          actions.querySelectorAll("button")
            .forEach(b => b.disabled = true);

          const {error} = await db.rpc(
            "gg_sistemas_resolve_request",
            {
              p_request_id:request.id,
              p_decision:decision
            }
          );

          if (error) {
            note(error.message);
            actions.querySelectorAll("button")
              .forEach(b => b.disabled = false);
            return;
          }

          if (edited) {
            note("Autorización resuelta. Guarda o descarta tus cambios antes de actualizar la matriz.");
            row.remove();
            snapshot.requests = snapshot.requests.filter(
              r => r.id !== request.id
            );
          } else {
            await load();
          }
        };

        actions.append(button);
      }

      row.append(detail,actions);
      root.append(row);
    }
  }

  // GG FINANZAS V2 · configuración RFC en Sistemas; las RPC mantienen su autorización original.
  function installIssuerTab(){
    const nav=document.querySelector('.sys-tabs');if(!nav||$('sysIssuerTab'))return;
    const previous=[...document.querySelectorAll('.sys-panel')];const old=nav.querySelector('button');
    const tab=document.createElement('button');tab.id='sysIssuerTab';tab.type='button';tab.textContent='RFC emisores';tab.style.marginLeft='24px';tab.style.borderBottomColor='transparent';nav.append(tab);
    const panel=document.createElement('section');panel.className='sys-panel';panel.hidden=true;
    panel.innerHTML=`<div class="sys-heading"><div><h2>RFC emisores</h2><p>Clasifica los emisores de facturas por empresa. Se utiliza la misma configuración de Relación de facturas.</p></div><button type="button" id="sysIssuerRefresh">Actualizar ↻</button></div><div class="sys-controls"><label>RFC EMISOR<input id="sysIssuerRfc" maxlength="13" placeholder="RFC"></label><label>EMPRESA<select id="sysIssuerCode"><option>LO</option><option>ISGTZ</option><option>JD</option></select></label><button type="button" id="sysIssuerSave" disabled>Registrar RFC</button></div><p id="sysIssuerStatus" role="status"></p><h3>Registrados</h3><div id="sysIssuerRows"></div><h3>Pendientes de clasificación</h3><div id="sysIssuerMissing"></div>`;
    previous[previous.length-1].after(panel);
    const row=(label,detail,action)=>{const el=document.createElement('div');el.className='sys-user';const text=document.createElement('span');text.textContent=label+' · '+detail;el.append(text);if(action){const b=document.createElement('button');b.type='button';b.textContent='Seleccionar';b.onclick=action;el.append(b);}return el;};
    let loading=false;
    async function refreshIssuers(){if(loading)return;loading=true;$('sysIssuerSave').disabled=true;$('sysIssuerStatus').textContent='Consultando configuración…';try{const {data,error}=await db.rpc('wf_invoices',{p_scope:'GG'});if(error)throw error;const issuers=data?.issuers||[],missing=data?.unclassified_issuers||[];$('sysIssuerRows').replaceChildren(...issuers.map(x=>row(x.issuer_rfc,x.group_code,()=>{$('sysIssuerRfc').value=x.issuer_rfc;$('sysIssuerCode').value=x.group_code;})));$('sysIssuerMissing').replaceChildren(...missing.map(x=>row(x.rfc,x.invoices+' factura(s)',()=>{$('sysIssuerRfc').value=x.rfc;})));if(!issuers.length)$('sysIssuerRows').textContent='Sin RFC registrados';if(!missing.length)$('sysIssuerMissing').textContent='Sin RFC pendientes';$('sysIssuerStatus').textContent='Configuración sincronizada.';$('sysIssuerSave').disabled=false;}catch(e){$('sysIssuerStatus').textContent='No se pudo leer la configuración con los permisos vigentes: '+e.message;$('sysIssuerRows').replaceChildren();$('sysIssuerMissing').replaceChildren();}finally{loading=false;}}
    tab.onclick=()=>{if(edited&&!confirm('Hay permisos sin guardar. ¿Abrir RFC sin descartarlos?'))return;previous.forEach(p=>p.hidden=true);panel.hidden=false;old.style.borderBottomColor='transparent';tab.style.borderBottomColor='';refreshIssuers();};
    old.onclick=()=>{panel.hidden=true;previous.forEach(p=>p.hidden=false);tab.style.borderBottomColor='transparent';old.style.borderBottomColor='';};
    $('sysIssuerRefresh').onclick=refreshIssuers;
    $('sysIssuerSave').onclick=async()=>{const rfc=$('sysIssuerRfc').value.trim().toUpperCase(),code=$('sysIssuerCode').value;if(!/^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/.test(rfc)){$('sysIssuerStatus').textContent='Revisa el RFC de 12 o 13 caracteres.';return;}if(!confirm('¿Clasificar '+rfc+' en '+code+'?'))return;$('sysIssuerSave').disabled=true;try{const {error}=await db.rpc('wf_set_issuer',{p_rfc:rfc,p_code:code});if(error)throw error;$('sysIssuerRfc').value='';await refreshIssuers();}catch(e){$('sysIssuerStatus').textContent='No se guardó: '+e.message;$('sysIssuerSave').disabled=false;}};
  }

  // GG WH V1 · Ajuste masivo de existencias, exclusivo de Sistemas.
  function installMassStockTab(){
    if($('sysWhMassTab'))return;
    const nav=document.querySelector('.sys-tabs');
    if(!nav||!window.GGWhBulk)return;
    const old=nav.querySelector('button'),issuer=$('sysIssuerTab');
    const originalPanels=[...document.querySelectorAll('.sys-panel')].filter(p=>!p.querySelector('#sysIssuerRefresh'));
    const issuerPanel=document.querySelector('#sysIssuerRefresh')?.closest('.sys-panel');
    const tab=document.createElement('button');tab.id='sysWhMassTab';tab.type='button';tab.textContent='Existencias Masivas';tab.style.marginLeft='24px';tab.style.borderBottomColor='transparent';nav.append(tab);
    const panel=document.createElement('section');panel.id='sysWhMassPanel';panel.className='sys-panel';panel.hidden=true;document.querySelector('.sys-wrap').append(panel);
    panel.innerHTML='<div class="sys-heading"><div><h2>Existencias Masivas</h2><p>Ajustes de inventario autorizados y registrados por partida.</p></div></div><div id="sysWhMassHost"></div>';
    const ctrl=window.GGWhBulk.mount($('sysWhMassHost'),{stock:true});
    tab.onclick=()=>{if(edited&&!confirm('Hay permisos sin guardar. ¿Abrir Existencias sin descartarlos?'))return;originalPanels.forEach(p=>p.hidden=true);if(issuerPanel)issuerPanel.hidden=true;panel.hidden=false;old.style.borderBottomColor='transparent';if(issuer)issuer.style.borderBottomColor='transparent';tab.style.borderBottomColor='';};
    const oldHandler=old.onclick,issuerHandler=issuer?.onclick;
    old.onclick=e=>{if(ctrl.isBusy())return;panel.hidden=true;tab.style.borderBottomColor='transparent';if(oldHandler)oldHandler.call(old,e);else originalPanels.forEach(p=>p.hidden=false);};
    if(issuer)issuer.onclick=e=>{if(ctrl.isBusy())return;const wasOpen=!panel.hidden;issuerHandler?.call(issuer,e);if(issuerPanel&&!issuerPanel.hidden){panel.hidden=true;tab.style.borderBottomColor='transparent';}else if(wasOpen){panel.hidden=false;}};
  }

  async function load() {
    note("Consultando permisos...");

    const {data:user,error:userError} =
      await db.auth.getUser();

    if (userError || !user?.user) {
      location.replace("index.html");
      return;
    }

    const {data,error} = await db.rpc(
      "gg_sistemas_snapshot"
    );

    if (error) {
      document.querySelectorAll(".sys-panel")
        .forEach(p => p.hidden = true);

      document.querySelector(".sys-hero p")
        .textContent = "Acceso denegado: " +
        error.message;
      return;
    }

    snapshot = {
      users:data.users || [],
      roles:data.roles || [],
      requests:data.requests || []
    };

    loaded = true;
    installIssuerTab();
    if(user.user.email?.toLowerCase() === "sistemas@isgtz.com") installMassStockTab();
    edited = false;
    $("sysSave").disabled = false;

    if ($("sysModule").value === "nomina") await loadPayrollRoles();
    else if ($("sysModule").value === "tecnologias") await loadTechRoles();
    else if ($("sysModule").value === "embarques-rutas") await loadDispatchRoles();
    else render();
    renderRequests();
    if($("sysModule").value!=="embarques-rutas")note("Permisos sincronizados.");
  }

  $("sysModule").onchange = () => {
    const next = $("sysModule").value;

    if (edited) {
      if (!confirm("¿Descartar cambios sin guardar?")) {
        $("sysModule").value = active;
        return;
      }

      active = next;
      load();
      return;
    }

    active = next;
    dispatchLoad++;
    $("sysSave").disabled=false;
    if(next==="embarques-rutas"){loadDispatchRoles();return;}
    if (next === "nomina") loadPayrollRoles();
    else if (next === "tecnologias") loadTechRoles(); else render();
  };

  $("sysSearch").oninput = render;

  $("sysSave").onclick = async () => {
    const module = $("sysModule").value;
    if(module==="embarques-rutas"&&!dispatchRolesReady){note("Carga primero los permisos.");return;}
    const payload = {};

    for (const [role] of levels) {
      payload[role] = [
        ...selections(module,role)
      ];
    }

    $("sysSave").disabled = true;

    const {error} = await db.rpc(
      module === "embarques-rutas" ? "gg_dispatch_save_roles" : module === "nomina" ? "gg_payroll_save_roles" : module === "tecnologias" ? "gg_tec_save_roles" : "gg_sistemas_save_roles",
      {
        p_module:module,
        p_roles:payload
      }
    );

    $("sysSave").disabled = false;

    if (error) {
      note("Error: " + error.message);
      return;
    }

    edited = false;
    note("Permisos guardados correctamente.");
  };

  $("sysRefresh").onclick = () => {
    if (edited &&
        !confirm("¿Descartar cambios sin guardar?")) {
      return;
    }
    load();
  };

  if (!db) {
    note("Cliente Supabase no disponible.");
    return;
  }

  load().catch(e => note(e.message));
})();
