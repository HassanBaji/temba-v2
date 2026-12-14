import { createTRPCRouter } from "#src/trpc";

import { acceptSuggestionProcedure as acceptSuggestion } from "./acceptSuggestion";
import { agreeProcedure as agree } from "./agree";
import { createProcedure as create } from "./create";
import { declineProcedure as decline } from "./decline";
import { declineSuggestionProcedure as declineSuggestion } from "./declineSuggestion";
import { listCreateOptionsProcedure as listCreateOptions } from "./listCreateOptions";
import { listForOperatorProcedure as listForOperator } from "./listForOperator";
import { listMineProcedure as listMine } from "./listMine";
import { postProcedure as post } from "./post";
import { suggestProcedure as suggest } from "./suggest";
import { withdrawProcedure as withdraw } from "./withdraw";

export const challengeRequestsRouter = createTRPCRouter({
  listCreateOptions,
  create,
  listMine,
  withdraw,
  acceptSuggestion,
  declineSuggestion,
  listForOperator,
  agree,
  suggest,
  post,
  decline,
});
