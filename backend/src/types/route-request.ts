import type { Request } from "express";
import type { RouteParameters } from "express-serve-static-core";

/** Derive a controller's params from the same Express path used by its route. */
export type RouteRequest<Path extends string> = Request<RouteParameters<Path>>;
