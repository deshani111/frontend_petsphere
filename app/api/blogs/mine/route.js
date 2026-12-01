import { NextResponse } from "next/server";
import { getCurrentSession } from "../../../../lib/session";
import { listAuthorBlogPosts } from "../../../../modules/admin/blog.service";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !["pet_owner", "pet_sitter"].includes(session.role)) {
    return NextResponse.json({ message: "Sign in as a pet owner or sitter to view your blogs." }, { status: 403 });
  }
  return NextResponse.json({ blogs: await listAuthorBlogPosts(session.sub) });
}
