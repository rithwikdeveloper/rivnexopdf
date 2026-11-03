import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, audit, isAdmin, supabaseAdmin } from "./admin.server";
import { siteSchema } from "./site-schema";

const GENERIC_LOGIN_ERROR = "Invalid username or password.";
const MAX_FAILS = 5;
const WINDOW_MIN = 15;

/** Username + password admin sign-in. Resolves username server-side, never reveals which part was wrong. */
export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ username: z.string().trim().toLowerCase().min(1).max(64), password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const ip = (getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for") ?? "unknown").split(",")[0]?.trim() ?? "unknown";
    const keys = [`u:${data.username}`, `ip:${ip}`];
    const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
    for (const key of keys) {
      const { count } = await supabaseAdmin
        .from("login_attempts")
        .select("id", { count: "exact", head: true })
        .eq("key", key)
        .eq("success", false)
        .gte("created_at", since);
      if ((count ?? 0) >= MAX_FAILS * (key.startsWith("ip:") ? 4 : 1)) {
        await audit(null, "admin.login", data.username, "denied", { reason: "rate_limited" }, data.username);
        return { ok: false as const, error: `Too many attempts. Try again in ${WINDOW_MIN} minutes.` };
      }
    }
    const fail = async (reason: string) => {
      await supabaseAdmin.from("login_attempts").insert(keys.map((key) => ({ key, success: false })));
      await audit(null, "admin.login", data.username, "failure", { reason }, data.username);
      return { ok: false as const, error: GENERIC_LOGIN_ERROR };
    };

    const { data: acct } = await supabaseAdmin.from("admin_accounts").select("user_id").eq("username", data.username).maybeSingle();
    if (!acct) return fail("unknown_username");
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(acct.user_id);
    const email = u?.user?.email;
    if (!email) return fail("no_email");

    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const pub = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: auth, error } = await pub.auth.signInWithPassword({ email, password: data.password });
    if (error || !auth.session) return fail("bad_password");

    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", acct.user_id)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) {
      await pub.auth.signOut();
      return fail("not_admin");
    }
    await supabaseAdmin.from("login_attempts").insert(keys.map((k) => ({ key: k, success: true })));
    await audit(acct.user_id, "admin.login", data.username, "success", {}, data.username);
    return {
      ok: true as const,
      session: { access_token: auth.session.access_token, refresh_token: auth.session.refresh_token },
    };
  });

export const getMyAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await isAdmin(context.supabase, context.userId);
    const { data } = await context.supabase.from("profiles").select("status").eq("id", context.userId).maybeSingle();
    return { isAdmin: admin, status: data?.status ?? "active" };
  });

export const adminRecordLogout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reason: z.enum(["manual", "idle"]) }).parse(d))
  .handler(async ({ context, data }) => {
    if (await isAdmin(context.supabase, context.userId)) {
      await audit(context.userId, "admin.logout", null, "success", { reason: data.reason });
    }
    return { ok: true };
  });

export const adminDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const started = Date.now();
    const users = await supabaseAdmin.from("profiles").select("id", { count: "exact", head: true });
    const latency = Date.now() - started;
    const suspended = await supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).eq("status", "suspended");
    const tools = await supabaseAdmin.from("pdf_tools").select("slug,name,enabled").order("sort_order");
    const usage = await Promise.all(
      (tools.data ?? []).map(async (t) => {
        const { count } = await supabaseAdmin.from("tool_history").select("id", { count: "exact", head: true }).eq("tool", t.slug);
        return { slug: t.slug, name: t.name, enabled: t.enabled, count: count ?? 0 };
      }),
    );
    const recent = await supabaseAdmin.from("audit_log").select("*").order("created_at", { ascending: false }).limit(8);
    return {
      totalUsers: users.count ?? 0,
      suspendedUsers: suspended.count ?? 0,
      usage,
      database: users.error ? "error" : "ok",
      latencyMs: latency,
      recent: recent.data ?? [],
    };
  });

export const adminListUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ page: z.number().int().min(1).max(10000) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const perPage = 50;
    const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page: data.page, perPage });
    if (error) throw new Error("Could not load users");
    const ids = list.users.map((u) => u.id);
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id,display_name,status").in("id", ids),
      supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin").in("user_id", ids),
    ]);
    const pmap = new Map((profiles ?? []).map((p) => [p.id, p]));
    const admins = new Set((roles ?? []).map((r) => r.user_id));
    return {
      page: data.page,
      hasMore: list.users.length === perPage,
      users: list.users.map((u) => ({
        id: u.id,
        email: u.email ?? null,
        displayName: pmap.get(u.id)?.display_name ?? null,
        createdAt: u.created_at,
        lastSignIn: u.last_sign_in_at ?? null,
        status: pmap.get(u.id)?.status ?? "active",
        isAdmin: admins.has(u.id),
        provider: (u.app_metadata?.provider as string | undefined) ?? "email",
      })),
    };
  });

