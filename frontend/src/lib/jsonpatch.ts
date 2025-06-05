/* eslint-disable @typescript-eslint/no-explicit-any */
import oo from "json8"
import {
    add,
    remove,
    replace,
    test,
    copy,
    move,
    type PatchResult,
} from "json8-patch";
import { decode, validArrayToken } from "json8-pointer";

const OBJECT = "object";
const operations = Object.create(null);
operations.add = add;
operations.copy = copy;
operations.move = move;
operations.remove = remove;
operations.replace = replace;
operations.test = test;

/**
 * Walk a JSON document with a tokens array
 *
 * @param {Object|Array} doc     - JSON document
 * @param {Array}        tokens  - array of tokens
 * @return {Array}               - [token, target]
 */
function walk(doc: any, tokens: any[]) {
  const length = tokens.length;

  let i = 0;
  let target = doc;
  let token;

  while (i < length - 1) {
    token = tokens[i++];

    if (Array.isArray(target)) validArrayToken(token, target.length);
    else if (typeof target !== OBJECT || target === null)
      throw new Error("Cannot be walked");

    target = target[token];
  }

  token = tokens[i];

  if (Array.isArray(target)) validArrayToken(token, target.length);
  else if (typeof target !== OBJECT || target === null)
    throw new Error("Invalid target");

  return [token, target];
};

function append(doc: object, path: string | string[], value: string) {
  const tokens = decode(path);

  // replaces the document
  if (tokens.length === 0) return { doc: value, previous: doc };

  const r = walk(doc, tokens);
  const token = r[0];
  const parent = r[1];

  const previous = parent[token];
  if (previous === undefined) throw new Error("Location not found");

  parent[token] += value;

  return { doc: doc, previous: previous };
};

operations.append = append

function run(doc: object, patch: Record<string, string>) {
    const pathTokens = typeof patch.path === "string" ? decode(patch.path) : null;
    const fromTokens = typeof patch.from === "string" ? decode(patch.from) : null;

    switch (patch.op) {
        case "add":
        case "replace":
        case "append":
        case "test":
            if (patch.value === undefined) throw new Error("Missing value parameter");
            return operations[patch.op](doc, pathTokens, patch.value);

        case "move":
        case "copy":
            return operations[patch.op](doc, fromTokens, pathTokens);

        case "remove":
            return operations[patch.op](doc, pathTokens);
    }
    console.log(patch)

    throw new Error(patch.op + " isn't a valid operation");
}

export function applyPatch(doc: object, patch: any[]): PatchResult {
    doc = oo.clone(doc);
    if (!Array.isArray(patch))
        throw new Error("Invalid argument, patch must be an array");

    const done = [];

    for (let i = 0, len = patch.length; i < len; i++) {
        const p = patch[i];
        let r;

        r = run(doc, p);

        doc = r.doc;
        done.push([p, r.previous, r.idx]);
    }

    return { doc: doc };
}
