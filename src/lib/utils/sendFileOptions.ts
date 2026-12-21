import { basename } from "path";

/**
 * Options for `res.download` and `res.sendFile` that keep the Express 4
 * behaviour for hidden files.
 *
 * Express 4 (send 0.x) only refused a file whose own name starts with a dot.
 * Express 5 (send 1.x) refuses any absolute path with a folder that starts
 * with a dot, so files under `node_modules/.apicult` or a project inside a
 * folder such as `/home/user/.apps` would answer 404.
 */
export function sendFileOptions(file: string) {
  return {
    dotfiles: basename(file).startsWith(".") ? ("ignore" as const) : ("allow" as const),
  };
}
