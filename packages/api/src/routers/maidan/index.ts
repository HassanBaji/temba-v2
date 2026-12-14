import { createTRPCRouter } from "#src/trpc";

import { hubProcedure as hub } from "./hub";
import { listRushProcedure as listRush } from "./listRush";

export const maidanRouter = createTRPCRouter({
  hub,
  listRush,
});