export const adminSetUserStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended"]) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot suspend your own account.");
    const { data: targetAdmin } = await supabaseAdmin.from("user_roles").select("id").eq("user_id", data.userId).eq("role", "admin").maybeSingle();
    if (targetAdmin && data.status === "suspended") throw new Error("Administrators cannot be suspended here.");
    const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.status === "suspended" ? "876000h" : "none",
    });
    if (banErr) {
      await audit(context.userId, `user.${data.status === "suspended" ? "suspend" : "restore"}`, data.userId, "failure");
      throw new Error("Could not update the account. Please try again.");
    }
    const { error } = await supabaseAdmin.from("profiles").upsert({ id: data.userId, status: data.status });
    await audit(context.userId, `user.${data.status === "suspended" ? "suspend" : "restore"}`, data.userId, error ? "failure" : "success");
    if (error) throw new Error("Account sign-in was updated but the status record failed to save.");
    return { ok: true };
  });

export const adminSaveSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ site: siteSchema, section: z.string().max(40) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: "site", value: data.site, updated_at: new Date().toISOString() });
    await audit(context.userId, "site.update", data.section, error ? "failure" : "success");
    if (error) throw new Error("Could not save. Please try again.");
    return { ok: true };
  });

const toolInput = z.object({
  slug: z.string().max(40),
  name: z.string().trim().min(1, "Name required").max(60),
  description: z.string().trim().max(300),
  category: z.string().trim().min(1, "Category required").max(40),
  sort_order: z.number().int().min(0).max(999),
  enabled: z.boolean(),
  maintenance_message: z.string().trim().max(300).nullable(),
});

export const adminUpdateTool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => toolInput.parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { slug, ...rest } = data;
    const { data: row, error } = await supabaseAdmin
      .from("pdf_tools")
      .update({ ...rest, updated_at: new Date().toISOString() })
      .eq("slug", slug)
      .select("slug")
      .maybeSingle();
    await audit(context.userId, "tool.update", slug, error || !row ? "failure" : "success", { enabled: data.enabled });
    if (error || !row) throw new Error("Could not save the tool.");
    return { ok: true };
  });

export const adminListFaqs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await supabaseAdmin.from("faqs").select("*").order("sort_order");
    if (error) throw new Error("Could not load FAQs");
    return data;
  });

export const adminSaveFaq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        question: z.string().trim().min(3, "Question too short").max(300),
        answer: z.string().trim().min(1, "Answer required").max(3000),
        sort_order: z.number().int().min(0).max(999),
        published: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { id, ...rest } = data;
    const res = id
      ? await supabaseAdmin.from("faqs").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", id).select("id").maybeSingle()
      : await supabaseAdmin.from("faqs").insert(rest).select("id").maybeSingle();
    await audit(context.userId, id ? "faq.update" : "faq.create", res.data?.id ?? id, res.error ? "failure" : "success");
    if (res.error) throw new Error("Could not save the FAQ.");
    return { ok: true };
  });

export const adminDeleteFaq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin.from("faqs").delete().eq("id", data.id);
    await audit(context.userId, "faq.delete", data.id, error ? "failure" : "success");
    if (error) throw new Error("Could not delete the FAQ.");
    return { ok: true };
  });

export const adminListAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ page: z.number().int().min(0).max(10000) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const size = 50;
    const { data: rows, error } = await supabaseAdmin
      .from("audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .range(data.page * size, data.page * size + size - 1);
    if (error) throw new Error("Could not load activity");
    return { rows: rows ?? [], hasMore: (rows ?? []).length === size };
  });

/** Publishable-key client that never persists a session; used to verify a password server-side. */
function publishableClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const adminGetAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ data: acct }, { data: u }] = await Promise.all([
      supabaseAdmin.from("admin_accounts").select("username").eq("user_id", context.userId).maybeSingle(),
      supabaseAdmin.auth.admin.getUserById(context.userId),
    ]);
    return { username: acct?.username ?? null, email: u?.user?.email ?? null };
  });

/** Changing the administrator password requires the current one. Never logged, never returned. */
export const adminChangePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(8).max(200) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: acct } = await supabaseAdmin.from("admin_accounts").select("username").eq("user_id", context.userId).maybeSingle();
    const label = acct?.username ?? undefined;
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const email = u?.user?.email;
    if (!email) {
      await audit(context.userId, "admin.password_change", null, "failure", { reason: "no_email" }, label);
      throw new Error("This account has no email address on file, so the password cannot be verified.");
    }
    const pub = publishableClient();
    const { data: signed, error } = await pub.auth.signInWithPassword({ email, password: data.currentPassword });
    if (error || !signed.session) {
      await audit(context.userId, "admin.password_change", null, "denied", { reason: "current_password" }, label);
      throw new Error("Your current password is not correct.");
    }
    await pub.auth.signOut().catch(() => undefined);
    const { error: upd } = await supabaseAdmin.auth.admin.updateUserById(context.userId, { password: data.newPassword });
    await audit(context.userId, "admin.password_change", null, upd ? "failure" : "success", {}, label);
    if (upd) throw new Error("Could not change the password. Please try again.");
    return { ok: true };
  });
