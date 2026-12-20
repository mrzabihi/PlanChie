import { z } from "zod";
import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  db,
  plan as planTable,
  splitBill as splitBillTable,
  splitShare as splitShareTable,
} from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { devGetPlan } from "../plan/dev-store";
import {
  computeBalances,
  encryptPaymentRef,
  maskPaymentRef,
  toSplitBillView,
  validateSplitInput,
  type SplitBillProps,
  type SplitBillView,
  type SplitShareInput,
} from "./split.domain";
import {
  devDeleteSplitBill,
  devGetSplitBill,
  devInsertSplitBill,
  devListSplitBillsForPlan,
  devUpdateSplitBill,
} from "./dev-store";

/**
 * PR09 — Split-bill usecases (host-scoped).
 *
 * A host records who paid for a plan and how the total is divided. The server
 * is authoritative: every write re-checks ownership (IDOR guard), re-validates
 * that the shares sum exactly to the total, and encrypts any payment reference
 * at rest (fail-closed when the key is missing). A host-recorded entry is
 * always `confirmation: "manual"` — it is never presented as a gateway
 * confirmation.
 */

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export interface SplitContext {
  userId: string;
  /** 'user' | 'curator' | 'admin' — an admin may manage any plan's bills. */
  role?: string;
}

/**
 * IDOR guard: a split bill belongs to a plan, and only that plan's host (or an
 * admin) may create, list, edit or delete it. A foreign plan id resolves to
 * 404 so the caller cannot probe for existence.
 */
async function assertPlanHost(ctx: SplitContext, planId: string): Promise<void> {
  const isAdmin = ctx.role === "admin";

  if (isDevNoDbMode()) {
    const plan = devGetPlan(planId);
    if (!plan || plan.deletedAt !== null) throw Errors.notFound("پلن");
    if (plan.hostId !== ctx.userId && !isAdmin) throw Errors.forbidden();
    return;
  }

  const [row] = await db
    .select({ hostId: planTable.hostId })
    .from(planTable)
    .where(and(eq(planTable.id, planId), isNull(planTable.deletedAt)))
    .limit(1);
  if (!row) throw Errors.notFound("پلن");
  if (row.hostId !== ctx.userId && !isAdmin) throw Errors.forbidden();
}

// ── Input schema ────────────────────────────────────────────────────────────

const shareSchema = z.object({
  userId: z.string().trim().min(1),
  amount: z.number().int().nonnegative(),
});

