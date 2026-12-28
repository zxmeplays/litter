import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { SocialService } from "../social/social.service";
import { DirectoryError } from "../users/directory-error";
import { UserDirectoryService } from "../users/user-directory.service";

const SELECT = {
  id: true,
  title: true,
  body: true,
  coverUrl: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  author: { select: { username: true } },
} as const;

type Row = {
  id: string;
  title: string;
  body: string;
  coverUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  author: { username: string };
};

export interface ArticleInput {
  title: string;
  body: string;
  coverUrl?: string | null;
}

/** Long-form writing, under the same audience rules as an account's posts. */
@Injectable()
export class ArticlesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: UserDirectoryService,
    private readonly social: SocialService,
  ) {}

  private async readable(viewerId: string | null) {
    const [hidden, suspended] = await Promise.all([
      this.social.hiddenAuthorIds(viewerId),
      this.social.suspendedAuthorIds(),
    ]);
    return { deletedAt: null, authorId: { notIn: [...hidden, ...suspended] } };
  }

  private async present(row: Row, viewerId: string | null, full: boolean) {
    return {
      id: row.id,
      title: row.title,
      // A list needs the opening, not a page of text per row.
      body: full ? row.body : row.body.slice(0, 220),
      coverUrl: row.coverUrl,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      author: await this.directory.tryGet(row.author.username),
      mine: row.authorId === viewerId,
    };
  }

  async list(viewerId: string | null, author?: string) {
    const rows: Row[] = await this.prisma.article.findMany({
      where: { ...(await this.readable(viewerId)), ...(author ? { author: { username: author } } : {}) },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: SELECT,
    });
    return Promise.all(rows.map((r) => this.present(r, viewerId, false)));
  }

  async get(id: string, viewerId: string | null) {
    const row: Row | null = await this.prisma.article.findFirst({
      where: { id, ...(await this.readable(viewerId)) },
      select: SELECT,
    });
    if (!row) throw new DirectoryError("ARTICLE_NOT_FOUND", "That article does not exist.", 404);
    return this.present(row, viewerId, true);
  }

  async create(authorId: string, input: ArticleInput) {
    const row: Row = await this.prisma.article.create({
      data: { authorId, ...this.clean(input) },
      select: SELECT,
    });
    return this.present(row, authorId, true);
  }

  async update(id: string, userId: string, input: ArticleInput) {
    await this.requireOwn(id, userId);
    const row: Row = await this.prisma.article.update({
      where: { id },
      data: this.clean(input),
      select: SELECT,
    });
    return this.present(row, userId, true);
  }

  /** The author may remove their own; a moderator may remove anyone's, on the record. */
  async remove(id: string, userId: string, canModerate: boolean) {
    const authorId = await this.requireOwn(id, userId, canModerate);
    await this.prisma.$transaction(async (tx) => {
      await tx.article.update({ where: { id }, data: { deletedAt: new Date() } });
      if (authorId !== userId) {
        await tx.moderationAction.create({
          data: { targetUserId: authorId, actorId: userId, action: "delete_article", reason: `Article ${id}` },
        });
      }
    });
    return { deleted: true };
  }

  private clean(input: ArticleInput) {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new DirectoryError("EMPTY_ARTICLE", "An article needs a title and some text.", 400);
    }
    return { title, body, coverUrl: input.coverUrl || null };
  }

  private async requireOwn(id: string, userId: string, canModerate = false) {
    const row = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
      select: { authorId: true },
    });
    if (!row) throw new DirectoryError("ARTICLE_NOT_FOUND", "That article does not exist.", 404);
    if (row.authorId !== userId && !canModerate) {
      throw new DirectoryError("NOT_YOUR_ARTICLE", "You can only change your own articles.", 403);
    }
    return row.authorId;
  }
}
