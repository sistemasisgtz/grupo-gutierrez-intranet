import { defineConfig } from "vite";
import { resolve } from "node:path";
import { cpSync, existsSync } from "node:fs";

export default defineConfig({

    build: {

        rollupOptions: {

            input: {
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