export const splitBillInput = z.object({
  payerId: z.string().trim().min(1),
  total: z.number().int().positive(),
  shares: z.array(shareSchema).min(1),
  paymentRef: z.string().trim().max(200).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export type SplitBillInput = z.input<typeof splitBillInput>;

function parseInput(raw: SplitBillInput): z.infer<typeof splitBillInput> {
  // safeParse (not parse): a raw ZodError would surface as a 500. Surface the
  // first specific Persian message as a 422 instead.
  const parsed = splitBillInput.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw Errors.invalid(first?.message ?? "اطلاعات دنگ نامعتبر است");
  }
  const input = parsed.data;
  const check = validateSplitInput({
    payerId: input.payerId,
    total: input.total,
    shares: input.shares,
  });
  if (!check.ok) throw Errors.invalid(check.message);
  return input;
}

/**
 * Protect a payment reference: encrypt at rest (fail-closed) and derive the
 * masked display form. Returns nulls when no reference was supplied.
 */
function protectPaymentRef(raw: string | null | undefined): {
  paymentRefEnc: string | null;
  paymentRefMasked: string | null;
} {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { paymentRefEnc: null, paymentRefMasked: null };
  const enc = encryptPaymentRef(trimmed);
  if (!enc) {
    // Fail closed: never persist a payment reference in plaintext.
    throw Errors.invalid("کلید رمزنگاری اطلاعات پرداخت تنظیم نشده است");
  }
  return { paymentRefEnc: enc, paymentRefMasked: maskPaymentRef(trimmed) };
}

// ── Create ──────────────────────────────────────────────────────────────────

export async function createSplitBill(
  ctx: SplitContext,
  planId: string,
  raw: SplitBillInput,
): Promise<SplitBillView> {
  const input = parseInput(raw);
  await assertPlanHost(ctx, planId);

  const protectedRef = protectPaymentRef(input.paymentRef);
  const now = Date.now();
  const props: SplitBillProps = {
    id: devId("split"),
    planId,
    hostId: ctx.userId,
    payerId: input.payerId,
    total: input.total,
    shares: input.shares.map((s) => ({ userId: s.userId, amount: s.amount })),
    paymentRefEnc: protectedRef.paymentRefEnc,
    paymentRefMasked: protectedRef.paymentRefMasked,
    confirmation: "manual",
    note: input.note?.trim() ? input.note.trim() : null,
    createdAt: now,
    updatedAt: now,
  };

  if (isDevNoDbMode()) {
    devInsertSplitBill(props);
    return toSplitBillView(props);
  }

  // DB path: insert the bill and its shares in one transaction. The deferred
  // trigger `assert_split_balanced` rejects a bill whose shares do not sum to
  // the total at COMMIT — the final backstop behind validateSplitInput.
  const created = await db.transaction(async (tx) => {
    const [billRow] = await tx
      .insert(splitBillTable)
      .values({
        planId: props.planId,
        hostId: props.hostId,
        payerId: props.payerId,
        total: props.total,
        paymentRefEnc: props.paymentRefEnc,
        paymentRefMasked: props.paymentRefMasked,
        confirmation: props.confirmation,
        note: props.note,
      })
      .returning({ id: splitBillTable.id, createdAt: splitBillTable.createdAt });
    if (!billRow) throw Errors.internal();

    await tx.insert(splitShareTable).values(
      props.shares.map((s) => ({
        billId: billRow.id,
        userId: s.userId,
        amount: s.amount,
      })),
    );

    return {
      ...props,
      id: billRow.id,
      createdAt: billRow.createdAt.getTime(),
      updatedAt: billRow.createdAt.getTime(),
    };
  });

  return toSplitBillView(created);
}

// ── List (host-scoped) ──────────────────────────────────────────────────────

export async function listSplitBillsForPlan(
  ctx: SplitContext,
  planId: string,
): Promise<SplitBillView[]> {
  await assertPlanHost(ctx, planId);

  if (isDevNoDbMode()) {
    return devListSplitBillsForPlan(planId).map(toSplitBillView);
  }

  const bills = await db
    .select()
    .from(splitBillTable)
    .where(eq(splitBillTable.planId, planId));
  if (bills.length === 0) return [];

  const ids = bills.map((b) => b.id);
  const shares = await db
    .select()
    .from(splitShareTable)
    .where(inArray(splitShareTable.billId, ids));

  const byBill = new Map<string, SplitShareInput[]>();
  for (const s of shares) {
    const list = byBill.get(s.billId) ?? [];
    list.push({ userId: s.userId, amount: Number(s.amount) });
    byBill.set(s.billId, list);
  }

  return bills
    .map((b) =>
      toSplitBillView({
        id: b.id,
        planId: b.planId,
        hostId: b.hostId,
        payerId: b.payerId,
        total: Number(b.total),
        shares: byBill.get(b.id) ?? [],
        paymentRefEnc: b.paymentRefEnc,
        paymentRefMasked: b.paymentRefMasked,
        confirmation: "manual",
        note: b.note,
        createdAt: b.createdAt.getTime(),
        updatedAt: b.updatedAt.getTime(),
      }),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ── Update (host-scoped) ────────────────────────────────────────────────────

export async function updateSplitBill(
  ctx: SplitContext,
  billId: string,
  raw: SplitBillInput,
): Promise<SplitBillView> {
  const input = parseInput(raw);

  if (isDevNoDbMode()) {
    const existing = devGetSplitBill(billId);
    if (!existing) throw Errors.notFound("دنگ");
    await assertPlanHost(ctx, existing.planId);

    // A blank paymentRef on update keeps the existing protected reference; a
    // new value replaces it (re-encrypted, re-masked).
    const protectedRef =
      input.paymentRef === undefined
        ? { paymentRefEnc: existing.paymentRefEnc, paymentRefMasked: existing.paymentRefMasked }
        : protectPaymentRef(input.paymentRef);

    const updated = devUpdateSplitBill(billId, {
      payerId: input.payerId,
      total: input.total,
      shares: input.shares.map((s) => ({ userId: s.userId, amount: s.amount })),
      paymentRefEnc: protectedRef.paymentRefEnc,
      paymentRefMasked: protectedRef.paymentRefMasked,
      note: input.note?.trim() ? input.note.trim() : null,
      updatedAt: Date.now(),
    });
    if (!updated) throw Errors.notFound("دنگ");
    return toSplitBillView(updated);
  }

  // Resolve the owning plan first so a foreign bill id is a 404/403, never a
  // blind update (IDOR).
  const [existing] = await db
    .select({ planId: splitBillTable.planId, paymentRefEnc: splitBillTable.paymentRefEnc, paymentRefMasked: splitBillTable.paymentRefMasked })
    .from(splitBillTable)
    .where(eq(splitBillTable.id, billId))
    .limit(1);
  if (!existing) throw Errors.notFound("دنگ");
  await assertPlanHost(ctx, existing.planId);

  const protectedRef =
    input.paymentRef === undefined
      ? { paymentRefEnc: existing.paymentRefEnc, paymentRefMasked: existing.paymentRefMasked }
      : protectPaymentRef(input.paymentRef);

  const updated = await db.transaction(async (tx) => {
    const [billRow] = await tx
      .update(splitBillTable)
      .set({
        payerId: input.payerId,
        total: input.total,
        paymentRefEnc: protectedRef.paymentRefEnc,
        paymentRefMasked: protectedRef.paymentRefMasked,
        note: input.note?.trim() ? input.note.trim() : null,
        updatedAt: new Date(),
      })
      .where(eq(splitBillTable.id, billId))
      .returning();
    if (!billRow) throw Errors.notFound("دنگ");

    await tx.delete(splitShareTable).where(eq(splitShareTable.billId, billId));
    await tx.insert(splitShareTable).values(
      input.shares.map((s) => ({
        billId,
        userId: s.userId,
        amount: s.amount,
      })),
    );

    return {
      id: billRow.id,
      planId: billRow.planId,
      hostId: billRow.hostId,
      payerId: billRow.payerId,
      total: Number(billRow.total),
      shares: input.shares.map((s) => ({ userId: s.userId, amount: s.amount })),
      paymentRefEnc: billRow.paymentRefEnc,
      paymentRefMasked: billRow.paymentRefMasked,
      confirmation: "manual" as const,
      note: billRow.note,
      createdAt: billRow.createdAt.getTime(),
      updatedAt: billRow.updatedAt.getTime(),
    };
  });

  return toSplitBillView(updated);
}

// ── Delete (host-scoped) ────────────────────────────────────────────────────

export async function deleteSplitBill(ctx: SplitContext, billId: string): Promise<void> {
  if (isDevNoDbMode()) {
    const existing = devGetSplitBill(billId);
    if (!existing) throw Errors.notFound("دنگ");
    await assertPlanHost(ctx, existing.planId);
    devDeleteSplitBill(billId);
    return;
  }

  const [existing] = await db
    .select({ planId: splitBillTable.planId })
    .from(splitBillTable)
    .where(eq(splitBillTable.id, billId))
    .limit(1);
  if (!existing) throw Errors.notFound("دنگ");
  await assertPlanHost(ctx, existing.planId);

  await db.delete(splitBillTable).where(eq(splitBillTable.id, billId));
}

// ── Participant view (own balance only) ─────────────────────────────────────

export interface MySplitBalance {
  billId: string;
  planId: string;
  total: number;
  myShare: number;
  myBalance: number;
  paymentRefMasked: string | null;
  confirmation: "manual";
  confirmationLabel: string;
}

/**
 * A participant may read ONLY their own share and balance — never another
 * member's share and never the protected payment reference. The host (or an
 * admin) may also read it. Anyone else gets 403.
 */
export async function getMySplitBalance(
  ctx: SplitContext,
  billId: string,
): Promise<MySplitBalance> {
  let bill: SplitBillProps | null = null;

  if (isDevNoDbMode()) {
    bill = devGetSplitBill(billId);
  } else {
    const [row] = await db
      .select()
      .from(splitBillTable)
      .where(eq(splitBillTable.id, billId))
      .limit(1);
    if (row) {
      const shares = await db
        .select()
        .from(splitShareTable)
        .where(eq(splitShareTable.billId, billId));
      bill = {
        id: row.id,
        planId: row.planId,
        hostId: row.hostId,
        payerId: row.payerId,
        total: Number(row.total),
        shares: shares.map((s) => ({ userId: s.userId, amount: Number(s.amount) })),
        paymentRefEnc: row.paymentRefEnc,
        paymentRefMasked: row.paymentRefMasked,
        confirmation: "manual",
        note: row.note,
        createdAt: row.createdAt.getTime(),
        updatedAt: row.updatedAt.getTime(),
      };
    }
  }

  if (!bill) throw Errors.notFound("دنگ");

  const isHost = bill.hostId === ctx.userId || ctx.role === "admin";
  const myShare = bill.shares.find((s) => s.userId === ctx.userId);
  if (!isHost && !myShare) throw Errors.forbidden();

  const balances = computeBalances(bill.payerId, bill.total, bill.shares);
  const mine = balances.find((b) => b.userId === ctx.userId);

  return {
    billId: bill.id,
    planId: bill.planId,
    total: bill.total,
    myShare: myShare?.amount ?? 0,
    myBalance: mine?.balance ?? 0,
    paymentRefMasked: bill.paymentRefMasked,
    confirmation: "manual",
    confirmationLabel: toSplitBillView(bill).confirmationLabel,
  };
}
