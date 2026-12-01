import { NextResponse } from "next/server";
import { getCurrentSession } from "../../../lib/session";
import { createCommunityBlogPost, listPublicBlogPosts } from "../../../modules/admin/blog.service";

export async function GET() {
  try {
    return NextResponse.json({ blogs: await listPublicBlogPosts() });
  } catch (error) {
    console.error("Public blogs could not be loaded:", error);
    return NextResponse.json({ message: "Blogs could not be loaded." }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await getCurrentSession();
  if (!session || !["pet_owner", "pet_sitter"].includes(session.role)) {
    return NextResponse.json({ message: "Only pet owners and pet sitters can submit blogs." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const allowedBody = {
      title: body?.title,
      content: body?.content,
      category: body?.category,
      excerpt: body?.excerpt,
      image: body?.image,
      tags: body?.tags,
      imageAlt: body?.imageAlt,
      imageCaption: body?.imageCaption,
    };
    const blog = await createCommunityBlogPost({ authorUserId: session.sub, ...allowedBody });
    return NextResponse.json({ blog }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message || "Blog could not be submitted." }, { status: 400 });
  }
}
