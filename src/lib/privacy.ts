export const PROFILE_COLUMNS = "id, username, display_name, bio, avatar_path, kind";
export const SEARCH_COLUMNS = "username, avatar_path, bio";

export function ownsMediaPath(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..") && !path.includes("\\") && path.split("/").every(Boolean);
}

export function searchResult(profile: { username: string; avatar_path: string | null; bio: string }) {
  return { username: profile.username, avatar_path: profile.avatar_path, bio: profile.bio };
}

export function realFollowerCount(count: number | null): number {
  return count ?? 0;
}