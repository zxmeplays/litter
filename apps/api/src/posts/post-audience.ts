/**
 * The audience the author chose for each post, as a Prisma filter.
 *
 * "Mutuals only" (stored as FOLLOWERS) means the author and the reader follow
 * each other. Anything narrower is the author's alone. Every read of posts goes
 * through this: a restricted post that one listing forgets to filter is a
 * public post.
 */
export function visibleTo(viewerId: string | null) {
  if (!viewerId) return { visibility: "PUBLIC" as const };
  return {
    OR: [
      { visibility: "PUBLIC" as const },
      { authorId: viewerId },
      {
        visibility: "FOLLOWERS" as const,
        author: {
          followers: { some: { followerId: viewerId } },
          follows: { some: { followingId: viewerId } },
        },
      },
    ],
  };
}
