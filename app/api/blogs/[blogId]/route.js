import { NextResponse } from "next/server";
import { getAdminBlogPostById, parseAdminBlogId } from "../../../../modules/admin/blog.service";

export async function GET(_request, { params }) {
  const { blogId } = await params;
  const id = parseAdminBlogId(blogId);
  if (!id) return NextResponse.json({ message: "Blog not found." }, { status: 404 });
  const blog = await getAdminBlogPostById(id);
  if (!blog || blog.status !== "approved") return NextResponse.json({ message: "Blog not found." }, { status: 404 });
  return NextResponse.json({ blog });
}
