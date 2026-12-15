(() => {
 'use strict';
 let lib;
 const money=n=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(n));
 async function ensure(){if(window.jspdf?.jsPDF)return; if(!lib)lib=new Promise((resolve,reject)=>{const src='https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js';let s=document.querySelector(`script[src="${src}"]`);const fresh=!s;if(fresh){s=document.createElement('script');s.src=src;}s.addEventListener('load',resolve,{once:true});s.addEventListener('error',()=>{s.remove();lib=null;reject(Error('No cargó la biblioteca PDF'));},{once:true});if(fresh)document.head.append(s);});await lib;if(!window.jspdf?.jsPDF)throw Error('No se pudo cargar jsPDF');}
 async function make(req,items,db=window.ggSupabase){await ensure();const {jsPDF}=window.jspdf;
        const ids = [
          ...new Set(
            (items || [])
              .map(x => x.warehouse_product_id)
              .filter(Boolean)
          )
        ];

        const costs = new Map();

        for (let i = 0; i < ids.length; i += 200) {
          const { data, error } = await db
            .from("warehouse_products")
            .select("id,unit_cost")
            .in(
              "id",
              ids.slice(i, i + 200)
            );

          if (error) throw error;

          (data || []).forEach(p => {
            costs.set(p.id, p.unit_cost);
          });
        }

        const doc = new jsPDF({
          unit: "mm",
          format: "letter"
        });

        const width = doc.internal.pageSize.getWidth();
        const height = doc.internal.pageSize.getHeight();

        const margin = 12;
        let y = 12;

        const safe = x => String(x ?? "");
        const date = x => x ? new Date(String(x).slice(0,10)+"T12:00:00").toLocaleDateString("es-MX") : "—";

        function header() {
          doc.setFont("helvetica", "bold");
          doc.setTextColor(25, 38, 53);
          doc.setFontSize(16);

          doc.text(
            "GRUPO GUTIERREZ",
            margin,
            y
          );

          doc.setFontSize(12);

          doc.text(
            "SOLICITUD DE MATERIAL",
            width - margin,
            y,
            { align: "right" }
          );

          doc.setFontSize(9);

          doc.text(
            safe(req.folio),
            width - margin,
            y + 6,
            { align: "right" }
          );

          y += 18;

          doc.setDrawColor(205, 213, 225);

          doc.roundedRect(
            margin,
            y,
            width - 2 * margin,
            24,
            1.5,
            1.5
          );

          doc.setFontSize(8);

          doc.text(
            `Solicitado por: ${safe(req.created_by_email)}`,
            margin + 3,
            y + 6
          );

          doc.text(
            `Fecha: ${date(req.request_date)}`,
            margin + 3,
            y + 13
          );

          doc.text(
            `Estatus: ${({pending:"PENDIENTE",separated:"SEPARADO",supplied:"SURTIDO"})[req.status] || safe(req.status).toUpperCase()}`,
            margin + 100,
            y + 6
          );

          if (req.resolved_by_email) {
            doc.text(
              `Almacén: ${safe(req.resolved_by_email)}`,
              margin + 100,
              y + 13
            );
          }

          y += 31;
        }

        function tableHead() {
          doc.setFillColor(31, 42, 53);

          doc.rect(
            margin,
            y,
            width - 2 * margin,
            8,
            "F"
          );

          doc.setTextColor(255);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7);

          doc.text("CANT.", margin + 2, y + 5);
          doc.text("UNID.", margin + 21, y + 5);
          doc.text("CLAVE", margin + 43, y + 5);
          doc.text("DESCRIPCIÓN", margin + 73, y + 5);

          doc.text(
            "COSTO U.",
            width - margin - 2,
            y + 5,
            { align: "right" }
          );

          doc.setTextColor(25, 38, 53);
          y += 8;
        }

        header();
        tableHead();

        for (const item of (items || [])) {
          doc.setFont("helvetica", "normal"); doc.setFontSize(7);
          const description=doc.splitTextToSize(safe(item.description_snapshot),72);
          const codeLines=doc.splitTextToSize(safe(item.code_snapshot),27);
          const unitLines=doc.splitTextToSize(safe(item.unit_snapshot),19);
          const qtyLines=doc.splitTextToSize(safe(item.requested_quantity),18);
          const cost=costs.get(item.warehouse_product_id);
          const costLines=doc.splitTextToSize(cost==null?"—":money(cost),30);
          const columns=[qtyLines,unitLines,codeLines,description,costLines];
          const total=Math.max(1,...columns.map(x=>x.length));
          let off=0;
          while(off<total){
            let room=Math.floor((height-18-y-4)/3.4);
            if(room<1){doc.addPage();y=12;tableHead();room=Math.floor((height-18-y-4)/3.4);}
            const take=Math.min(room,total-off), rowHeight=Math.max(9,take*3.4+4);
            if(y+rowHeight>height-18){doc.addPage();y=12;tableHead();continue;}
            doc.setFont("helvetica","normal");doc.setFontSize(7);
            const xs=[margin+2,margin+21,margin+43,margin+73,width-margin-2];
            columns.forEach((col,k)=>{const lines=col.slice(off,off+take);if(lines.length)doc.text(lines,xs[k],y+5,k===4?{align:"right"}:{});});
            doc.setDrawColor(224,230,239);doc.line(margin,y+rowHeight,width-margin,y+rowHeight);y+=rowHeight;off+=take;
          }
        }

        const pages =
          doc.internal.getNumberOfPages();

        for (let n = 1; n <= pages; n++) {
          doc.setPage(n);
          doc.setFontSize(7);
          doc.setTextColor(115);

          doc.text(
            `Fecha del documento: ${new Date(req.resolved_at || req.created_at || Date.now()).toLocaleString("es-MX")}`,
            margin,
            height - 8
          );

          doc.text(
            `${n} / ${pages}`,
            width - margin,
            height - 8,
            { align: "right" }
          );
        }


 return doc;
 }
 window.GGMaterialPDF={make};
})();
