![Apicult](https://i.ibb.co/dBfmR0P/apicult-color-transparent.png)

# Apicult

Framework para desarrollar APIs GraphQL y REST en Node.js con TypeScript. Defines modelos, políticas y controladores en ficheros con una convención de nombres, y Apicult genera:

- El esquema de base de datos y las migraciones (Prisma, PostgreSQL).
- La API GraphQL con CRUD completo, filtros, ordenación y paginación (Apollo Server + Nexus).
- Endpoints REST y su documentación OpenAPI (Swagger).
- El control de acceso por modelo, acción y registro (graphql-shield).

Además incluye autenticación por JWT, subida de ficheros, seeds, tareas programadas (cron) y logs.

> **Sobre esta versión (1.x).** Apicult 1.0 parte de Apicult 0.29 y la actualiza a Node 24, Apollo Server 5 y Express 5 sin cambiar la forma de usar el framework: una aplicación hecha para la 0.29 funciona sin cambios. No es la misma línea que las versiones 0.30 a 0.34 publicadas en npm, que introducen cambios incompatibles. Se instala desde este repositorio por tag (ver [Instalación](#instalación)).

## Índice

- [Requisitos](#requisitos)
- [Instalación](#instalación)
- [Primeros pasos](#primeros-pasos)
- [Estructura de un proyecto](#estructura-de-un-proyecto)
- [Ejemplos](#ejemplos)
- [API generada](#api-generada)
- [Línea de comandos](#línea-de-comandos)
- [Desarrollo y producción](#desarrollo-y-producción)
- [Despliegue](#despliegue)
- [Desarrollar Apicult](#desarrollar-apicult)
- [Versiones](#versiones)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Licencia](#licencia)

## Requisitos

| | Versión |
| --- | --- |
| Node.js | **20 o superior** (recomendado: 24 LTS). La 0.29.3 es la última que funciona con Node 16 |
| Base de datos | PostgreSQL |
| Gestor de paquetes | Yarn 1 (`npm install -g yarn@1`) |
| Git | Necesario para instalar Apicult desde este repositorio |

## Instalación

En el `package.json` de la aplicación:

```jsonc
"dependencies": {
  "apicult": "git+https://github.com/baitic/apicult.git#v1.0.2"
}
```

Con SSH: `"git+ssh://git@github.com/baitic/apicult.git#v1.0.2"`. Después:

```bash
yarn install
```

Yarn clona el repositorio, instala sus dependencias y lo compila con el script `prepare`, así que la primera instalación tarda algo más.

- **Repositorio privado:** cada máquina que ejecute `yarn install` (equipos de desarrollo, CI) necesita acceso al repositorio con un token o una clave SSH.
- **Prisma:** Apicult trae su propia versión de Prisma (4.13.0). Si la aplicación declara también `prisma` o `@prisma/client`, deben ser **exactamente la misma versión**. Si no, se mezclan dos motores y aparecen errores como `The preview feature "views" is not known`.
- **Errores de caché en Windows** (`Extracting tar content ... failed` o `There should only be one folder in a package cache`): borra de la caché de yarn las carpetas `npm-apicult-*` y la del paquete afectado, y repite la instalación con `yarn install --network-concurrency 1`.

## Primeros pasos

`package.json` de la aplicación:

```jsonc
"scripts": {
  "dev": "apicult start",
  "seed": "apicult start --seed --fix-sequences",
  "patch": "apicult patch",
  "deploy": "apicult deploy",
  "prod": "apicult start --environment production"
}
```

`.env`:

```bash
DATABASE_URL="postgresql://usuario:contraseña@localhost:5432/base_de_datos?schema=public"
JWT_SECRET="un-secreto-largo-y-aleatorio"
```

`tsconfig.json` con el alias `@/` (Apicult lo respeta al transpilar):

```jsonc
{
  "compilerOptions": {
    "baseUrl": "./",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

Con los modelos creados en `src`, genera la primera migración y arranca:

```bash
yarn patch   # crea la migración a partir de los modelos y la aplica (solo desarrollo)
yarn dev     # http://localhost:2000
```

En desarrollo tienes la página de inicio en `/`, GraphQL (Apollo Sandbox) en `/graphql` y Swagger en `/swagger`.

## Estructura de un proyecto

Apicult transpila `src` con esbuild a `node_modules/.apicult/dist` y carga cada fichero según su sufijo. La carpeta dentro de `src` da igual; la que se muestra es solo una convención.

| Fichero | Exporta por defecto | Para qué sirve |
| --- | --- | --- |
| `*.model.ts` | `new Model({...})` | Tabla, API GraphQL CRUD y endpoint REST |
| `*.query.ts` / `*.mutation.ts` | `new Query({...})` / `new Mutation({...})` | Controladores GraphQL propios |
| `*.rest.ts` | `new RestEndpoint({...})` | Endpoints REST propios |
| `*.policy.ts` | `new Policy({...})` | Reglas de acceso reutilizables |
| `*.struct.ts` / `*.structs.ts` | `new Struct({...})` o un array | Tipos de salida que no son modelos |
| `*.seed.ts` / `*.seeds.ts` | `new Seed({...})` | Datos iniciales (`--seed`) |
| `*.cron.ts` | `new Cron({...})` | Tareas programadas |
| `log.config.ts` | `new Log({...})` | Configuración de logs |
| `trigger.config.ts` | `new Trigger({...})` | Ganchos de ciclo de vida (`onBeforeStart`, `onStart`, `onStop`...) |

```
src/
├── api/
│   ├── models/        User.model.ts, Ticket.model.ts...
│   ├── controllers/   auth/Authorize.mutation.ts, auth/Me.query.ts...
│   ├── policies/      isAuthenticated.policy.ts
│   ├── rest/          Greeting.rest.ts
│   ├── structs/       SessionObject.struct.ts
│   ├── seeds/         User.seeds.ts
│   └── crons/         Cleanup.cron.ts
├── config/            log.config.ts, trigger.config.ts
└── helpers/
```

Si un fichero no se puede cargar, Apicult arranca sin él y lo indica al final de la inicialización con `N file(s) could not be loaded`. Revisa siempre ese aviso.

## Ejemplos

### Modelo

```ts
import { Model } from "apicult";

export default new Model({
  name: "Ticket",
  description: "Incidencia abierta por un usuario",

  // true (público), false (nadie), lista de políticas
  // o un objeto por acción: { create, read, update, delete }
  policies: ["isAuthenticated"],

  primaryKey: "id",

  // "restrict" (por defecto), "cascade" o "soft" (añade `deletedAt`)
  deleteMode: "restrict",

  attributes: {
    id: { type: "serial" },
    subject: { type: "string", description: "Asunto" },
    status: {
      type: "string",
      options: [
        { value: "open", description: "Abierta" },
        { value: "closed", description: "Cerrada" },
      ],
      defaultValue: "open",
    },
    author: { type: "model", model: "User" },
    tags: { type: "string[]", defaultValue: [] },
    createdAt: { type: "datetime", autoCreatedAt: true },
  },

  // Control por registro (opcional)
  async allowRecord({ record, context }) {
    // Las relaciones `model` crean la clave foránea `<atributo>_<clave>`
    return record.author_username === context.session?.user.username;
  },
});
```

Tipos de atributo: `string`, `integer`, `float`, `boolean`, `datetime`, `json`, `bigint` (todos admiten `[]`), `serial`, `uuid`, `cuid`, `password` (se guarda con bcrypt), `jwt`, `model` y `model[]`. Opciones comunes: `required`, `unique`, `private` (no se expone en la API), `defaultValue` y `description`.

### Política

```ts
import { Policy, unauthorizedGraphQLResponse } from "apicult";

export default new Policy({
  name: "isAuthenticated",
  cache: "contextual",
  error: unauthorizedGraphQLResponse(),

  async resolve(parent, args, context) {
    const { username } = context.session?.user || {};
    if (!username) return false;

    return Boolean(await context.db.user.findUnique({ where: { username } }));
  },
});
```

### Mutación

```ts
import { badRequestGraphQLResponse, comparePassword, encodeJWT, Mutation } from "apicult";

export default new Mutation<{ username: string; password: string }, { jwt: string }>({
  name: "authorize",
  policies: true,

  args: {
    username: { type: "string" },
    password: { type: "string" },
  },

  output: {
    jwt: { type: "jwt" },
  },

  async resolve(args, context) {
    const user = await context.db.user.findFirst({ where: { username: args.username } });

    if (!user || !comparePassword(args.password, user.password)) {
      throw badRequestGraphQLResponse();
    }

    // 60 minutos por defecto: encodeJWT(payload, { minutes })
    return { jwt: encodeJWT({ user: { username: user.username } }) };
  },
});
```

### Endpoint REST

```ts
import { RestEndpoint } from "apicult";

export default new RestEndpoint({
  name: "Greeting",
  method: "post",
  url: "/greeting/{name}",
  policies: true,

  args: { name: { type: "string" } },
  output: { greeting: { type: "string", example: "Hello, World!" } },

  async resolve(args) {
    return { greeting: `Hello, ${args.name}!` };
  },
});
```

### El `context` de los resolvers

| Propiedad | Contenido |
| --- | --- |
| `context.db` | Prisma Client, dentro de una transacción (`PRISMA_TRANSACTION_TIMEOUT`) |
| `context.unsafeNonTransactionalDb` | Prisma Client fuera de la transacción |
| `context.session` | Payload del JWT (`Authorization: Bearer <jwt>` o argumento `__jwt`) |
| `context.jwt` | Token, payload y fechas `iat`/`exp` |
| `context.req` | Petición de Express |
| `context.environment` | Entorno (`development`, `production`...) |

## API generada

Para un modelo `Zone` con clave `id`, Apicult genera:

| Tipo | Operaciones |
| --- | --- |
| Query | `zone(id)`, `zones(filters, sort, skip, take)`, `firstZone(...)`, `zoneCount(...)`, `zoneDistinct<Atributo>(...)` |
| Mutation | `createZone(data)`, `updateZone(id, data)`, `deleteZone(id)` |
| REST | `GET /zones/:id` |

Los filtros (`<Modelo>FilterInput`) admiten `OR` y filtros sobre las relaciones: `<relación>` compara por la clave de la relación y `<relación>_<atributo>` por un atributo del modelo relacionado. Por ejemplo, en `TicketFilterInput` están `author`, `author_name` y `zone_id`. `take` vale 100 por defecto.

## Línea de comandos

| Comando | Uso |
| --- | --- |
| `apicult start` | Transpila, genera los esquemas y arranca el servidor |
| `apicult patch [--create-only]` | Genera una migración a partir de los cambios en los modelos y la aplica. **Solo desarrollo**: usa `prisma migrate dev`, que puede proponer borrar la base de datos si detecta diferencias |
| `apicult deploy` | Aplica las migraciones pendientes. Para producción y CI. Termina con error si falla |
| `apicult prisma <comando>` | Ejecuta la CLI de Prisma con el esquema de Apicult, por ejemplo `apicult prisma migrate status` |
| `apicult studio` | Abre Prisma Studio |

Opciones principales de `apicult start` (todas tienen variable de entorno; la lista completa está en `apicult start --help`):

| Opción | Variable | Por defecto |
| --- | --- | --- |
| `-e, --environment` | `NODE_ENV` | `development` |
| `-p, --port` | `PORT` | `2000` |
| `--jwt-secret` | `JWT_SECRET` | `apicult` (**cámbialo siempre en producción**) |
| `--cors-allowed-origins` | `CORS_ALLOWED_ORIGINS` | `*` en desarrollo, ninguno en producción |
| `-s, --seed` | `SEED` | `false` |
| `--fix-sequences` | `FIX_SEQUENCES` | `false` |
| `-c, --ssl-cert` / `-k, --ssl-key` | `SSL_CERT` / `SSL_KEY` | HTTP sin certificados |
| `-l, --log-level` | `LOG_LEVEL` | el de `log.config.ts` |
| `--graphql-endpoint` | `GRAPHQL_ENDPOINT` | `graphql` |
| `--depth-limit` | `DEPTH_LIMIT` | `10` |
| `--uploads-dir` / `--migrations-dir` / `--logs-dir` | `UPLOADS_DIR` / `MIGRATIONS_DIR` / `LOGS_DIR` | `uploads` / `migrations` / `log` |
| `--prisma-transaction-timeout` / `--prisma-transaction-max-wait` | `PRISMA_TRANSACTION_TIMEOUT` / `PRISMA_TRANSACTION_MAX_WAIT` | `60` / `20` segundos |
| `--prisma-engines-mirror` | `PRISMA_ENGINES_MIRROR` | espejo local en el puerto `2001` |

> Las opciones booleanas se activan solo con que la variable de entorno exista: `SEED=false` también activa los seeds. Para desactivarlas, no definas la variable.

## Desarrollo y producción

| | Desarrollo | Producción (`--environment production`) |
| --- | --- | --- |
| Página de inicio, Swagger, introspección | Sí | No |
| Mensajes de error | Completos, con traza | Sin traza. Los errores de los resolvers llegan como `FORBIDDEN`, salvo con `--allow-external-errors` |
| CORS sin `CORS_ALLOWED_ORIGINS` | Cualquier origen | Ninguno (el navegador bloquea otros dominios) |

## Despliegue

```bash
apicult deploy                                  # migraciones pendientes
apicult start --environment production          # servidor
```

- Define siempre `JWT_SECRET` y, si el frontend está en otro dominio, `CORS_ALLOWED_ORIGINS`. Con el secreto por defecto en producción, Apicult avisa al arrancar.
- Apicult descarga los motores de Prisma de la plataforma en la que se ejecuta a través de un espejo local que cachea en `node_modules/.apicult/cache`. Sin acceso a `binaries.prisma.sh`, indica un espejo propio con `PRISMA_ENGINES_MIRROR`.
- Con `SIGTERM` (por ejemplo `docker stop`) o `SIGINT`, Apicult ejecuta `onStop`, desconecta la base de datos y termina. Si en Docker el proceso principal es `yarn start`, comprueba que la señal llega al proceso de Node; si no llega, usa `docker run --init` o arranca Node directamente: `node node_modules/apicult/dist/cli/index.js start`.
- Un arranque fallido termina con código de salida 1.

## Desarrollar Apicult

```bash
yarn install
yarn build            # prebuild + tsc + postbuild (reescribe los alias @/ y copia ficheros estáticos)
yarn test:contract    # pruebas de contrato (necesita `yarn build` antes)
```

Las **pruebas de contrato** (`test/contract`) son la red de seguridad para actualizar dependencias sin cambiar lo que ve una aplicación. Arrancan una aplicación de prueba (`test/contract/fixture`) con el `dist` compilado, sin base de datos, y comparan con `test/contract/baseline`:

- El esquema GraphQL, el esquema Prisma, las reglas de permisos, los endpoints REST, OpenAPI, las entidades cargadas y las declaraciones de tipos públicas.
- 20 peticiones HTTP reales en desarrollo y en producción, con una base de datos falsa en memoria: códigos de estado, cabeceras de CORS y contenido, y cuerpo de las respuestas.
- Que el primer arranque, con `dist` vacío, cargue lo mismo que el segundo.

Si un cambio de comportamiento es intencionado, regenera la referencia con `node test/contract/run.js --update` y revisa el diff de `test/contract/baseline` antes de hacer commit.

Para publicar una versión: sube `version` en `package.json`, haz commit, crea el tag `vX.Y.Z` y súbelo (`git push origin <rama> vX.Y.Z`).

## Versiones

### 1.0.2

Corrige dos diferencias con Express 4 que se colaron en la 1.0.0:

- El espejo local de motores de Prisma respondía 404 a los motores ya descargados (su caché está en `node_modules/.apicult`), así que `prisma generate` fallaba al arrancar. Express 5 rechaza por defecto cualquier ruta con una carpeta que empiece por punto.
- Las descargas REST (`fileDownloadHttpResponse`) vuelven a comportarse como en Express 4:
  - Se sirven aunque alguna carpeta de la ruta empiece por punto. Solo se rechaza (404) un fichero cuyo nombre empieza por punto.
  - La cabecera `Content-Disposition` vuelve a ser idéntica: el nombre siempre va entre comillas y los nombres con caracteres como la ñ se envían tal cual (`filename="Informe del año 2026.txt"`).
- Única diferencia que queda con Express 4: `Content-Type` indica `charset=utf-8` en minúsculas (antes `UTF-8`), algo indiferente para navegadores y clientes HTTP.

Las pruebas de contrato incluyen ahora descargas reales del espejo y de endpoints REST, con la referencia grabada con la 0.29.5 (Express 4).

### 1.0.1

Sin cambios de código ni de comportamiento. Actualiza en el `yarn.lock` dependencias indirectas con correcciones de seguridad, dentro de los rangos que ya se permitían: `minimatch`, `brace-expansion`, `luxon` (de `cron`), `semver`, `lodash`, `sha.js`, `@babel/runtime` y `@protobufjs/utf8`.

El `yarn.lock` de Apicult no se aplica en la aplicación que lo instala: allí manda el `yarn.lock` de la aplicación. Si en él siguen las versiones antiguas, borra sus entradas de ese `yarn.lock` y ejecuta `yarn install`.

### 1.0.0

Primera versión estable. Incluye todo lo de la 0.29.2 a la 0.29.5 y, además:

- Express 5 (5.3.0) con `@as-integrations/express5` para Apollo Server 5.
- Mismo comportamiento que con Express 4 para las aplicaciones:
  - La query se interpreta igual que en Express 4.22 (`a[]=`, `a[0]=` y `a[b]=`, arrays de hasta 1000 elementos).
  - `req.body` vale `{}` cuando no hay cuerpo.
- Las URLs de los `*.rest.ts` no pueden contener `*`, `?`, `+`, `(`, `)`, `[`, `]` ni `!`, ni llaves que no sean `{param}`: Express 5 las rechaza al arrancar.
- Si un endpoint REST lanza un error fuera de su resolver, ahora responde 500 (antes la petición se quedaba sin respuesta).
- `res.download` y `res.sendFile` ignoran las rutas con segmentos que empiezan por punto (`.carpeta/fichero`).

### 0.29.5

- Express 4.22.3 (desde 4.18.2): correcciones de seguridad de `qs`, `body-parser`, `path-to-regexp`, `send`, `serve-static` y `cookie`. Cambios que pueden notarse en los endpoints REST:
  - Los cuerpos `urlencoded` con más de 32 niveles de anidamiento responden 400.
  - Con dos parámetros en un mismo tramo de URL separados por un carácter (`/{from}-{to}`), si el valor contiene ese carácter, ahora el primer parámetro se queda con la parte más larga: `2020-01-2021-02` da `from=2020-01-2021` y `to=02` (antes `2020` y `01-2021-02`).
  - Los arrays con índices en la query (`items[0]=...`) se admiten hasta 1000 elementos (antes, a partir de 20 se convertían en objeto).

### 0.29.4

- Apollo Server 5 (Apollo Server 4 está sin soporte desde el 26 de enero de 2026). `expressMiddleware` desde `@as-integrations/express4`.
- `graphql` 16.11 o superior.
- `status400ForVariableCoercionErrors: false`: las variables inválidas siguen respondiendo HTTP 200, como con Apollo 4.
- Requiere Node 20 o superior.

### 0.29.3

- `jsonwebtoken` 9: corrige vulnerabilidades y la incompatibilidad con Node 25+ (`SlowBuffer`). Los tokens anteriores siguen siendo válidos.
- El primer arranque con `node_modules/.apicult` vacío no cargaba ningún modelo, controlador ni política.
- `apicult deploy`, `patch`, `prisma` y `studio` terminan con error si falla Prisma. `apicult prisma <comando>` ya no falla con `Unknown command ""`.
- Aviso de los ficheros que no se han podido cargar.
- El espejo de motores de Prisma no tumba el proceso sin red, no cachea descargas fallidas y escucha solo en `127.0.0.1`.
- `SIGTERM` ejecuta `onStop` y cierra la base de datos. Un arranque fallido sale con código 1.
- El secreto JWT ya no aparece en los logs, y se avisa si se usa el de por defecto en producción.
- Pruebas de contrato.

### 0.29.2

- Script `prepare` para poder instalar Apicult desde git.

## Limitaciones conocidas

- Solo PostgreSQL.
- `deleteMode: "soft"` marca `deletedAt` al borrar, pero las consultas siguen devolviendo los registros borrados.
- `allowRecord` filtra después de paginar: una página puede traer menos registros que `take`, y `count` cuenta también los no permitidos.
- `first<Modelo>` falla en lugar de devolver `null` cuando no hay ningún registro.
- La subida de ficheros no tiene límite de tamaño ni de número.
- Cargar `require("apicult")` desde un script propio, fuera de la CLI, falla por una dependencia circular interna. Carga antes `apicult/dist/classes/Apicult`.

## Licencia

[MIT](LICENSE.md) © 2021-presente, Baitic Soluciones, S.L.
