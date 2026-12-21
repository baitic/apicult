import { RestEndpoint } from "apicult";

/**
 * Endpoints de prueba que devuelven lo que Express ha interpretado de la
 * petición (query, cuerpo y parámetros de ruta) y los `args` que recibe el
 * resolver. Sirven para detectar cambios de parseo al actualizar Express
 * (qs, body-parser, path-to-regexp)
 */
function echo(args: any, context: any) {
  const { req } = context;

  return {
    received: {
      args,
      params: req.params,
      query: req.query,
      body: req.body,
    },
  };
}

const output = { received: { type: "json" as const } };

export default [
  new RestEndpoint({
    name: "Echo",
    method: "post",
    url: "/echo/{name}",
    policies: true,
    args: {
      name: { type: "string" },
      items: { type: "string[]", required: false },
      texto: { type: "string", required: false },
      obj: { type: "json", required: false },
      a: { type: "json", required: false },
      extra: { type: "json", required: false },
      filtro: { type: "json", required: false },
    },
    output,
    async resolve(args, context) {
      return echo(args, context);
    },
  }),

  new RestEndpoint({
    name: "EchoRange",
    method: "get",
    url: "/echo-range/{from}-{to}",
    policies: true,
    args: {
      from: { type: "string" },
      to: { type: "string" },
    },
    output,
    async resolve(args, context) {
      return echo(args, context);
    },
  }),

  new RestEndpoint({
    name: "EchoFile",
    method: "get",
    url: "/echo-file/{name}.{ext}",
    policies: true,
    args: {
      name: { type: "string" },
      ext: { type: "string" },
    },
    output,
    async resolve(args, context) {
      return echo(args, context);
    },
  }),
];
