"use client";

import MediaLibrary from "@/components/editor/MediaLibrary";

export default function MediaPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Media library</h1>
      <MediaLibrary />
    </div>
  );
}
