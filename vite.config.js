import { defineConfig } from "vite";
import { resolve } from "node:path";
import { cpSync, existsSync } from "node:fs";

export default defineConfig({

    build: {

        rollupOptions: {

            input: {
                // DISPATCH_ROUTES_V1
                dispatchEmbarques: resolve(__dirname, "embarques-rutas.html"),
                operaciones: resolve(__dirname, "operaciones.html"),
                dispatchRutas: resolve(__dirname, "rutas.html"),
                // GG_BUZZ_MODULES_V1
                buzzModule0: resolve(__dirname, "almacen.html"),
                buzzModule1: resolve(__dirname, "autorizacion-presupuesto.html"),
                buzzModule2: resolve(__dirname, "control-financiero.html"),
                buzzModule3: resolve(__dirname, "cultura-organizacional.html"),
                buzzModule4: resolve(__dirname, "direccion.html"),
                buzzModule5: resolve(__dirname, "locales-departamentos.html"),
                buzzModule6: resolve(__dirname, "presupuesto-semanal.html"),
                buzzModule7: resolve(__dirname, "relacion-facturas.html"),
                buzzModule8: resolve(__dirname, "sistemas.html"),
                buzzModule9: resolve(__dirname, "solicitudes-pago.html"),
                buzzModule10: resolve(__dirname, "ventas.html"),

                creditosEquipo: resolve(__dirname, "creditos.html"),
    organigramaEmpleados: resolve(__dirname, "organigrama-empleados.html"),
                nomina: resolve(__dirname,"nomina.html"),

                main:
                    resolve(
                        __dirname,
                        "index.html"
                    ),

                tecnologias: resolve(__dirname, "tecnologias.html"),

                sistema:
                    resolve(
                        __dirname,
                        "sistema.html"
                    ),

                recursosHumanos:
                    resolve(
                        __dirname,
                        "recursos-humanos.html"
                    ),

                yo:
                    resolve(
                        __dirname,
                        "yo.html"
                    ),
                xmlFacturas: resolve(__dirname,"xml-facturas.html"),

                miPerfilNotificaciones: resolve(__dirname, "mi-perfil-notificaciones.html")

            }

        }

    },


    plugins: [

        {

            name:
                "copy-classic-js",

            closeBundle() {
                // GG_BUZZ_BUILD_V1
                const buzzAudio = resolve(__dirname, "zumbido.mp3");
                if (existsSync(buzzAudio)) cpSync(buzzAudio, resolve(__dirname, "dist", "zumbido.mp3"));


                const source =
                    resolve(
                        __dirname,
                        "js"
                    );

                const destination =
                    resolve(
                        __dirname,
                        "dist",
                        "js"
                    );


                if (
                    existsSync(
                        source
                    )
                ) {

                    cpSync(
                        source,
                        destination,
                        {
                            recursive:
                                true
                        }
                    );

                }

            }

        }

    ]

});