import { fileDownloadHttpResponse, RestEndpoint } from "apicult";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";

/**
 * Descargas de ficheros sin sesión, para comprobar qué rutas acepta
 * `res.download`. Express 4 solo trataba como oculto el fichero cuyo nombre
 * empieza por punto; una carpeta con punto en la ruta (por ejemplo
 * `node_modules/.apicult` o `/home/usuario/.datos`) no impedía la descarga
 */
function downloadOf(relativePath: string, filename = "descarga.txt") {
  const file = resolve(process.cwd(), "tmp-descargas", relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `contenido de ${relativePath}`);

  return fileDownloadHttpResponse(file, filename);
}

export default [
  new RestEndpoint({
    name: "DownloadNormal",
    method: "get",
    url: "/descarga/normal",
    policies: true,
    async resolve() {
      return downloadOf("normal/informe.txt");
    },
  }),

  new RestEndpoint({
    name: "DownloadDotFolder",
    method: "get",
    url: "/descarga/carpeta-con-punto",
    policies: true,
    async resolve() {
      return downloadOf(".carpeta/informe.txt");
    },
  }),

  new RestEndpoint({
    name: "DownloadDotFile",
    method: "get",
    url: "/descarga/fichero-oculto",
    policies: true,
    async resolve() {
      return downloadOf("normal/.oculto.txt");
    },
  }),

  new RestEndpoint({
    name: "DownloadNamed",
    method: "get",
    url: "/descarga/con-nombre",
    policies: true,
    async resolve() {
      return downloadOf("normal/datos.txt", "Informe del año 2026.txt");
    },
  }),
];
