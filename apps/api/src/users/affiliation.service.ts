import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { DirectoryError } from "./directory-error";
import { UserDirectoryService, type PresentedUser } from "./user-directory.service";

/** How long a "no" holds before the same organisation may ask again. */
const DECLINE_COOLDOWN_MS = 7 * 86400_000;

export interface PresentedAffiliationInvite {
  organisation: PresentedUser | null;
  user: PresentedUser | null;
  createdAt: string;
}

/**
 * Affiliation invitations.
 *
 * An organisation asks; the account answers. Its mark next to someone's name
 * says they belong to it, so it cannot appear there on the organisation's word
 * alone. Administrators can still affiliate directly.
 */
@Injectable()
export class AffiliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: UserDirectoryService,
  ) {}

  /** Straight to the table, for the same reason DelegationService does it. */
  private async notify(recipientId: string, actorId: string, kind: string) {
    try {
      await this.prisma.notification.create({
        data: { recipientId, actorId, type: "SYSTEM", data: { kind } },
      });
    } catch {
      /* non-fatal */
    }
  }

  private async requireUser(username: string) {
    const user = await this.prisma.user.findFirst({
      where: { username, status: "ACTIVE" },
      select: { id: true, username: true },
    });
    if (!user) throw new DirectoryError("USER_NOT_FOUND", `No account @${username}.`, 404);
    return user;
  }

  async invites(userId: string) {
    const rows = await this.prisma.affiliationInvite.findMany({
      where: { declinedAt: null, OR: [{ organisationId: userId }, { userId }] },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        organisationId: true,
        createdAt: true,
        organisation: { select: { username: true } },
        user: { select: { username: true } },
      },
    });
    const present = async (r: (typeof rows)[number]): Promise<PresentedAffiliationInvite> => ({
      organisation: await this.directory.tryGet(r.organisation.username),
      user: await this.directory.tryGet(r.user.username),
      createdAt: r.createdAt.toISOString(),
    });
    return {
      sent: await Promise.all(rows.filter((r) => r.organisationId === userId).map(present)),
      received: await Promise.all(rows.filter((r) => r.organisationId !== userId).map(present)),
    };
  }

  async invite(organisationId: string, organisationUsername: string, username: string) {
    const target = await this.requireUser(username);
    await this.directory.assertCanAffiliate(organisationUsername, target.username);

    const block = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: target.id, blockedId: organisationId },
          { blockerId: organisationId, blockedId: target.id },
        ],
      },
      select: { blockerId: true },
    });
    if (block) throw new DirectoryError("BLOCKED", `You cannot invite @${target.username}.`, 403);

    const key = { organisationId_userId: { organisationId, userId: target.id } };
    const existing = await this.prisma.affiliationInvite.findUnique({ where: key });
    if (existing && !existing.declinedAt) {
      throw new DirectoryError("ALREADY_INVITED", `@${target.username} already has your invitation.`, 409);
    }
    if (existing?.declinedAt && Date.now() - existing.declinedAt.getTime() < DECLINE_COOLDOWN_MS) {
      throw new DirectoryError(
        "RECENTLY_DECLINED",
        `@${target.username} declined recently. You can ask again a week after they did.`,
        409,
      );
    }
    await this.prisma.affiliationInvite.upsert({
      where: key,
      create: { organisationId, userId: target.id },
      update: { declinedAt: null, createdAt: new Date() },
    });
    await this.notify(target.id, organisationId, "AFFILIATION_REQUEST");
    return { invited: true };
  }

  /** An administrator places an account directly, or moves it from another organisation. */
  async place(organisationUsername: string, username: string, move: boolean) {
    const result = await this.directory.affiliate(organisationUsername, username, move);
    // Whatever was waiting between the two is settled now.
    await this.prisma.affiliationInvite.deleteMany({
      where: { organisationId: result.organisation.id, userId: result.user.id },
    });
    await this.notify(result.user.id, result.organisation.id, "AFFILIATION_ADDED");
    return result;
  }

  async cancel(organisationId: string, username: string) {
    const target = await this.requireUser(username);
    // Only a waiting one: withdrawing must not wipe out a recent refusal.
    await this.prisma.affiliationInvite.deleteMany({
      where: { organisationId, userId: target.id, declinedAt: null },
    });
    return { cancelled: true };
  }

  async respond(userId: string, username: string, organisationUsername: string, approve: boolean) {
    const organisation = await this.requireUser(organisationUsername);
    const where = { organisationId: organisation.id, userId, declinedAt: null };
    const invite = await this.prisma.affiliationInvite.findFirst({ where });
    if (!invite) {
      throw new DirectoryError("INVITE_NOT_FOUND", "That invitation is no longer open.", 404);
    }
    if (!approve) {
      await this.prisma.affiliationInvite.updateMany({ where, data: { declinedAt: new Date() } });
      await this.notify(organisation.id, userId, "AFFILIATION_DECLINED");
      return { affiliated: false };
    }
    // Checked again here: either side may have changed since the invitation.
    await this.directory.affiliate(organisation.username, username);
    await this.prisma.affiliationInvite.deleteMany({ where: { organisationId: organisation.id, userId } });
    await this.notify(organisation.id, userId, "AFFILIATION_ACCEPTED");
    return { affiliated: true };
  }
}
