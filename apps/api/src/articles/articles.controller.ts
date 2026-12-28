import { Body, Controller, Delete, Get, HttpException, Param, Post, Put, Query } from "@nestjs/common";
import { IsOptional, IsString, Length, Matches } from "class-validator";
import { PERMISSIONS } from "@litter/shared";
import { ArticlesService } from "./articles.service";
import { CurrentUser, Public } from "../auth/auth.decorators";
import { has, type AuthenticatedUser } from "../auth/authenticated-user";
import { DirectoryError } from "../users/directory-error";

class ArticleDto {
  @IsString()
  @Length(1, 150)
  title!: string;

  @IsString()
  @Length(1, 25_000)
  body!: string;

  /** Only something uploaded here, so a cover cannot be used to track readers. */
  @IsOptional()
  @Matches(/^\/api\/media\/[\w.-]+$/)
  coverUrl?: string | null;
}

async function unwrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof DirectoryError) {
      throw new HttpException({ error: { code: error.code, message: error.message } }, error.status);
    }
    throw error;
  }
}

@Controller("articles")
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Public()
  @Get()
  async list(@CurrentUser() auth: AuthenticatedUser | null, @Query("author") author?: string) {
    return { articles: await this.articles.list(auth?.id ?? null, author) };
  }

  @Public()
  @Get(":id")
  async get(@Param("id") id: string, @CurrentUser() auth: AuthenticatedUser | null) {
    return unwrap(async () => ({ article: await this.articles.get(id, auth?.id ?? null) }));
  }

  @Post()
  async create(@Body() body: ArticleDto, @CurrentUser() auth: AuthenticatedUser) {
    return unwrap(async () => ({ article: await this.articles.create(auth.id, body) }));
  }

  @Put(":id")
  async update(
    @Param("id") id: string,
    @Body() body: ArticleDto,
    @CurrentUser() auth: AuthenticatedUser,
  ) {
    return unwrap(async () => ({ article: await this.articles.update(id, auth.id, body) }));
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @CurrentUser() auth: AuthenticatedUser) {
    return unwrap(() => this.articles.remove(id, auth.id, has(auth, PERMISSIONS.POSTS_DELETE)));
  }
}
