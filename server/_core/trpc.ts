import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

/**
 * Role hierarchy (highest to lowest):
 * geschaeftsfuehrer > admin > werkstattchef > hr > buchhalter > werkstatt > mitarbeiter > user
 * 
 * Module access matrix:
 * - geschaeftsfuehrer: ALL modules, can assign admins
 * - admin: ALL modules, can manage employees
 * - werkstattchef: termine, auftraege, werkstattplanung, zeiterfassung, lager, lieferanten, fahrzeuge, kunden
 * - hr: mitarbeiter, zeiterfassung (alle MA), berichte
 * - buchhalter: rechnungen, offerten, debitoren, kasse, finanzen, mwst, bank
 * - werkstatt: eigene zeiterfassung, zugewiesene auftraege, lager-entnahme
 * - mitarbeiter: eigene zeiterfassung, eigenes profil
 * - user: nur Buchungsportal (kein Dashboard-Zugriff)
 */

/** All staff roles that can access the dashboard */
const ALL_STAFF_ROLES = ['mitarbeiter', 'werkstatt', 'werkstattchef', 'hr', 'buchhalter', 'manager', 'admin', 'geschaeftsfuehrer'] as const;

/** Roles with management/admin privileges */
const MANAGEMENT_ROLES = ['werkstattchef', 'manager', 'admin', 'geschaeftsfuehrer'] as const;

/** Roles with full admin access */
const ADMIN_ROLES = ['admin', 'geschaeftsfuehrer'] as const;

/** Roles that can manage finances */
const FINANCE_ROLES = ['buchhalter', 'admin', 'geschaeftsfuehrer'] as const;

/** Roles that can manage workshop operations */
const WORKSHOP_ROLES = ['werkstatt', 'werkstattchef', 'admin', 'geschaeftsfuehrer'] as const;

/** Roles that can manage HR/personnel */
const HR_ROLES = ['hr', 'admin', 'geschaeftsfuehrer'] as const;

/** Admin procedure: only admin + geschaeftsfuehrer */
export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(ADMIN_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Manager procedure: werkstattchef + admin + geschaeftsfuehrer (backward compat) */
export const managerProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(MANAGEMENT_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für Werkstattchef und Administratoren" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Staff procedure: all staff roles can access (any logged-in employee) */
export const staffProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(ALL_STAFF_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für Mitarbeiter" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Finance procedure: buchhalter + admin + geschaeftsfuehrer */
export const financeProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(FINANCE_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für Buchhalter und Administratoren" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Workshop procedure: werkstatt + werkstattchef + admin + geschaeftsfuehrer */
export const workshopProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(WORKSHOP_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für Werkstatt-Mitarbeiter" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** HR procedure: hr + admin + geschaeftsfuehrer */
export const hrProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !(HR_ROLES as readonly string[]).includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für HR und Administratoren" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Geschäftsführer-only procedure */
export const ownerProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'geschaeftsfuehrer') {
      throw new TRPCError({ code: "FORBIDDEN", message: "Zugriff nur für den Geschäftsinhaber" });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

// Export role constants for use in other modules
export { ALL_STAFF_ROLES, MANAGEMENT_ROLES, ADMIN_ROLES, FINANCE_ROLES, WORKSHOP_ROLES, HR_ROLES };
