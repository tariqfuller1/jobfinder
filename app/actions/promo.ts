"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { ADMIN_EMAIL } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createDraft, promoLink, type Channel } from "@/lib/promo/agent";
import { X_BODY_LIMIT, xLength } from "@/lib/promo/validate";
import { postToX } from "@/lib/promo/x";

type Result = { error?: string };

async function verifyAdmin() {
  const user = await getCurrentUser();
  if (!user || user.email !== ADMIN_EMAIL) notFound();
}

export async function draftPromoPost(channel: Channel): Promise<Result> {
  await verifyAdmin();
  if (channel !== "X" && channel !== "REDDIT") return { error: "Unknown channel." };
  const post = await createDraft(channel);
  revalidatePath("/admin");
  return post ? {} : { error: "No category has enough live jobs to post about yet." };
}

export async function savePromoPost(id: string, title: string | null, body: string): Promise<Result> {
  await verifyAdmin();
  if (!body.trim()) return { error: "The post is empty." };
  const { count } = await prisma.promoPost.updateMany({
    where: { id, status: "DRAFT" },
    data: { title: title?.trim() || null, body: body.trim() },
  });
  revalidatePath("/admin");
  return count ? {} : { error: "That draft is no longer waiting." };
}

/** Records that the admin posted it by hand, or doesn't want it. */
export async function resolvePromoPost(id: string, status: "POSTED" | "REJECTED"): Promise<Result> {
  await verifyAdmin();
  if (status !== "POSTED" && status !== "REJECTED") return { error: "Unknown status." };
  await prisma.promoPost.updateMany({
    where: { id, status: "DRAFT" },
    data: { status, postedAt: status === "POSTED" ? new Date() : null },
  });
  revalidatePath("/admin");
  return {};
}

export async function publishPromoToX(id: string): Promise<Result> {
  await verifyAdmin();
  const post = await prisma.promoPost.findUnique({ where: { id } });
  if (!post || post.channel !== "X") return { error: "Post not found." };
  if (xLength(post.body) > X_BODY_LIMIT) return { error: `Too long for X: keep it under ${X_BODY_LIMIT} characters.` };

  // Claim it first so a double click can't publish twice.
  const claimed = await prisma.promoPost.updateMany({ where: { id, status: "DRAFT" }, data: { status: "POSTING" } });
  if (!claimed.count) return { error: "That draft is no longer waiting." };

  try {
    const externalUrl = await postToX(`${post.body}\n${promoLink(post)}`, post.id);
    await prisma.promoPost.update({ where: { id }, data: { status: "POSTED", postedAt: new Date(), externalUrl, error: null } });
    return {};
  } catch (err) {
    const error = err instanceof Error ? err.message : "Could not reach X.";
    await prisma.promoPost.update({ where: { id }, data: { status: "DRAFT", error } });
    return { error: `${error} Check your X profile before trying again.` };
  } finally {
    revalidatePath("/admin");
  }
}
