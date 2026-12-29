"use client";

import { useState, useSyncExternalStore } from "react";
import { Heart } from "lucide-react";
import { toggleLikeDocument } from "@/actions/likeAction";
import { useI18n } from "@/lib/i18nContext";

interface LikeButtonProps {
  documentId: string;
  initialLikes?: number;
  size?: "sm" | "md";
  showLabel?: boolean;
  showIcon?: boolean;
}

const STORAGE_KEY = "apodocs_liked_docs";
const LIKES_CHANGE_EVENT = "apodocs-likes-change";

function subscribeLikes(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(LIKES_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(LIKES_CHANGE_EVENT, onStoreChange);
  };
}

function readLikedIds(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === "string");
      }
    }
  } catch {
    // Ignore localStorage errors in private browsing
  }
  return [];
}

function writeLikedIds(likedIds: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(likedIds));
  } catch {
    // Ignore localStorage errors in private browsing
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LIKES_CHANGE_EVENT));
  }
}

export default function LikeButton({
  documentId,
  initialLikes = 0,
  size = "sm",
  showLabel = false,
  showIcon = true,
}: LikeButtonProps) {
  const { t } = useI18n();
  const [likes, setLikes] = useState<number>(initialLikes);
  const [isPending, setIsPending] = useState<boolean>(false);

  const isLiked = useSyncExternalStore(
    subscribeLikes,
    () => readLikedIds().includes(documentId),
    () => false
  );

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isPending) return;

    const willLike = !isLiked;
    const prevIds = readLikedIds();
    const nextIds = willLike
      ? prevIds.includes(documentId)
        ? prevIds
        : [...prevIds, documentId]
      : prevIds.filter((id) => id !== documentId);

    // Optimistic UI & storage update
    writeLikedIds(nextIds);
    setLikes((prev) => (willLike ? prev + 1 : Math.max(0, prev - 1)));
    setIsPending(true);

    try {
      const res = await toggleLikeDocument(documentId, !willLike);
      if (res.success) {
        setLikes(res.likes);
      }
    } catch (err) {
      console.error("Like error:", err);
      // Revert optimistic update on failure
      writeLikedIds(prevIds);
      setLikes((prev) => (willLike ? Math.max(0, prev - 1) : prev + 1));
    } finally {
      setIsPending(false);
    }
  };

  const isSmall = size === "sm";

  if (!showIcon) {
    return (
      <button
        type="button"
        onClick={handleLike}
        disabled={isPending}
        title={isLiked ? t("card.liked_action", "إلغاء الإعجاب") : t("card.like_action", "إعجاب")}
        aria-label={isLiked ? t("card.liked_action", "إلغاء الإعجاب") : t("card.like_action", "إعجاب")}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer select-none ${
          isLiked
            ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-rose-50/60 hover:text-rose-700 hover:border-rose-200"
        }`}
      >
        <span className="tabular-nums font-bold">{likes}</span>
        <span>{t("card.likes_unit", "إعجاب")}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLike}
      disabled={isPending}
      title={isLiked ? t("card.liked_action", "Retirer votre j'aime") : t("card.like_action", "J'aime ce document")}
      aria-label={isLiked ? t("card.liked_action", "Retirer votre j'aime") : t("card.like_action", "J'aime ce document")}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-all duration-200 cursor-pointer select-none active:scale-90 ${
        isSmall ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
      } ${
        isLiked
          ? "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
          : "bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100 hover:text-red-500"
      }`}
    >
      <Heart
        className={`transition-all duration-200 ${
          isSmall ? "w-3.5 h-3.5" : "w-4 h-4"
        } ${
          isLiked
            ? "fill-red-500 text-red-500 scale-110"
            : "text-gray-400 group-hover:text-red-500"
        }`}
      />
      <span className="font-bold tabular-nums">{likes}</span>
      {showLabel && (
        <span className="hidden sm:inline font-normal text-gray-500 text-xs">
          {isLiked ? t("card.liked_badge", "Aimé") : t("card.like_action", "J'aime")}
        </span>
      )}
    </button>
  );
}
