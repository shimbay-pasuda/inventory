import { z } from "zod";

export const dateRangeQuerySchema = z
  .object({
    from: z.string().optional(),
    to: z.string().optional(),
  })
  .superRefine(({ from, to }, ctx) => {
    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    if (from && (!fromDate || Number.isNaN(fromDate.getTime()))) {
      ctx.addIssue({
        code: "custom",
        path: ["from"],
        message: "Invalid date",
      });
    }

    if (to && (!toDate || Number.isNaN(toDate.getTime()))) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "Invalid date",
      });
    }

    if (
      fromDate &&
      toDate &&
      !Number.isNaN(fromDate.getTime()) &&
      !Number.isNaN(toDate.getTime()) &&
      fromDate > toDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "'to' must be on or after 'from'",
      });
    }
  });
