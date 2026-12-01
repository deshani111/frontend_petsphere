"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./page.module.css";

export default function MyBlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/blogs/mine", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        setBlogs(payload.blogs || []);
      })
      .catch((loadError) => setError(loadError.message || "Your blogs could not be loaded."));
  }, []);

  return <main className={styles.page}><header><Link href="/blog">Back to blog</Link><h1>My blogs</h1><p>Track each submission while it is reviewed by the PetSphere team.</p><Link className={styles.create} href="/blog/create">Write a blog</Link></header>{error ? <p className={styles.error}>{error}</p> : <section className={styles.list}>{blogs.map((blog) => <article key={blog.id}><div><span className={`${styles.status} ${styles[blog.status]}`}>{blog.status}</span><h2>{blog.title}</h2><p>{blog.excerpt}</p><small>Submitted {blog.date}</small></div>{blog.status === "approved" && <Link href={`/blog/community-${blog.id}`}>View public post</Link>}</article>)}{!blogs.length && <p>You have not submitted any blogs yet.</p>}</section>}</main>;
}
