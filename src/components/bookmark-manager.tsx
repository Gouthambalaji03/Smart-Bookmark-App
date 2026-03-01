"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AddBookmarkForm } from "./add-bookmark-form";

interface Bookmark {
  id: string;
  url: string;
  title: string;
  created_at: string;
  user_id: string;
}

const PAGE_SIZE = 10;

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const seconds = Math.floor((now - then) / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function getFaviconUrl(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  } catch {
    return "";
  }
}

export function BookmarkManager() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const supabase = useMemo(() => createClient(), []);
  const trimmedQuery = debouncedQuery.trim();
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query]);

  const fetchBookmarks = useCallback(async () => {
    setIsRefreshing(true);

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let request = supabase
      .from("bookmarks")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (trimmedQuery) {
      const escaped = trimmedQuery.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      request = request.or(
        `title.ilike."%${escaped}%",url.ilike."%${escaped}%"`
      );
    }

    const { data, count } = await request;
    const newCount = count ?? 0;

    if (newCount > 0 && page > 1) {
      const maxPage = Math.ceil(newCount / PAGE_SIZE);
      if (page > maxPage) {
        setPage(maxPage);
        setIsRefreshing(false);
        return;
      }
    }

    setBookmarks(data ?? []);
    setTotalCount(newCount);
    setLoading(false);
    setIsRefreshing(false);
  }, [page, trimmedQuery, supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchBookmarks();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchBookmarks]);

  const fetchRef = useRef(fetchBookmarks);
  useEffect(() => {
    fetchRef.current = fetchBookmarks;
  }, [fetchBookmarks]);

  useEffect(() => {
    const channel = supabase
      .channel("bookmarks-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookmarks" },
        () => {
          fetchRef.current();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const { error } = await supabase.from("bookmarks").delete().eq("id", id);
    setDeletingId(null);
    if (error) {
      alert("Failed to delete bookmark. Please try again.");
      return;
    }
    fetchBookmarks();
  };

  const handleAdd = () => {
    if (page !== 1) {
      setPage(1);
      return;
    }

    fetchBookmarks();
  };

  if (loading) {
    return (
      <div className="animate-fade-in">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 mb-8 shadow-sm">
          <div className="h-6 w-40 bg-gray-200 rounded-lg animate-pulse-soft mb-4" />
          <div className="flex gap-3">
            <div className="h-10 flex-1 bg-gray-100 rounded-xl animate-pulse-soft" />
            <div className="h-10 flex-1 bg-gray-100 rounded-xl animate-pulse-soft" />
            <div className="h-10 w-32 bg-gray-200 rounded-xl animate-pulse-soft" />
          </div>
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-200/80 p-5 mb-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded-lg animate-pulse-soft" />
              <div className="flex-1">
                <div className="h-4 w-48 bg-gray-200 rounded animate-pulse-soft mb-2" />
                <div className="h-3 w-64 bg-gray-100 rounded animate-pulse-soft" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <AddBookmarkForm onAdd={() => handleAdd()} />

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-gray-800">Your Bookmarks</h2>
          <span className="px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 rounded-full">
            {totalCount}
          </span>
        </div>
        {isRefreshing ? <span className="text-xs text-gray-400">Updating...</span> : null}
      </div>

      <div className="mb-5">
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.6-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bookmarks by title or URL"
            className="w-full bg-white border border-gray-200 rounded-xl pl-10 pr-20 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 text-xs rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="text-center py-16 animate-fade-in">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </div>
          <h3 className="font-semibold text-gray-700 mb-1">No bookmarks yet</h3>
          <p className="text-sm text-gray-500">
            Add your first bookmark using the form above.
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {bookmarks.map((bookmark, index) => (
              <li
                key={bookmark.id}
                className="animate-slide-up"
                style={{ animationDelay: `${index * 50}ms`, opacity: 0 }}
              >
                <div
                  className={`bg-white rounded-2xl border border-gray-200/80 p-4 flex items-center gap-4 hover:shadow-md hover:border-gray-300/80 transition-all group ${
                    deletingId === bookmark.id ? "opacity-50 scale-[0.98]" : ""
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {getFaviconUrl(bookmark.url) ? (
                      <img
                        src={getFaviconUrl(bookmark.url)}
                        alt=""
                        className="w-5 h-5"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                          (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                        }}
                      />
                    ) : null}
                    <svg
                      className={`w-5 h-5 text-gray-400 ${getFaviconUrl(bookmark.url) ? "hidden" : ""}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.5}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 truncate text-sm">
                      {bookmark.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <a
                        href={bookmark.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:text-blue-700 hover:underline truncate"
                      >
                        {bookmark.url}
                      </a>
                      <span className="text-gray-300">&middot;</span>
                      <span className="text-xs text-gray-400 whitespace-nowrap">
                        {timeAgo(bookmark.created_at)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(bookmark.id)}
                    disabled={deletingId === bookmark.id}
                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-70 hover:opacity-100 flex-shrink-0"
                    title="Delete bookmark"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1 || isRefreshing}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages || isRefreshing}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
