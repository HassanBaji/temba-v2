import { z } from "zod";

import { venueSportsInOrder } from "@repo/domain/venue-sports";

import { sportSchema } from "./sport";

export const venueSportsSchema = z
  .array(sportSchema)
  .min(1)
  .transform(venueSportsInOrder);
